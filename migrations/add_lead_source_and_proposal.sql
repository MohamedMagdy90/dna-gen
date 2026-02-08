-- Add lead_source column to companies table
ALTER TABLE companies
ADD COLUMN IF NOT EXISTS lead_source VARCHAR(255);

-- Add proposal_value column to companies table for the new "Proposal" status
ALTER TABLE companies
ADD COLUMN IF NOT EXISTS proposal_value DECIMAL(15, 2);

-- Update the CHECK constraint on companies.status to include 'proposal'
ALTER TABLE companies
DROP CONSTRAINT IF EXISTS companies_status_check;

ALTER TABLE companies
ADD CONSTRAINT companies_status_check
CHECK (status IN ('new', 'contacted', 'qualified', 'proposal', 'won', 'lost'));

-- Create lead_sources table for managing available lead sources
CREATE TABLE IF NOT EXISTS lead_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL UNIQUE,
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add some default lead sources
INSERT INTO lead_sources (name, description) VALUES
  ('Manual Entry', 'Lead manually created by a user'),
  ('Apollo.io', 'Lead imported from Apollo.io'),
  ('Website Form', 'Lead submitted through website contact form'),
  ('Referral', 'Lead received through referral'),
  ('Cold Call', 'Lead generated from cold calling'),
  ('Email Campaign', 'Lead generated from email marketing'),
  ('Social Media', 'Lead from social media channels'),
  ('Trade Show', 'Lead from trade shows or events')
ON CONFLICT (name) DO NOTHING;

-- Add proposal_value to status_history table
ALTER TABLE status_history
ADD COLUMN IF NOT EXISTS proposal_value DECIMAL(15, 2);

-- Update the CHECK constraint on status_history to include 'proposal'
ALTER TABLE status_history
DROP CONSTRAINT IF EXISTS status_history_new_status_check;

ALTER TABLE status_history
ADD CONSTRAINT status_history_new_status_check
CHECK (new_status IN ('new', 'contacted', 'qualified', 'proposal', 'won', 'lost'));

-- Add index on lead_source for faster queries
CREATE INDEX IF NOT EXISTS idx_companies_lead_source ON companies(lead_source);
