-- Drop the old table if it exists
DROP TABLE IF EXISTS user_off_days CASCADE;

-- Create new user_off_days table with weekday-based recurring pattern
CREATE TABLE IF NOT EXISTS user_off_days (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day_of_week INTEGER NOT NULL CHECK (day_of_week >= 0 AND day_of_week <= 6), -- 0=Sunday, 1=Monday, ..., 6=Saturday
  reason TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, day_of_week)
);

-- Create index for faster queries
CREATE INDEX idx_user_off_days_user_id ON user_off_days(user_id);
CREATE INDEX idx_user_off_days_day ON user_off_days(day_of_week);

-- Enable RLS
ALTER TABLE user_off_days ENABLE ROW LEVEL SECURITY;

-- Drop old policies if they exist
DROP POLICY IF EXISTS "Users can view their own off days" ON user_off_days;
DROP POLICY IF EXISTS "Admins can view all off days" ON user_off_days;
DROP POLICY IF EXISTS "Admins can insert off days" ON user_off_days;
DROP POLICY IF EXISTS "Admins can update off days" ON user_off_days;
DROP POLICY IF EXISTS "Admins can delete off days" ON user_off_days;

-- RLS Policies
-- Users can view their own off days
CREATE POLICY "Users can view their own off days"
  ON user_off_days FOR SELECT
  USING (user_id = auth.uid()::uuid);

-- Admins can view all off days
CREATE POLICY "Admins can view all off days"
  ON user_off_days FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()::uuid
      AND users.can_manage_kpis = true
    )
  );

-- Admins can insert off days
CREATE POLICY "Admins can insert off days"
  ON user_off_days FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()::uuid
      AND users.can_manage_kpis = true
    )
  );

-- Admins can update off days
CREATE POLICY "Admins can update off days"
  ON user_off_days FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()::uuid
      AND users.can_manage_kpis = true
    )
  );

-- Admins can delete off days
CREATE POLICY "Admins can delete off days"
  ON user_off_days FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()::uuid
      AND users.can_manage_kpis = true
    )
  );
