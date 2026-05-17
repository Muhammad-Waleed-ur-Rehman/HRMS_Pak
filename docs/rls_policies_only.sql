-- ==========================================
-- STEP 2 ONLY: RLS Policies (Run this if tables already exist)
-- ==========================================

-- Enable RLS on all tables
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE employee_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE leaves ENABLE ROW LEVEL SECURITY;
ALTER TABLE payslips ENABLE ROW LEVEL SECURITY;

-- Helper Functions
CREATE OR REPLACE FUNCTION get_current_company_id()
RETURNS UUID AS $$
  SELECT company_id FROM users WHERE id = auth.uid();
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION is_hr_or_admin()
RETURNS BOOLEAN AS $$
  SELECT role IN ('hr_manager', 'super_admin') FROM users WHERE id = auth.uid();
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- Companies Policies
DROP POLICY IF EXISTS "Users can view their own company" ON companies;
CREATE POLICY "Users can view their own company"
ON companies FOR SELECT
USING (id = get_current_company_id());

-- Users Policies
DROP POLICY IF EXISTS "Users can view their own company users" ON users;
CREATE POLICY "Users can view their own company users"
ON users FOR SELECT
USING (company_id = get_current_company_id());

DROP POLICY IF EXISTS "HR can manage company users" ON users;
CREATE POLICY "HR can manage company users"
ON users FOR ALL
USING (company_id = get_current_company_id() AND is_hr_or_admin());

-- Employee Details Policies
DROP POLICY IF EXISTS "Employees can view own company employee details" ON employee_details;
CREATE POLICY "Employees can view own company employee details"
ON employee_details FOR SELECT
USING (company_id = get_current_company_id());

DROP POLICY IF EXISTS "HR can manage employee details" ON employee_details;
CREATE POLICY "HR can manage employee details"
ON employee_details FOR ALL
USING (company_id = get_current_company_id() AND is_hr_or_admin());


-- Attendance Policies
DROP POLICY IF EXISTS "Employees can view own attendance" ON attendance;
CREATE POLICY "Employees can view own attendance"
ON attendance FOR SELECT
USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Employees can check-in" ON attendance;
CREATE POLICY "Employees can check-in"
ON attendance FOR INSERT
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "HR can view company attendance" ON attendance;
CREATE POLICY "HR can view company attendance"
ON attendance FOR SELECT
USING (company_id = get_current_company_id() AND is_hr_or_admin());

-- Leaves Policies
DROP POLICY IF EXISTS "Employees can view own leaves" ON leaves;
CREATE POLICY "Employees can view own leaves"
ON leaves FOR SELECT
USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Employees can apply for leave" ON leaves;
CREATE POLICY "Employees can apply for leave"
ON leaves FOR INSERT
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "HR can manage all leaves" ON leaves;
CREATE POLICY "HR can manage all leaves"
ON leaves FOR ALL
USING (company_id = get_current_company_id() AND is_hr_or_admin());

-- Payslips Policies
DROP POLICY IF EXISTS "Employees can view own payslips" ON payslips;
CREATE POLICY "Employees can view own payslips"
ON payslips FOR SELECT
USING (user_id = auth.uid());

DROP POLICY IF EXISTS "HR can manage payslips" ON payslips;
CREATE POLICY "HR can manage payslips"
ON payslips FOR ALL
USING (company_id = get_current_company_id() AND is_hr_or_admin());
