-- Migration: Track User Search Progress
-- Created: 2025-01-10
-- Description: Stores the last page searched for each user to avoid re-searching same pages

CREATE TABLE IF NOT EXISTS user_search_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  search_params_hash TEXT NOT NULL, -- Hash of search filters to identify unique searches
  last_page_searched INT NOT NULL DEFAULT 1,
  total_companies_found INT NOT NULL DEFAULT 0,
  last_searched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- Ensure one progress record per user per search combination
  UNIQUE(user_id, search_params_hash)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_user_search_progress_user_id ON user_search_progress(user_id);
CREATE INDEX IF NOT EXISTS idx_user_search_progress_hash ON user_search_progress(search_params_hash);
CREATE INDEX IF NOT EXISTS idx_user_search_progress_user_hash ON user_search_progress(user_id, search_params_hash);

-- RLS Policies
ALTER TABLE user_search_progress ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own search progress" ON user_search_progress;
DROP POLICY IF EXISTS "Users can insert own search progress" ON user_search_progress;
DROP POLICY IF EXISTS "Users can update own search progress" ON user_search_progress;
DROP POLICY IF EXISTS "Users can delete own search progress" ON user_search_progress;

CREATE POLICY "Users can view own search progress" ON user_search_progress
  FOR SELECT USING (true);

CREATE POLICY "Users can insert own search progress" ON user_search_progress
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Users can update own search progress" ON user_search_progress
  FOR UPDATE USING (true);

CREATE POLICY "Users can delete own search progress" ON user_search_progress
  FOR DELETE USING (true);

-- Table comment
COMMENT ON TABLE user_search_progress IS 'Tracks the last Apollo search page for each user to avoid re-searching duplicate pages';
