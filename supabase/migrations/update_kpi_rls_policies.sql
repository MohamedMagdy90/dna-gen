-- Drop old policies that check for can_assign_leads
DROP POLICY IF EXISTS "Admins can view all KPIs" ON user_kpis;
DROP POLICY IF EXISTS "Only admins can insert KPIs" ON user_kpis;
DROP POLICY IF EXISTS "Only admins can update KPIs" ON user_kpis;
DROP POLICY IF EXISTS "Only admins can delete KPIs" ON user_kpis;

-- Create new policies that check for can_manage_kpis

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
