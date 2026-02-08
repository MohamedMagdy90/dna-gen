-- ============================================
-- FIX USERS TABLE RLS POLICIES
-- ============================================
-- This adds UPDATE and INSERT policies so users can be created/modified

-- Drop existing restrictive policies
DROP POLICY IF EXISTS "Allow authenticated users to read users" ON users;

-- Create comprehensive policies

-- 1. SELECT - Anyone can read users (for login, user lists, etc.)
CREATE POLICY "Allow read access to users" ON users
  FOR SELECT
  USING (true);

-- 2. INSERT - Allow anon to create users (for registration/admin creating users)
CREATE POLICY "Allow insert for users" ON users
  FOR INSERT
  WITH CHECK (true);

-- 3. UPDATE - Allow anon to update users (for password changes, profile updates)
CREATE POLICY "Allow update for users" ON users
  FOR UPDATE
  USING (true);

-- 4. DELETE - Allow anon to delete users (for admin user management)
CREATE POLICY "Allow delete for users" ON users
  FOR DELETE
  USING (true);

-- Success message
SELECT '✅ RLS policies updated successfully!' AS status;
