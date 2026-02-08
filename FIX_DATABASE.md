# Database Cleanup Required

## Problem
The current database has company names with addresses concatenated:
- "Moore Stephens & Partners - Certified Public Accountants Office No. 202, Floor No. 2..."
- Arabic names are missing

## Solution
Run this SQL in Supabase SQL Editor:

```sql
-- 1. Delete all companies (they have bad data)
DELETE FROM contacts;
DELETE FROM intent_signals;
DELETE FROM companies;

-- 2. Verify tables are empty
SELECT COUNT(*) FROM companies;
```

## Next Steps
After running the SQL:
1. Click "Clear All" button on the dashboard
2. Re-run scrapers to get clean data with proper Arabic names
