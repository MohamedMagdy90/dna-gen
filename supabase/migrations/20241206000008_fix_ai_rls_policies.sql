-- Fix RLS policies for ai_settings and ai_research tables
-- The app uses custom JWT authentication, not Supabase Auth
-- Therefore auth.uid() returns null and breaks RLS policies
-- We disable RLS and rely on application-level authentication instead

-- Drop existing policies that use auth.uid()
DROP POLICY IF EXISTS "Users can view own AI settings" ON ai_settings;
DROP POLICY IF EXISTS "Users can insert own AI settings" ON ai_settings;
DROP POLICY IF EXISTS "Users can update own AI settings" ON ai_settings;

DROP POLICY IF EXISTS "Users can view all AI research" ON ai_research;
DROP POLICY IF EXISTS "Users can insert AI research" ON ai_research;
DROP POLICY IF EXISTS "Users can update their own AI research" ON ai_research;

-- Disable RLS since the app handles auth at application level
ALTER TABLE ai_settings DISABLE ROW LEVEL SECURITY;
ALTER TABLE ai_research DISABLE ROW LEVEL SECURITY;

-- Note: The application already implements authentication via:
-- 1. JWT session tokens stored in cookies
-- 2. getSession() function in /lib/auth/session.ts
-- 3. Middleware protection on API routes
-- Therefore, RLS is not needed and would cause issues with null auth.uid()
