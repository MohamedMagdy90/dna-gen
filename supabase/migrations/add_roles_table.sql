-- ============================================
-- FLEXIBLE ROLE MANAGEMENT SYSTEM
-- ============================================
-- Creates roles table and migrates existing users

-- 1. Create roles table
CREATE TABLE IF NOT EXISTS roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT UNIQUE NOT NULL,
  description TEXT,
  can_delete_leads BOOLEAN DEFAULT false,
  can_see_all_leads BOOLEAN DEFAULT false,
  can_assign_leads BOOLEAN DEFAULT false,
  is_system_role BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Create indexes
CREATE INDEX IF NOT EXISTS idx_roles_name ON roles(name);

-- 3. Enable RLS
ALTER TABLE roles ENABLE ROW LEVEL SECURITY;

-- 4. Create policy for reading roles
DROP POLICY IF EXISTS "Allow authenticated users to read roles" ON roles;
CREATE POLICY "Allow authenticated users to read roles" ON roles
  FOR SELECT
  USING (auth.role() = 'authenticated' OR auth.role() = 'anon');

-- 5. Grant permissions
GRANT ALL ON roles TO service_role;
GRANT ALL ON roles TO anon;
GRANT ALL ON roles TO authenticated;

-- 6. Create default system roles
INSERT INTO roles (name, description, can_delete_leads, can_see_all_leads, can_assign_leads, is_system_role)
VALUES
  ('Super Admin', 'Full access to all features and data', true, true, true, true),
  ('Manager', 'Can view all leads and assign them to team members', false, true, true, true),
  ('Sales Representative', 'Can only view and manage own leads', false, false, false, true)
ON CONFLICT (name) DO NOTHING;

-- 7. Add role_id column to users table
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS role_id UUID REFERENCES roles(id);

-- 8. Create index on users.role_id
CREATE INDEX IF NOT EXISTS idx_users_role_id ON users(role_id);

-- 9. Migrate existing users to new role system
-- Update admin users
UPDATE users
SET role_id = (SELECT id FROM roles WHERE name = 'Super Admin')
WHERE role = 'admin' AND role_id IS NULL;

-- Update manager users
UPDATE users
SET role_id = (SELECT id FROM roles WHERE name = 'Manager')
WHERE role = 'manager' AND role_id IS NULL;

-- Update sales rep users
UPDATE users
SET role_id = (SELECT id FROM roles WHERE name = 'Sales Representative')
WHERE role = 'sales_rep' AND role_id IS NULL;

-- 10. Success message
SELECT
  '✅ Role management system created successfully!' AS status,
  (SELECT COUNT(*) FROM roles) AS total_roles,
  (SELECT COUNT(*) FROM roles WHERE is_system_role = true) AS system_roles,
  (SELECT COUNT(*) FROM users WHERE role_id IS NOT NULL) AS users_with_roles;
