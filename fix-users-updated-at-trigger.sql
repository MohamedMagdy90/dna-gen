-- ============================================
-- FIX: Remove updated_at trigger from users table
-- ============================================
-- This fixes the error: "record "new" has no field "updated_at""
-- Run this in Supabase SQL Editor

-- 1. Check if updated_at column exists (it shouldn't)
SELECT column_name
FROM information_schema.columns
WHERE table_name = 'users' AND column_name = 'updated_at';

-- 2. Drop any triggers that try to set updated_at
DO $$
BEGIN
    -- Drop trigger if it exists
    IF EXISTS (
        SELECT 1 FROM pg_trigger
        WHERE tgname = 'set_updated_at'
        AND tgrelid = 'users'::regclass
    ) THEN
        EXECUTE 'DROP TRIGGER set_updated_at ON users;';
        RAISE NOTICE 'Trigger set_updated_at dropped from users table';
    END IF;

    -- Drop other common trigger names
    IF EXISTS (
        SELECT 1 FROM pg_trigger
        WHERE tgname = 'handle_updated_at'
        AND tgrelid = 'users'::regclass
    ) THEN
        EXECUTE 'DROP TRIGGER handle_updated_at ON users;';
        RAISE NOTICE 'Trigger handle_updated_at dropped from users table';
    END IF;

    -- Drop moddatetime trigger if it exists
    IF EXISTS (
        SELECT 1 FROM pg_trigger
        WHERE tgname = 'moddatetime'
        AND tgrelid = 'users'::regclass
    ) THEN
        EXECUTE 'DROP TRIGGER moddatetime ON users;';
        RAISE NOTICE 'Trigger moddatetime dropped from users table';
    END IF;
END $$;

-- 3. List all remaining triggers on users table to verify
SELECT
    trigger_name,
    event_manipulation,
    action_statement
FROM information_schema.triggers
WHERE event_object_table = 'users';

-- 4. Verify the fix
SELECT '✅ Users table trigger check complete!' AS status;
