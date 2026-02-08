-- Create user_kpis table for tracking user KPI targets
CREATE TABLE IF NOT EXISTS user_kpis (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kpi_type TEXT NOT NULL CHECK (kpi_type IN ('sales_target', 'contact_target', 'meeting_target', 'win_rate')),
  target_value NUMERIC(15, 2) NOT NULL CHECK (target_value > 0),
  period_type TEXT NOT NULL CHECK (period_type IN ('daily', 'weekly', 'monthly', 'quarterly', 'yearly')),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),

  -- Ensure one active KPI per user per type per period
  UNIQUE (user_id, kpi_type, period_type, is_active)
);

-- Add index for faster lookups
CREATE INDEX idx_user_kpis_user_id ON user_kpis(user_id);
CREATE INDEX idx_user_kpis_active ON user_kpis(user_id, is_active) WHERE is_active = true;

-- Add RLS policies
ALTER TABLE user_kpis ENABLE ROW LEVEL SECURITY;

-- Policy: Users can view their own KPIs
CREATE POLICY "Users can view their own KPIs"
  ON user_kpis
  FOR SELECT
  USING (auth.uid() = user_id);

-- Policy: Admins can view all KPIs (users with can_assign_leads permission)
CREATE POLICY "Admins can view all KPIs"
  ON user_kpis
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM auth.users u
      WHERE u.id = auth.uid()
      AND u.raw_user_meta_data->>'can_assign_leads' = 'true'
    )
  );

-- Policy: Only admins can insert KPIs
CREATE POLICY "Only admins can insert KPIs"
  ON user_kpis
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM auth.users u
      WHERE u.id = auth.uid()
      AND u.raw_user_meta_data->>'can_assign_leads' = 'true'
    )
  );

-- Policy: Only admins can update KPIs
CREATE POLICY "Only admins can update KPIs"
  ON user_kpis
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM auth.users u
      WHERE u.id = auth.uid()
      AND u.raw_user_meta_data->>'can_assign_leads' = 'true'
    )
  );

-- Policy: Only admins can delete KPIs
CREATE POLICY "Only admins can delete KPIs"
  ON user_kpis
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM auth.users u
      WHERE u.id = auth.uid()
      AND u.raw_user_meta_data->>'can_assign_leads' = 'true'
    )
  );

-- Add comment
COMMENT ON TABLE user_kpis IS 'Stores KPI targets assigned to users';
COMMENT ON COLUMN user_kpis.kpi_type IS 'Type of KPI: sales_target, contact_target, meeting_target, or win_rate';
COMMENT ON COLUMN user_kpis.target_value IS 'The target value to achieve (dollar amount, count, or percentage)';
COMMENT ON COLUMN user_kpis.period_type IS 'Time period for the KPI: daily, weekly, monthly, quarterly, or yearly';
