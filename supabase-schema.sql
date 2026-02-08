-- Gulf ERP Lead Generator - Supabase Schema
-- Run this SQL in your Supabase SQL Editor to set up the database

-- Drop existing tables if they exist (careful - this deletes data!)
DROP TABLE IF EXISTS contacts CASCADE;
DROP TABLE IF EXISTS companies CASCADE;

-- Create companies table
CREATE TABLE companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'Apollo.io Search',
  country TEXT,
  industry TEXT,
  employee_count INTEGER,
  revenue NUMERIC,
  website TEXT,
  technologies TEXT,
  lead_score INTEGER NOT NULL DEFAULT 50,
  status TEXT DEFAULT 'new',
  discovered_at TIMESTAMPTZ DEFAULT NOW(),
  last_updated TIMESTAMPTZ DEFAULT NOW()
);

-- Create contacts table
CREATE TABLE contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  job_title TEXT NOT NULL,
  email TEXT,
  email_verified BOOLEAN DEFAULT false,
  phone TEXT,
  linkedin_url TEXT,
  is_decision_maker BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes for better query performance
CREATE INDEX idx_companies_lead_score ON companies(lead_score DESC);
CREATE INDEX idx_companies_status ON companies(status);
CREATE INDEX idx_companies_country ON companies(country);
CREATE INDEX idx_companies_industry ON companies(industry);
CREATE INDEX idx_contacts_company_id ON contacts(company_id);
CREATE INDEX idx_contacts_email ON contacts(email);

-- Enable Row Level Security (RLS)
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE contacts ENABLE ROW LEVEL SECURITY;

-- Create policies for authenticated access
-- Allow all operations for authenticated users
CREATE POLICY "Allow all for authenticated users" ON companies
  FOR ALL
  USING (auth.role() = 'authenticated' OR auth.role() = 'anon');

CREATE POLICY "Allow all for authenticated users" ON contacts
  FOR ALL
  USING (auth.role() = 'authenticated' OR auth.role() = 'anon');

-- Grant permissions to service role
GRANT ALL ON companies TO service_role;
GRANT ALL ON contacts TO service_role;
GRANT ALL ON companies TO anon;
GRANT ALL ON contacts TO anon;
GRANT ALL ON companies TO authenticated;
GRANT ALL ON contacts TO authenticated;

-- Refresh schema cache
NOTIFY pgrst, 'reload schema';

-- Success message
SELECT 'Schema setup complete! Tables created successfully.' AS status;
