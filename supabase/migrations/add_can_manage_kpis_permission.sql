-- Add can_manage_kpis column to roles table
ALTER TABLE roles
ADD COLUMN IF NOT EXISTS can_manage_kpis BOOLEAN DEFAULT false;

-- Add can_manage_kpis column to users table
ALTER TABLE users
ADD COLUMN IF NOT EXISTS can_manage_kpis BOOLEAN DEFAULT false;

-- Update Super Admin role to have KPI management permission
UPDATE roles
SET can_manage_kpis = true
WHERE name = 'Super Admin' AND is_system_role = true;

-- Update existing Super Admin users to have KPI management permission
UPDATE users
SET can_manage_kpis = true
WHERE role = 'admin' OR can_assign_leads = true;

-- Add comment
COMMENT ON COLUMN roles.can_manage_kpis IS 'Permission to manage user KPIs in settings';
COMMENT ON COLUMN users.can_manage_kpis IS 'User permission to manage KPIs (derived from role)';
