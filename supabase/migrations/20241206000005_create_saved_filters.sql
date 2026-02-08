-- Create saved_filters table for storing user filter preferences
CREATE TABLE IF NOT EXISTS public.saved_filters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  filter_config JSONB NOT NULL,
  is_default BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Create index on user_id for faster lookups
CREATE INDEX idx_saved_filters_user_id ON public.saved_filters(user_id);

-- Create index on user_id and is_default for faster default filter lookups
CREATE INDEX idx_saved_filters_user_default ON public.saved_filters(user_id, is_default) WHERE is_default = true;

-- Add comments
COMMENT ON TABLE public.saved_filters IS 'Stores saved filter configurations per user';
COMMENT ON COLUMN public.saved_filters.filter_config IS 'JSON object containing filter settings (status, source, assigned_to, last_contact_method, search, etc.)';
COMMENT ON COLUMN public.saved_filters.is_default IS 'Whether this filter should be loaded by default for the user';

-- Enable RLS
ALTER TABLE public.saved_filters ENABLE ROW LEVEL SECURITY;

-- Policy: Users can view their own saved filters
CREATE POLICY "Users can view own saved filters" ON public.saved_filters
  FOR SELECT
  USING (auth.uid() = user_id);

-- Policy: Users can insert their own saved filters
CREATE POLICY "Users can insert own saved filters" ON public.saved_filters
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Policy: Users can update their own saved filters
CREATE POLICY "Users can update own saved filters" ON public.saved_filters
  FOR UPDATE
  USING (auth.uid() = user_id);

-- Policy: Users can delete their own saved filters
CREATE POLICY "Users can delete own saved filters" ON public.saved_filters
  FOR DELETE
  USING (auth.uid() = user_id);

-- Function to ensure only one default filter per user
CREATE OR REPLACE FUNCTION public.ensure_single_default_filter()
RETURNS TRIGGER AS $$
BEGIN
  -- If setting this filter as default, unset all other defaults for this user
  IF NEW.is_default = true THEN
    UPDATE public.saved_filters
    SET is_default = false
    WHERE user_id = NEW.user_id AND id != NEW.id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to ensure only one default filter per user
CREATE TRIGGER trigger_ensure_single_default_filter
  BEFORE INSERT OR UPDATE ON public.saved_filters
  FOR EACH ROW
  EXECUTE FUNCTION public.ensure_single_default_filter();
