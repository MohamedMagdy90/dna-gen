# Apply Reminder & Notification Migration

## Quick Start

Run this SQL migration in your Supabase SQL Editor:

```sql
-- Copy and paste the entire contents of:
-- gulf-erp-leads/supabase/migrations/20241207000001_create_reminders_and_notifications.sql
```

## Manual Steps

1. **Go to Supabase Dashboard**: https://supabase.com/dashboard
2. **Select your project**
3. **Click "SQL Editor"** in the left sidebar
4. **Click "New query"**
5. **Copy the entire migration file** from `gulf-erp-leads/supabase/migrations/20241207000001_create_reminders_and_notifications.sql`
6. **Paste it into the SQL Editor**
7. **Click "Run"**

## Verify Migration

After running the migration, verify the tables were created:

```sql
-- Check reminders table
SELECT * FROM reminders LIMIT 1;

-- Check notifications table
SELECT * FROM notifications LIMIT 1;

-- Check updated activity_log constraint
SELECT conname, contype, pg_get_constraintdef(oid)
FROM pg_constraint
WHERE conrelid = 'activity_log'::regclass
AND conname = 'activity_log_activity_type_check';
```

## What Was Created

✅ **reminders** table - Stores follow-up reminders for leads
✅ **notifications** table - Stores in-app notifications for users
✅ **activity_log** constraint updated - Added reminder activity types
✅ **RLS Policies** - Enabled row-level security on both tables
✅ **Indexes** - Created for optimal query performance

## Next Steps

After applying the migration:
1. Restart the dev server
2. Test creating a reminder on a lead
3. Check the notification bell in the header
4. Verify the reminder shows in the company detail modal
