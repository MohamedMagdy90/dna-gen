-- Create user_off_days table
CREATE TABLE IF NOT EXISTS user_off_days (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  off_date DATE NOT NULL,
  reason TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, off_date)
);

-- Create index for faster queries
CREATE INDEX idx_user_off_days_user_id ON user_off_days(user_id);
CREATE INDEX idx_user_off_days_date ON user_off_days(off_date);
CREATE INDEX idx_user_off_days_user_date ON user_off_days(user_id, off_date);

-- Enable RLS
ALTER TABLE user_off_days ENABLE ROW LEVEL SECURITY;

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
