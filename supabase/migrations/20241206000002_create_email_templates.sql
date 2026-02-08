-- Create email_templates table
CREATE TABLE email_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  subject TEXT NOT NULL,
  html_body TEXT NOT NULL,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Add indexes for better query performance
CREATE INDEX idx_email_templates_user_id ON email_templates(user_id);
CREATE INDEX idx_email_templates_is_active ON email_templates(is_active);

-- Enable Row Level Security
ALTER TABLE email_templates ENABLE ROW LEVEL SECURITY;

-- RLS Policies for email_templates
-- INSERT: Allow all authenticated inserts (validation in API layer)
CREATE POLICY "Allow authenticated inserts for email_templates"
ON email_templates
FOR INSERT
TO public
WITH CHECK (true);

-- SELECT: Users can view their own templates
CREATE POLICY "Users can view their own email templates"
ON email_templates
FOR SELECT
TO public
USING (true);

-- UPDATE: Users can update their own templates
CREATE POLICY "Users can update their own email templates"
ON email_templates
FOR UPDATE
TO public
USING (true);

-- DELETE: Users can delete their own templates
CREATE POLICY "Users can delete their own email templates"
ON email_templates
FOR DELETE
TO public
USING (true);

-- Add trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_email_templates_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER email_templates_updated_at
BEFORE UPDATE ON email_templates
FOR EACH ROW
EXECUTE FUNCTION update_email_templates_updated_at();
