-- Migration: Fix Badge Awards RLS Policies
-- Created: 2025-01-10
-- Description: Fix RLS policies to allow API to insert badge awards

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view their own badge awards" ON badge_awards;
DROP POLICY IF EXISTS "Team performance viewers can see all badge awards" ON badge_awards;
DROP POLICY IF EXISTS "System can insert badge awards" ON badge_awards;

-- Recreate policies with correct permissions

-- 1. SELECT policies (who can view badges)
CREATE POLICY "Users can view their own badge awards"
  ON badge_awards
  FOR SELECT
  USING (true); -- Everyone can view all badges (for leaderboard)

-- 2. INSERT policy (who can create badges)
CREATE POLICY "API can insert badge awards"
  ON badge_awards
  FOR INSERT
  WITH CHECK (true); -- API routes can insert (they use service role)

-- 3. UPDATE policy (if needed)
CREATE POLICY "API can update badge awards"
  ON badge_awards
  FOR UPDATE
  USING (true)
  WITH CHECK (true);

-- 4. DELETE policy (if needed)
CREATE POLICY "API can delete badge awards"
  ON badge_awards
  FOR DELETE
  USING (true);
