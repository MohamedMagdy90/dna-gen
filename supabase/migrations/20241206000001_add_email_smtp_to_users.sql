-- Add SMTP email configuration fields to users table
ALTER TABLE users
ADD COLUMN smtp_host TEXT,
ADD COLUMN smtp_port INTEGER DEFAULT 587,
ADD COLUMN smtp_user TEXT,
ADD COLUMN smtp_password TEXT,
ADD COLUMN smtp_from_name TEXT,
ADD COLUMN smtp_secure BOOLEAN DEFAULT true;

-- Add comment for documentation
COMMENT ON COLUMN users.smtp_host IS 'SMTP server hostname (e.g., smtp.gmail.com)';
COMMENT ON COLUMN users.smtp_port IS 'SMTP server port (587 for TLS, 465 for SSL)';
COMMENT ON COLUMN users.smtp_user IS 'SMTP authentication username';
COMMENT ON COLUMN users.smtp_password IS 'SMTP authentication password (encrypted)';
COMMENT ON COLUMN users.smtp_from_name IS 'Display name for sent emails';
COMMENT ON COLUMN users.smtp_secure IS 'Use TLS/SSL encryption';
