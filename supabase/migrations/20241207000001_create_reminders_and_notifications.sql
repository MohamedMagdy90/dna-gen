-- Migration: Create Reminders and Notifications System
-- Created: 2024-12-07
-- Description: Adds reminders and notifications tables for lead follow-up system

-- =====================================================
-- 1. CREATE REMINDERS TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS reminders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_by_id UUID NOT NULL REFERENCES users(id) ON DELETE SET NULL,
  created_by_name TEXT NOT NULL,

  title TEXT NOT NULL,
  description TEXT,
  reminder_date DATE NOT NULL,
  reminder_time TIME NOT NULL,

  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'dismissed', 'snoozed')),

  snoozed_until TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  completed_by_id UUID REFERENCES users(id) ON DELETE SET NULL,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_reminders_user_id ON reminders(user_id);
CREATE INDEX IF NOT EXISTS idx_reminders_company_id ON reminders(company_id);
CREATE INDEX IF NOT EXISTS idx_reminders_reminder_date ON reminders(reminder_date);
CREATE INDEX IF NOT EXISTS idx_reminders_status ON reminders(status);
CREATE INDEX IF NOT EXISTS idx_reminders_created_at ON reminders(created_at DESC);

-- RLS Policies
ALTER TABLE reminders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow insert reminders" ON reminders;
DROP POLICY IF EXISTS "Users can view reminders" ON reminders;
DROP POLICY IF EXISTS "Users can update reminders" ON reminders;
DROP POLICY IF EXISTS "Users can delete reminders" ON reminders;

CREATE POLICY "Allow insert reminders" ON reminders FOR INSERT WITH CHECK (true);
CREATE POLICY "Users can view reminders" ON reminders FOR SELECT USING (true);
CREATE POLICY "Users can update reminders" ON reminders FOR UPDATE USING (true);
CREATE POLICY "Users can delete reminders" ON reminders FOR DELETE USING (true);

-- Table comment
COMMENT ON TABLE reminders IS 'Stores follow-up reminders for leads with priority and status tracking';

-- =====================================================
-- 2. CREATE NOTIFICATIONS TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reminder_id UUID REFERENCES reminders(id) ON DELETE CASCADE,

  type TEXT NOT NULL CHECK (type IN ('reminder_due', 'reminder_overdue', 'lead_assigned', 'status_changed')),
  title TEXT NOT NULL,
  message TEXT NOT NULL,

  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  read_at TIMESTAMPTZ,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_is_read ON notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON notifications(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(user_id, is_read);

-- RLS Policies
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow insert notifications" ON notifications;
DROP POLICY IF EXISTS "Users can view notifications" ON notifications;
DROP POLICY IF EXISTS "Users can update notifications" ON notifications;
DROP POLICY IF EXISTS "Users can delete notifications" ON notifications;

CREATE POLICY "Allow insert notifications" ON notifications FOR INSERT WITH CHECK (true);
CREATE POLICY "Users can view notifications" ON notifications FOR SELECT USING (true);
CREATE POLICY "Users can update notifications" ON notifications FOR UPDATE USING (true);
CREATE POLICY "Users can delete notifications" ON notifications FOR DELETE USING (true);

-- Table comment
COMMENT ON TABLE notifications IS 'Stores in-app notifications for users including reminder alerts';

-- =====================================================
-- 3. UPDATE ACTIVITY_LOG CONSTRAINT
-- =====================================================

-- Drop existing constraint
ALTER TABLE activity_log DROP CONSTRAINT IF EXISTS activity_log_activity_type_check;

-- Add new constraint with reminder activity types
ALTER TABLE activity_log ADD CONSTRAINT activity_log_activity_type_check
  CHECK (activity_type IN (
    'lead_created',
    'lead_edited',
    'lead_assigned',
    'lead_transferred',
    'status_changed',
    'email_sent',
    'whatsapp_sent',
    'meeting_scheduled',
    'meeting_completed',
    'note_added',
    'contact_enriched',
    'reminder_created',
    'reminder_completed',
    'reminder_snoozed',
    'reminder_dismissed'
  ));
