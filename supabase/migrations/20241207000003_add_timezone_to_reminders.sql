-- Migration: Add timezone support to reminders
-- Created: 2024-12-07
-- Description: Adds reminder_datetime column to properly handle timezone-aware reminders

-- Add reminder_datetime column (combines date + time into a single timestamptz)
ALTER TABLE reminders ADD COLUMN IF NOT EXISTS reminder_datetime TIMESTAMPTZ;

-- Populate existing reminders by combining date and time (assumes UTC for existing data)
UPDATE reminders
SET reminder_datetime = (reminder_date || ' ' || reminder_time)::timestamptz
WHERE reminder_datetime IS NULL;

-- Make it NOT NULL after populating
ALTER TABLE reminders ALTER COLUMN reminder_datetime SET NOT NULL;

-- Add index for faster queries
CREATE INDEX IF NOT EXISTS idx_reminders_reminder_datetime ON reminders(reminder_datetime);

-- Add comment
COMMENT ON COLUMN reminders.reminder_datetime IS 'Full timestamp with timezone for when the reminder is due. Stored in UTC, displayed in user''s local timezone.';
