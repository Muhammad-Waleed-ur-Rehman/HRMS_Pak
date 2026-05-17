import os
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from datetime import datetime
from supabase import create_client, Client
from dotenv import load_dotenv

# Load environment variables
load_dotenv()
SUPABASE_URL = os.getenv("SUPABASE_URL")
SERVICE_ROLE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")

# Initialize Supabase Admin Client
supabase: Client = create_client(SUPABASE_URL, SERVICE_ROLE_KEY)

app = FastAPI(title="HRMS Pakistan Backend API")

# Enable CORS for the frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # For dev, allow all. In prod, lock this to the frontend URL
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Pydantic model for input validation
class EmployeeCreateRequest(BaseModel):
    email: str
    password: str
    first_name: str
    last_name: str
    department: str
    designation: str
    base_salary: float
    cnic: str  # Will be encrypted later
    phone: str
    company_id: str

@app.post("/api/employees")
async def create_employee(req: EmployeeCreateRequest):
    try:
        # 1. Create Auth User securely using Admin API
        # This bypassed the "auto sign-in" behavior of standard signUp
        auth_resp = supabase.auth.admin.create_user({
            "email": req.email,
            "password": req.password,
            "email_confirm": True
        })
        new_user_id = auth_resp.user.id

        # 2. Insert into users table
        supabase.table("users").insert({
            "id": new_user_id,
            "company_id": req.company_id,
            "role": "employee",  # Default role
            "first_name": req.first_name,
            "last_name": req.last_name,
            "cnic_encrypted": req.cnic, # In prod, AES encrypt this
            "phone": req.phone
        }).execute()

        # 3. Insert into employee_details
        supabase.table("employee_details").insert({
            "user_id": new_user_id,
            "company_id": req.company_id,
            "department": req.department,
            "designation": req.designation,
            "base_salary": req.base_salary,
            "eobi_registered": True,
            "joining_date": datetime.now().date().isoformat()
        }).execute()

        return {"status": "success", "message": "Employee created successfully", "user_id": new_user_id}
        
    except Exception as e:
        print(f"Error creating employee: {e}")
        raise HTTPException(status_code=400, detail=str(e))

# ==========================================
# PAYROLL CALCULATION (Pakistan Standards)
# ==========================================
def calculate_fbr_tax(annual_salary: float) -> float:
    """2024/2025 FBR Income Tax Slabs for Salaried Individuals"""
    if annual_salary <= 600000:
        return 0
    elif annual_salary <= 1200000:
        return (annual_salary - 600000) * 0.05
    elif annual_salary <= 2200000:
        return 30000 + ((annual_salary - 1200000) * 0.15)
    elif annual_salary <= 3200000:
        return 180000 + ((annual_salary - 2200000) * 0.25)
    elif annual_salary <= 4100000:
        return 430000 + ((annual_salary - 3200000) * 0.30)
    else:
        return 700000 + ((annual_salary - 4100000) * 0.35)

@app.get("/api/payroll/calculate/{user_id}")
async def calculate_payroll(user_id: str):
    try:
        # Fetch employee base salary
        resp = supabase.table("employee_details").select("base_salary, eobi_registered").eq("user_id", user_id).single().execute()
        details = resp.data
        if not details:
            raise HTTPException(status_code=404, detail="Employee details not found")
            
        base_salary = float(details['base_salary'])
        
        # EOBI Calculation (Max limit rule applies, but for simplicity assuming 1% of base up to max)
        eobi_deduction = 0
        if details.get('eobi_registered'):
            eobi_deduction = min(base_salary * 0.01, 500) 
            
        # Tax Calculation
        annual_salary = base_salary * 12
        annual_tax = calculate_fbr_tax(annual_salary)
        monthly_tax = annual_tax / 12
        
        net_salary = base_salary - eobi_deduction - monthly_tax
        
        return {
            "user_id": user_id,
            "base_salary_pkr": round(base_salary, 2),
            "deductions": {
                "eobi_pkr": round(eobi_deduction, 2),
                "income_tax_pkr": round(monthly_tax, 2)
            },
            "net_salary_pkr": round(net_salary, 2)
        }
        
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

class RunPayrollRequest(BaseModel):
    company_id: str
    month_year: str # e.g. "May 2026"

@app.post("/api/payroll/run")
async def run_payroll(req: RunPayrollRequest):
    try:
        # Fetch all employees for the company
        resp = supabase.table("users").select("id, first_name, last_name").eq("company_id", req.company_id).execute()
        employees = resp.data
        
        payslips = []
        for emp in employees:
            # Calculate payroll for each
            try:
                calc = await calculate_payroll(emp['id'])
                payslips.append({
                    "user_id": emp['id'],
                    "company_id": req.company_id,
                    "month_year": req.month_year,
                    "base_salary": calc['base_salary_pkr'],
                    "tax_deduction": calc['deductions']['income_tax_pkr'],
                    "eobi_deduction": calc['deductions']['eobi_pkr'],
                    "net_salary": calc['net_salary_pkr']
                })
            except Exception as calc_err:
                print(f"Skipping {emp['first_name']} due to error: {calc_err}")
                continue

        # Bulk insert payslips into Supabase
        if payslips:
            supabase.table("payslips").insert(payslips).execute()
            
        return {"status": "success", "processed": len(payslips)}
        
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.get("/")
def read_root():
    return {"message": "HRMS Pakistan API is running. Ready to handle backend tasks like Payroll & secure user creation."}
