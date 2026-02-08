-- Add can_see_unassigned_leads permission to roles table
ALTER TABLE roles
ADD COLUMN IF NOT EXISTS can_see_unassigned_leads BOOLEAN DEFAULT FALSE;

-- Update system roles to have unassigned leads access by default
-- Manager and Super Admin should be able to see unassigned leads
UPDATE roles
SET can_see_unassigned_leads = TRUE
WHERE name IN ('Super Admin', 'Manager', 'Sales Manager', 'Admin')
  OR is_system_role = TRUE;

-- Add comment to column
COMMENT ON COLUMN roles.can_see_unassigned_leads IS 'Permission to view leads that have not been assigned to any user';
