-- Drop the old table if it exists
DROP TABLE IF EXISTS user_off_days CASCADE;

-- Create flexible user_off_days table supporting both recurring and specific dates
CREATE TABLE IF NOT EXISTS user_off_days (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('weekly_off', 'public_holiday', 'custom')),
  
  -- For weekly recurring off days (type='weekly_off')
  day_of_week INTEGER CHECK (
    (type = 'weekly_off' AND day_of_week >= 0 AND day_of_week <= 6) OR 
    (type != 'weekly_off' AND day_of_week IS NULL)
  ), -- 0=Sunday, 1=Monday, ..., 6=Saturday
  
  -- For specific date off days (type='public_holiday' or 'custom')
  specific_date DATE CHECK (
    (type IN ('public_holiday', 'custom') AND specific_date IS NOT NULL) OR
    (type = 'weekly_off' AND specific_date IS NULL)
  ),
  
  reason TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  -- Unique constraints
  UNIQUE(user_id, type, day_of_week) WHERE type = 'weekly_off',
  UNIQUE(user_id, type, specific_date) WHERE type IN ('public_holiday', 'custom')
);

-- Create indexes for faster queries
CREATE INDEX idx_user_off_days_user_id ON user_off_days(user_id);
CREATE INDEX idx_user_off_days_type ON user_off_days(type);
CREATE INDEX idx_user_off_days_day_of_week ON user_off_days(day_of_week) WHERE day_of_week IS NOT NULL;
CREATE INDEX idx_user_off_days_specific_date ON user_off_days(specific_date) WHERE specific_date IS NOT NULL;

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

-- Add helpful comment
COMMENT ON TABLE user_off_days IS 'Stores user off days - supports weekly recurring (e.g., every Friday), public holidays (specific dates), and custom one-time off days';
COMMENT ON COLUMN user_off_days.type IS 'weekly_off = recurring weekly (uses day_of_week), public_holiday = specific date holiday, custom = one-time custom off day';
COMMENT ON COLUMN user_off_days.day_of_week IS 'For weekly_off type: 0=Sunday, 1=Monday, 2=Tuesday, 3=Wednesday, 4=Thursday, 5=Friday, 6=Saturday';
COMMENT ON COLUMN user_off_days.specific_date IS 'For public_holiday and custom types: the specific date';
