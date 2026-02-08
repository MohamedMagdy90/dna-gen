-- Migration: Add Meeting Reminder Notification Type
-- Created: 2024-12-07
-- Description: Adds 'meeting_reminder' to notifications type constraint

-- Drop existing constraint
ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_type_check;

-- Add new constraint with meeting_reminder type
ALTER TABLE notifications ADD CONSTRAINT notifications_type_check
  CHECK (type IN (
    'reminder_due',
    'reminder_overdue',
    'lead_assigned',
    'status_changed',
    'meeting_reminder'
  ));

-- Add comment
COMMENT ON COLUMN notifications.type IS 'Notification type: reminder_due, reminder_overdue, lead_assigned, status_changed, meeting_reminder';
