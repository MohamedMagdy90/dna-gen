-- Migration: Add metadata column to notifications
-- Created: 2024-12-07
-- Description: Adds metadata JSONB column to store additional data like company_id for linking

-- Add metadata column
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS metadata JSONB;

-- Add comment
COMMENT ON COLUMN notifications.metadata IS 'Additional metadata for the notification (e.g., company_id, company_name for linking)';
