-- Add last contact tracking to companies table
ALTER TABLE companies
ADD COLUMN last_contact_method TEXT CHECK (last_contact_method IN ('email', 'whatsapp', 'both')),
ADD COLUMN last_contact_date TIMESTAMPTZ,
ADD COLUMN last_email_date TIMESTAMPTZ,
ADD COLUMN last_whatsapp_date TIMESTAMPTZ;

-- Add indexes for filtering
CREATE INDEX idx_companies_last_contact_method ON companies(last_contact_method);
CREATE INDEX idx_companies_last_contact_date ON companies(last_contact_date DESC);

-- Add comments for documentation
COMMENT ON COLUMN companies.last_contact_method IS 'Last contact method used: email, whatsapp, or both';
COMMENT ON COLUMN companies.last_contact_date IS 'Timestamp of most recent contact';
COMMENT ON COLUMN companies.last_email_date IS 'Timestamp of most recent email sent';
COMMENT ON COLUMN companies.last_whatsapp_date IS 'Timestamp of most recent WhatsApp message sent';
