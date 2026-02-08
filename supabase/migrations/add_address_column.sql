-- Add address column to companies table
ALTER TABLE companies ADD COLUMN IF NOT EXISTS address TEXT;

-- Add comment to the column
COMMENT ON COLUMN companies.address IS 'Full street address of the company';
