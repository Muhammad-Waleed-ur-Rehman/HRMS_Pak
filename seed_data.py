"""
HRMS Pakistan - Database Seed Script
Creates a test company + HR Manager user in Supabase.

Run: python seed_data.py
"""

import os
import sys

# Force UTF-8 output on Windows to avoid encoding errors
sys.stdout.reconfigure(encoding='utf-8')

from supabase import create_client, Client
from dotenv import load_dotenv

# Load environment variables from .env
load_dotenv()

SUPABASE_URL      = os.getenv("SUPABASE_URL")
SERVICE_ROLE_KEY  = os.getenv("SUPABASE_SERVICE_ROLE_KEY")

# Use service role key -- bypasses RLS so we can insert seed data safely
supabase: Client = create_client(SUPABASE_URL, SERVICE_ROLE_KEY)

# ==========================================
# SEED DATA CONFIGURATION -- Edit as needed
# ==========================================
COMPANY_NAME      = "TechCorp (Pvt) Ltd"
COMPANY_ADDRESS   = "Plot 24, I-10 Markaz, Islamabad"
COMPANY_EMAIL     = "info@techcorp.pk"

HR_FIRST_NAME     = "Muhammad Waleed"
HR_LAST_NAME      = "ur Rehman"
HR_EMAIL          = "waleed@techcorp.pk"
HR_PASSWORD       = "HRAdmin@123"   # Change this before going live
HR_PHONE          = "+92-300-0000000"
HR_CNIC_ENCRYPTED = "DEMO-ENCRYPTED-CNIC"  # In production: AES-encrypt before storing
HR_DEPARTMENT     = "Human Resources"
HR_DESIGNATION    = "HR Manager"
HR_BASE_SALARY    = 150000.00
HR_JOINING_DATE   = "2025-01-01"


def seed():
    print("[ HRMS Pakistan ] Starting seed script...\n")

    # STEP 1: Insert Company
    print("Step 1: Creating company...")
    company_resp = supabase.table("companies").insert({
        "name": COMPANY_NAME,
        "address": COMPANY_ADDRESS,
        "contact_email": COMPANY_EMAIL
    }).execute()

    company    = company_resp.data[0]
    company_id = company["id"]
    print(f"   OK - Company created: '{COMPANY_NAME}' (ID: {company_id})\n")

    # STEP 2: Create Auth User via Supabase Admin API (service role required)
    print("Step 2: Creating Supabase Auth user...")
    auth_resp    = supabase.auth.admin.create_user({
        "email": HR_EMAIL,
        "password": HR_PASSWORD,
        "email_confirm": True  # Auto-confirm so the user can login immediately
    })
    auth_user_id = auth_resp.user.id
    print(f"   OK - Auth user created: '{HR_EMAIL}' (UID: {auth_user_id})\n")

    # STEP 3: Insert User Profile into the public users table
    print("Step 3: Creating user profile...")
    supabase.table("users").insert({
        "id": auth_user_id,
        "company_id": company_id,
        "role": "hr_manager",
        "first_name": HR_FIRST_NAME,
        "last_name": HR_LAST_NAME,
        "cnic_encrypted": HR_CNIC_ENCRYPTED,
        "phone": HR_PHONE
    }).execute()
    print(f"   OK - Profile created for '{HR_FIRST_NAME} {HR_LAST_NAME}'\n")

    # STEP 4: Insert Employee Details
    print("Step 4: Creating employee details...")
    supabase.table("employee_details").insert({
        "user_id": auth_user_id,
        "company_id": company_id,
        "department": HR_DEPARTMENT,
        "designation": HR_DESIGNATION,
        "base_salary": HR_BASE_SALARY,
        "eobi_registered": True,
        "joining_date": HR_JOINING_DATE
    }).execute()
    print(f"   OK - {HR_DESIGNATION} | PKR {HR_BASE_SALARY:,.0f} / month\n")

    # STEP 5: Insert a sample attendance record
    print("Step 5: Adding a sample attendance record...")
    supabase.table("attendance").insert({
        "user_id": auth_user_id,
        "company_id": company_id,
        "check_in": "2026-05-17T09:00:00+05:00",
        "check_out": "2026-05-17T17:00:00+05:00",
        "status": "Present"
    }).execute()
    print("   OK - Attendance record added.\n")

    print("=" * 50)
    print("SUCCESS: Database seeded!\n")
    print("Login Credentials:")
    print(f"   Email:    {HR_EMAIL}")
    print(f"   Password: {HR_PASSWORD}")
    print("\nOpen src/index.html in your browser to test the live connection!")


if __name__ == "__main__":
    seed()
