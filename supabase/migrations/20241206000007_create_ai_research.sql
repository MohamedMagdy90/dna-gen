-- Create ai_research table to store company research results
CREATE TABLE IF NOT EXISTS ai_research (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  company_name TEXT NOT NULL,
  website_url TEXT,
  research_summary TEXT NOT NULL,
  business_type TEXT,
  products_services TEXT,
  employee_count_estimate TEXT,
  additional_info JSONB,
  researched_at TIMESTAMPTZ DEFAULT NOW(),
  researched_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create index for fast company lookup
CREATE INDEX IF NOT EXISTS idx_ai_research_company_id ON ai_research(company_id);
CREATE INDEX IF NOT EXISTS idx_ai_research_created_at ON ai_research(created_at DESC);

-- Create ai_settings table to store API keys (encrypted in app layer)
CREATE TABLE IF NOT EXISTS ai_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  gemini_api_key TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id)
);

-- Note: RLS is NOT enabled because this app uses custom JWT authentication
-- instead of Supabase Auth. auth.uid() would return null.
-- Authentication is handled at the application level via:
-- - JWT session tokens in cookies
-- - getSession() function in /lib/auth/session.ts
-- - Middleware protection on API routes
