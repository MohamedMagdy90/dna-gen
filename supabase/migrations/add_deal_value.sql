-- Add deal_value column to companies table
ALTER TABLE companies
ADD COLUMN IF NOT EXISTS deal_value DECIMAL(15, 2);

-- Add deal_value column to status_history table
ALTER TABLE status_history
ADD COLUMN IF NOT EXISTS deal_value DECIMAL(15, 2);

-- Add comment to document the columns
COMMENT ON COLUMN companies.deal_value IS 'The total value of the deal when status is won';
COMMENT ON COLUMN status_history.deal_value IS 'The deal value when status changed to won';
