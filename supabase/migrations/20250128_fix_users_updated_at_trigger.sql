-- ============================================
-- Migration: Fix users table updated_at trigger
-- Date: 2025-01-28
-- Issue: PostgreSQL error "record new has no field updated_at"
-- ============================================

-- Drop all triggers that reference updated_at on users table
DO $$
DECLARE
    trigger_record RECORD;
BEGIN
    FOR trigger_record IN
        SELECT trigger_name
        FROM information_schema.triggers
        WHERE event_object_table = 'users'
          AND trigger_schema = 'public'
    LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS %I ON users', trigger_record.trigger_name);
        RAISE NOTICE 'Dropped trigger: %', trigger_record.trigger_name;
    END LOOP;
END $$;

-- Ensure updated_at column does NOT exist (users table doesn't need it)
ALTER TABLE users DROP COLUMN IF EXISTS updated_at;

-- Verify
SELECT
    CASE
        WHEN COUNT(*) = 0 THEN '✅ No triggers on users table - issue fixed!'
        ELSE '⚠️ Still has triggers: ' || string_agg(trigger_name, ', ')
    END AS status
FROM information_schema.triggers
WHERE event_object_table = 'users'
  AND trigger_schema = 'public';
