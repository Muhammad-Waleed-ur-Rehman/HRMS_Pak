# HRMS Pakistan: Supabase Database & Security Schema

This document outlines the foundational database tables and the crucial Row Level Security (RLS) policies needed to ensure strict multi-tenant isolation. You can run this directly in your Supabase project's SQL Editor.

## 1. Multi-Tenant Database Schema

```sql
-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ==========================================s
-- TABLES
-- ==========================================

-- 1. Create Companies (Tenants) Table
CREATE TABLE IF NOT EXISTS companies (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    address TEXT,
    contact_email VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Create Users Table (Extends Supabase Auth)
-- We map our custom users table to Supabase's auth.users
DO $$ BEGIN
    CREATE TYPE user_role AS ENUM ('super_admin', 'hr_manager', 'employee');
EXCEPTION WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    role user_role NOT NULL DEFAULT 'employee',
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100),
    cnic_encrypted TEXT NOT NULL, -- Encrypted in Bubble before hitting Supabase
    phone VARCHAR(20),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. Create Employee & Payroll Settings Table
CREATE TABLE IF NOT EXISTS employee_details (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    department VARCHAR(100),
    designation VARCHAR(100),
    base_salary NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    eobi_registered BOOLEAN DEFAULT FALSE,
    joining_date DATE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 4. Create Attendance Table
CREATE TABLE IF NOT EXISTS attendance (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    date DATE NOT NULL DEFAULT CURRENT_DATE,
    check_in TIMESTAMP WITH TIME ZONE,
    check_out TIMESTAMP WITH TIME ZONE,
    status VARCHAR(20) DEFAULT 'Present', -- Present, Absent, Late, Half-day
    UNIQUE (user_id, date) -- Ensures only one attendance record per user per day
);

-- 5. Create Leaves Table
DO $$ BEGIN
    CREATE TYPE leave_status AS ENUM ('Pending', 'Approved', 'Rejected');
EXCEPTION WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS leaves (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    reason TEXT,
    status leave_status DEFAULT 'Pending',
    approved_by UUID REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 6. Create Payslips Table
CREATE TABLE IF NOT EXISTS payslips (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    month_year VARCHAR(7) NOT NULL, -- Format: YYYY-MM
    base_salary NUMERIC(10, 2) NOT NULL,
    eobi_deduction NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    tax_deduction NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    unpaid_leave_deduction NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    net_salary NUMERIC(10, 2) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

## 2. Row Level Security (RLS) Policies

This is the most critical part for a multi-tenant app. It guarantees that even if a bug occurs in the Bubble frontend, Supabase will physically block Company A from seeing Company B's data at the database level.

```sql
-- ==========================================
-- ROW LEVEL SECURITY (RLS)
-- ==========================================

-- Enable RLS on all tables
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE employee_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE leaves ENABLE ROW LEVEL SECURITY;
ALTER TABLE payslips ENABLE ROW LEVEL SECURITY;

-- Security Definer Function: Securely fetches the current user's company_id
CREATE OR REPLACE FUNCTION get_current_company_id()
RETURNS UUID AS $$
  SELECT company_id FROM users WHERE id = auth.uid();
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- Helper Function: Check if current user is HR or Admin
CREATE OR REPLACE FUNCTION is_hr_or_admin()
RETURNS BOOLEAN AS $$
  SELECT role IN ('hr_manager', 'super_admin') FROM users WHERE id = auth.uid();
$$ LANGUAGE sql STABLE SECURITY DEFINER;


-- 1. Companies Policies
DROP POLICY IF EXISTS "Users can view their own company" ON companies;
CREATE POLICY "Users can view their own company"
ON companies FOR SELECT
USING (id = get_current_company_id());


-- 2. Users Policies
DROP POLICY IF EXISTS "Users can view their own company users" ON users;
CREATE POLICY "Users can view their own company users"
ON users FOR SELECT
USING (company_id = get_current_company_id());

DROP POLICY IF EXISTS "HR can manage company users" ON users;
CREATE POLICY "HR can manage company users"
ON users FOR ALL
USING (company_id = get_current_company_id() AND is_hr_or_admin());


-- 3. Attendance Policies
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


-- 4. Leaves Policies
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


-- 5. Payslips Policies
DROP POLICY IF EXISTS "Employees can view own payslips" ON payslips;
CREATE POLICY "Employees can view own payslips"
ON payslips FOR SELECT
USING (user_id = auth.uid());

DROP POLICY IF EXISTS "HR can manage payslips" ON payslips;
CREATE POLICY "HR can manage payslips"
ON payslips FOR ALL
USING (company_id = get_current_company_id() AND is_hr_or_admin());
```
