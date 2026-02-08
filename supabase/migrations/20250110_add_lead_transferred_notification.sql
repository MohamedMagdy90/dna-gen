-- Migration: Add lead_transferred notification type
-- Created: 2025-01-10
-- Description: Adds 'lead_transferred' to notification types

-- Drop existing constraint
ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_type_check;

-- Add new constraint with lead_transferred type
ALTER TABLE notifications ADD CONSTRAINT notifications_type_check
  CHECK (type IN (
    'reminder_due',
    'reminder_overdue',
    'lead_assigned',
    'lead_transferred',
    'status_changed',
    'meeting_reminder'
  ));
