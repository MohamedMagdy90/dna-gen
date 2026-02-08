-- Disable RLS on user_kpis table
-- Authentication is already handled by API routes using session-based auth
ALTER TABLE user_kpis DISABLE ROW LEVEL SECURITY;

-- Drop all RLS policies (no longer needed)
DROP POLICY IF EXISTS "Users can view their own KPIs" ON user_kpis;
DROP POLICY IF EXISTS "Admins can view all KPIs" ON user_kpis;
DROP POLICY IF EXISTS "Only admins can insert KPIs" ON user_kpis;
DROP POLICY IF EXISTS "Only admins can update KPIs" ON user_kpis;
DROP POLICY IF EXISTS "Only admins can delete KPIs" ON user_kpis;

-- Add comment explaining why RLS is disabled
COMMENT ON TABLE user_kpis IS 'RLS disabled - authentication handled by API routes using JWT session tokens';
