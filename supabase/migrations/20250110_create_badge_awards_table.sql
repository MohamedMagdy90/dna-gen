-- Create badge_awards table for permanent badge history
CREATE TABLE IF NOT EXISTS badge_awards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  badge_type TEXT NOT NULL,
  badge_name TEXT NOT NULL,
  badge_icon TEXT NOT NULL,
  badge_color TEXT NOT NULL,
  badge_description TEXT NOT NULL,
  kpi_type TEXT, -- NULL for aggregate badges like 'team_leader', 'on_fire', etc.
  achievement_value NUMERIC NOT NULL, -- The percentage achieved when badge was earned
  period_type TEXT, -- 'daily', 'weekly', 'monthly', etc.
  earned_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  metadata JSONB, -- Additional details like target_value, current_value, etc.
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Create indexes for fast lookups
CREATE INDEX idx_badge_awards_user_id ON badge_awards(user_id);
CREATE INDEX idx_badge_awards_badge_type ON badge_awards(badge_type);
CREATE INDEX idx_badge_awards_earned_at ON badge_awards(earned_at DESC);
CREATE INDEX idx_badge_awards_user_badge ON badge_awards(user_id, badge_type);

-- Create unique constraint to prevent duplicate badge awards
-- A user can only earn each badge type once (unless it's tied to a specific KPI)
CREATE UNIQUE INDEX idx_badge_awards_unique ON badge_awards(user_id, badge_type, COALESCE(kpi_type, ''));

-- Enable RLS
ALTER TABLE badge_awards ENABLE ROW LEVEL SECURITY;

-- RLS Policies
-- Users can view their own badge awards
CREATE POLICY "Users can view their own badge awards"
  ON badge_awards
  FOR SELECT
  USING (user_id = auth.uid());

-- Users with can_view_team_performance can view all badge awards
CREATE POLICY "Team performance viewers can see all badge awards"
  ON badge_awards
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM users u
      JOIN roles r ON u.role = r.name
      WHERE u.id = auth.uid()
      AND r.permissions->>'can_view_team_performance' = 'true'
    )
  );

-- Only the system (API) can insert badge awards
CREATE POLICY "System can insert badge awards"
  ON badge_awards
  FOR INSERT
  WITH CHECK (true);

-- Add trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_badge_awards_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_badge_awards_updated_at
  BEFORE UPDATE ON badge_awards
  FOR EACH ROW
  EXECUTE FUNCTION update_badge_awards_updated_at();

-- Add comment to table
COMMENT ON TABLE badge_awards IS 'Permanent badge achievement history for users';
COMMENT ON COLUMN badge_awards.kpi_type IS 'NULL for aggregate badges (team_leader, on_fire, etc.), otherwise the specific KPI type';
COMMENT ON COLUMN badge_awards.achievement_value IS 'The achievement percentage when the badge was first earned';
COMMENT ON COLUMN badge_awards.metadata IS 'Additional context like target_value, current_value, period dates, etc.';
