-- Add saved_filters column to users table
-- This stores filters as JSONB array to avoid PostgREST schema cache issues

ALTER TABLE public.users
ADD COLUMN IF NOT EXISTS saved_filters JSONB DEFAULT '[]'::jsonb;

-- Add comment
COMMENT ON COLUMN public.users.saved_filters IS 'Array of saved filter configurations. Each filter has: {id, name, filter_config, is_default}';

-- Create index for faster filtering on default filter
CREATE INDEX IF NOT EXISTS idx_users_saved_filters ON public.users USING gin(saved_filters);
