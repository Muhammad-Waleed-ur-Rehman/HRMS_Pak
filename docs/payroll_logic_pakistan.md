# Pakistan Payroll & Tax Calculation Logic

To build a compliant HRMS for Pakistan, you must implement the correct payroll mathematics into your Bubble backend workflows (or Supabase Edge Functions). Here is the step-by-step logic.

## 1. Salary & Pro-Rata Calculations

Before calculating taxes, you need to determine the **Gross Payable Salary** for the month based on attendance.

**Variables Needed:**
*   `Base_Salary` (Monthly)
*   `Total_Working_Days` in the month (e.g., 22 or 30 depending on company policy)
*   `Unpaid_Leaves` (Approved unpaid leaves + Unexcused absences)

**Formulas:**
1.  **Per Day Salary:** `Base_Salary / Total_Working_Days`
2.  **Unpaid Deduction:** `Per Day Salary * Unpaid_Leaves`
3.  **Gross Payable Salary:** `Base_Salary - Unpaid Deduction` + `Bonuses/Allowances`

---

## 2. EOBI (Employees' Old-Age Benefits Institution)

EOBI is calculated based on a government-mandated minimum wage cap. Even if an employee earns 200,000 PKR, EOBI is only calculated on the capped limit.

**Current Rule (Check current year's gazette for exact cap, e.g., 13,000 PKR or latest minimum wage):**
*   **Employee Contribution:** 1% of the EOBI Wage Cap
*   **Employer Contribution:** 5% of the EOBI Wage Cap

**Bubble Workflow Implementation:**
1.  Add a boolean field to the Employee: `Is_EOBI_Registered` (Yes/No).
2.  In the payroll calculation workflow, check if `Is_EOBI_Registered = Yes`.
3.  If Yes:
    *   `Employee_EOBI_Deduction = EOBI_Wage_Cap * 0.01`
    *   `Employer_EOBI_Contribution = EOBI_Wage_Cap * 0.05`
4.  Deduct the `Employee_EOBI_Deduction` from the **Gross Payable Salary**.

---

## 3. FBR Income Tax Slabs (Salaried Individuals)

Income tax in Pakistan is calculated on the **Annual Projected Salary**, and then divided by 12 to get the monthly deduction. 

**Standard Logic Flow for Annual Tax Calculation:**

1.  `Annual_Salary = Gross Payable Salary * 12`
2.  Find which tax slab `Annual_Salary` falls into.

**Example Slabs (Based on typical recent structures):**
*   **Slab 1:** Up to Rs. 600,000
    *   Tax = 0%
*   **Slab 2:** Rs. 600,001 to Rs. 1,200,000
    *   Tax = 2.5% of the amount exceeding Rs. 600,000
*   **Slab 3:** Rs. 1,200,001 to Rs. 2,400,000
    *   Tax = Rs. 15,000 + 12.5% of the amount exceeding Rs. 1,200,000
*   **Slab 4:** Rs. 2,400,001 to Rs. 3,600,000
    *   Tax = Rs. 165,000 + 22.5% of the amount exceeding Rs. 2,400,000
*   **Slab 5:** Rs. 3,600,001 to Rs. 6,000,000
    *   Tax = Rs. 435,000 + 27.5% of the amount exceeding Rs. 3,600,000
*   **Slab 6:** Above Rs. 6,000,000
    *   Tax = Rs. 1,095,000 + 35% of the amount exceeding Rs. 6,000,000

**Monthly Deduction Formula:**
*   `Monthly_Tax_Deduction = Total_Annual_Tax / 12`

---

## 4. Final Net Salary Calculation

Once you have all the deductions calculated, the final payout to the employee is:

```text
Net_Salary = Gross Payable Salary 
             - Employee_EOBI_Deduction 
             - Monthly_Tax_Deduction
             - Advances_or_Loans_Repayment
```

## 5. Generating the Payslip (PDF)
In Bubble, use a plugin like **PDF Conjurer** or **SelectPDF** to generate a visually appealing payslip summarizing these exact calculations. You will then save this PDF file to your **Supabase Storage Bucket** and link the file URL to the `payslips` table.
