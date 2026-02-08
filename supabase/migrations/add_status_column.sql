-- Add status column to companies table
ALTER TABLE companies
ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'qualified', 'won', 'lost'));

-- Create index for better query performance
CREATE INDEX IF NOT EXISTS idx_companies_status ON companies(status);

-- Add comment for documentation
COMMENT ON COLUMN companies.status IS 'Lead status: new, contacted, qualified, won, lost';

-- Update existing records to set default status
UPDATE companies
SET status = 'new'
WHERE status IS NULL;
