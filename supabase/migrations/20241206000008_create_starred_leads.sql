-- Migration: Create starred_leads table for user-based favorites
-- Created: 2024-12-06

-- Create starred_leads table
CREATE TABLE IF NOT EXISTS starred_leads (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  starred_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  -- Ensure each user can only star a company once
  UNIQUE (user_id, company_id)
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_starred_leads_user_id ON starred_leads(user_id);
CREATE INDEX IF NOT EXISTS idx_starred_leads_company_id ON starred_leads(company_id);
CREATE INDEX IF NOT EXISTS idx_starred_leads_user_company ON starred_leads(user_id, company_id);

-- Add RLS policies (using permissive approach like other tables)
ALTER TABLE starred_leads ENABLE ROW LEVEL SECURITY;

-- Drop any existing policies
DROP POLICY IF EXISTS "Allow users to manage their starred leads" ON starred_leads;

-- Create permissive policy for all operations
CREATE POLICY "Allow users to manage their starred leads"
  ON starred_leads
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- Add comment
COMMENT ON TABLE starred_leads IS 'User-specific starred/favorited leads';
