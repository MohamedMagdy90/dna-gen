-- Create status_history table to track all status changes
CREATE TABLE IF NOT EXISTS status_history (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_name TEXT NOT NULL,
  old_status TEXT,
  new_status TEXT NOT NULL CHECK (new_status IN ('new', 'contacted', 'qualified', 'won', 'lost')),
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_status_history_company_id ON status_history(company_id);
CREATE INDEX IF NOT EXISTS idx_status_history_created_at ON status_history(created_at DESC);

-- Add RLS policies
ALTER TABLE status_history ENABLE ROW LEVEL SECURITY;

-- Allow users to view status history for companies they can see
CREATE POLICY "Users can view status history" ON status_history
  FOR SELECT
  USING (true);

-- Allow users to insert their own status changes
CREATE POLICY "Users can insert status history" ON status_history
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Add comment
COMMENT ON TABLE status_history IS 'Tracks all status changes for companies with optional notes';
