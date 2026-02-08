-- Add can_view_team_performance permission to roles table
ALTER TABLE roles
ADD COLUMN IF NOT EXISTS can_view_team_performance BOOLEAN DEFAULT FALSE;

-- Update system roles to have team performance access
-- Assuming 'Super Admin' and 'Manager' roles should have this permission by default
UPDATE roles
SET can_view_team_performance = TRUE
WHERE name IN ('Super Admin', 'Manager', 'Sales Manager', 'Admin')
  OR is_system_role = TRUE;

-- Add comment to column
COMMENT ON COLUMN roles.can_view_team_performance IS 'Permission to view team-wide performance leaderboard';
