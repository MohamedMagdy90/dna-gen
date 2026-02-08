-- Drop the existing foreign key constraint
ALTER TABLE user_kpis
DROP CONSTRAINT IF EXISTS user_kpis_user_id_fkey;

-- Add the correct foreign key to public.users table
ALTER TABLE user_kpis
ADD CONSTRAINT user_kpis_user_id_fkey
FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;

-- Update the comment to reflect the correct relationship
COMMENT ON COLUMN user_kpis.user_id IS 'References public.users table, not auth.users';
