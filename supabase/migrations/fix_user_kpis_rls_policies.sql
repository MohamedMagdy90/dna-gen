-- Drop all existing RLS policies on user_kpis
DROP POLICY IF EXISTS "Users can view their own KPIs" ON user_kpis;
DROP POLICY IF EXISTS "Admins can view all KPIs" ON user_kpis;
DROP POLICY IF EXISTS "Only admins can insert KPIs" ON user_kpis;
DROP POLICY IF EXISTS "Only admins can update KPIs" ON user_kpis;
DROP POLICY IF EXISTS "Only admins can delete KPIs" ON user_kpis;

-- Create new policies that check public.users table

-- Policy: Users can view their own KPIs
CREATE POLICY "Users can view their own KPIs"
  ON user_kpis
  FOR SELECT
  USING (
    user_id IN (
      SELECT id FROM users WHERE id = auth.uid()
    )
  );

-- Policy: Admins can view all KPIs (users with can_manage_kpis permission)
CREATE POLICY "Admins can view all KPIs"
  ON user_kpis
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM users u
      WHERE u.id = auth.uid()
      AND u.can_manage_kpis = true
    )
  );

-- Policy: Only admins can insert KPIs
CREATE POLICY "Only admins can insert KPIs"
  ON user_kpis
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users u
      WHERE u.id = auth.uid()
      AND u.can_manage_kpis = true
    )
  );

-- Policy: Only admins can update KPIs
CREATE POLICY "Only admins can update KPIs"
  ON user_kpis
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM users u
      WHERE u.id = auth.uid()
      AND u.can_manage_kpis = true
    )
  );

-- Policy: Only admins can delete KPIs
CREATE POLICY "Only admins can delete KPIs"
  ON user_kpis
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM users u
      WHERE u.id = auth.uid()
      AND u.can_manage_kpis = true
    )
  );

-- Add comment
COMMENT ON TABLE user_kpis IS 'Stores KPI targets assigned to users - RLS policies check public.users table';
