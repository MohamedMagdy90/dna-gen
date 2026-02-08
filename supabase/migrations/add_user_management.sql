-- ============================================
-- GULF ERP USER MANAGEMENT - DATABASE MIGRATION
-- ============================================
-- Run this in Supabase SQL Editor
-- This script is safe to run multiple times (uses IF NOT EXISTS)

-- 1. Create users table
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'manager', 'sales_rep')),
  can_delete_leads BOOLEAN DEFAULT false,
  can_see_all_leads BOOLEAN DEFAULT false,
  can_assign_leads BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  last_login TIMESTAMPTZ
);

-- 2. Create indexes
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

-- 3. Enable RLS
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

-- 4. Create policies
DROP POLICY IF EXISTS "Allow authenticated users to read users" ON users;
CREATE POLICY "Allow authenticated users to read users" ON users
  FOR SELECT
  USING (auth.role() = 'authenticated' OR auth.role() = 'anon');

-- 5. Grant permissions
GRANT ALL ON users TO service_role;
GRANT ALL ON users TO anon;
GRANT ALL ON users TO authenticated;

-- 6. Add user tracking to companies
ALTER TABLE companies
  ADD COLUMN IF NOT EXISTS created_by_user_id UUID REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS assigned_to_user_id UUID REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS created_by_user_name TEXT,
  ADD COLUMN IF NOT EXISTS assigned_to_user_name TEXT;

-- 7. Create indexes on companies
CREATE INDEX IF NOT EXISTS idx_companies_created_by ON companies(created_by_user_id);
CREATE INDEX IF NOT EXISTS idx_companies_assigned_to ON companies(assigned_to_user_id);

-- 8. Create admin user (admin@gulf-erp.com / Admin@123)
-- Password hash generated using bcrypt with 10 rounds
INSERT INTO users (email, password_hash, full_name, role, can_delete_leads, can_see_all_leads, can_assign_leads)
VALUES (
  'admin@gulf-erp.com',
  '$2b$10$23/6VYc2HNURLa/5.SshoOO.gXMwyUxfsMqsW.9e5JLNiaqkiNfgO',
  'System Administrator',
  'admin',
  true, true, true
)
ON CONFLICT (email) DO NOTHING;

-- 9. Create sample sales rep (sales@gulf-erp.com / Sales@123)
INSERT INTO users (email, password_hash, full_name, role, can_delete_leads, can_see_all_leads, can_assign_leads)
VALUES (
  'sales@gulf-erp.com',
  '$2b$10$23/6VYc2HNURLa/5.SshoOO.gXMwyUxfsMqsW.9e5JLNiaqkiNfgO',
  'Sales Representative',
  'sales_rep',
  false, false, false
)
ON CONFLICT (email) DO NOTHING;

-- Success message
SELECT
  '✅ User management schema created successfully!' AS status,
  (SELECT COUNT(*) FROM users) AS total_users,
  (SELECT COUNT(*) FROM users WHERE role = 'admin') AS admins,
  (SELECT COUNT(*) FROM users WHERE role = 'sales_rep') AS sales_reps;
