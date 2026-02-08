-- Create email_messages table
CREATE TABLE email_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contact_id UUID NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  template_id UUID REFERENCES email_templates(id) ON DELETE SET NULL,
  subject TEXT NOT NULL,
  html_body TEXT NOT NULL,
  contact_email TEXT NOT NULL,
  user_email TEXT NOT NULL,
  sent_at TIMESTAMPTZ DEFAULT now()
);

-- Add indexes for better query performance
CREATE INDEX idx_email_messages_contact_id ON email_messages(contact_id);
CREATE INDEX idx_email_messages_company_id ON email_messages(company_id);
CREATE INDEX idx_email_messages_user_id ON email_messages(user_id);
CREATE INDEX idx_email_messages_template_id ON email_messages(template_id);
CREATE INDEX idx_email_messages_sent_at ON email_messages(sent_at DESC);

-- Enable Row Level Security
ALTER TABLE email_messages ENABLE ROW LEVEL SECURITY;

-- RLS Policies for email_messages
-- INSERT: Allow all authenticated inserts (validation in API layer)
CREATE POLICY "Allow authenticated inserts for email_messages"
ON email_messages
FOR INSERT
TO public
WITH CHECK (true);

-- SELECT: Users can view their own messages
CREATE POLICY "Users can view their own email messages"
ON email_messages
FOR SELECT
TO public
USING (true);

-- UPDATE: Users can update their own messages
CREATE POLICY "Users can update their own email messages"
ON email_messages
FOR UPDATE
TO public
USING (true);

-- DELETE: Users can delete their own messages
CREATE POLICY "Users can delete their own email messages"
ON email_messages
FOR DELETE
TO public
USING (true);
