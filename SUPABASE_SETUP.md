# Supabase Database Setup

## ⚠️ Schema Error Fix

You're seeing this error because the Supabase database schema needs to be set up correctly:
```
Could not find the 'name' column of 'companies' in the schema cache
```

## 🔧 Quick Fix (5 minutes)

### Step 1: Open Supabase SQL Editor

1. Go to your Supabase project: https://app.supabase.com
2. Click on your project (the one with the keys you're using in `.env.local`)
3. Click **SQL Editor** in the left sidebar
4. Click **New query**

### Step 2: Run the Schema Setup Script

1. Copy the **entire contents** of the file `supabase-schema.sql` (in this project folder)
2. Paste it into the SQL Editor
3. Click **Run** (or press Cmd/Ctrl + Enter)

This will:
- ✅ Create the `companies` table with all required columns
- ✅ Create the `contacts` table with all required columns
- ✅ Set up proper indexes for performance
- ✅ Configure Row Level Security (RLS) policies
- ✅ Refresh the schema cache

### Step 3: Verify the Setup

After running the SQL script, verify it worked:

**Option A: Check in Supabase Dashboard**
1. Go to **Table Editor** in Supabase
2. You should see two tables: `companies` and `contacts`
3. Click on `companies` - verify these columns exist:
   - `id` (uuid)
   - `name` (text) ✅ **This is the missing column!**
   - `source` (text)
   - `country` (text)
   - `industry` (text)
   - `employee_count` (int4)
   - `revenue` (numeric)
   - `website` (text)
   - `technologies` (text)
   - `lead_score` (int4)
   - `status` (text)
   - `discovered_at` (timestamptz)
   - `last_updated` (timestamptz)

**Option B: Use the Verification API**
1. After deploying, visit: https://same-65xwpjr8zzl-latest.netlify.app/api/verify-schema
2. You should see: `✅ Schema is correctly configured!`

### Step 4: Test Lead Search Again

Now try searching for leads again:
1. Go to: https://same-65xwpjr8zzl-latest.netlify.app
2. Select: **Saudi Arabia** + **Manufacturing** + default job titles
3. Click **Find ERP Leads**

You should now see leads being saved successfully! 🎉

## 📊 Expected Results

After the fix, you should see in Netlify logs:
```
✅ [LEAD SEARCH] Created company: Hilti Saudi Arabia (abc-123-def)
✅ [LEAD SEARCH] Saved 25 leads to database
```

Instead of:
```
❌ [LEAD SEARCH] Error saving company: Could not find the 'name' column
```

## 🆘 Troubleshooting

### "Permission denied for table companies"
Run this additional SQL:
```sql
GRANT ALL ON companies TO anon;
GRANT ALL ON contacts TO anon;
GRANT ALL ON companies TO authenticated;
GRANT ALL ON contacts TO authenticated;
```

### "Table already exists"
If you have old tables, the script will drop them first. **Warning:** This deletes existing data!

If you want to keep existing data, remove the `DROP TABLE` lines at the top of `supabase-schema.sql`.

### Still seeing errors?
1. Check your Supabase project URL and keys in `.env.local`
2. Make sure you're using the **service_role** key, not the **anon** key
3. Verify RLS policies are correctly set in Supabase dashboard

## 📝 Environment Variables

Make sure you have these in **both** places:

**Local (`.env.local`):**
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
APOLLO_API_KEY=your-apollo-api-key
```

**Netlify (Site Settings → Environment Variables):**
```
NEXT_PUBLIC_SUPABASE_URL = https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY = your-anon-key
APOLLO_API_KEY = your-apollo-api-key
```

## ✅ Success Criteria

You'll know it's working when:
- ✅ No more "Could not find the 'name' column" errors
- ✅ Leads appear in the table after searching
- ✅ Companies and contacts are saved to Supabase
- ✅ Lead count increases in the dashboard stats

---

**Need help?** Check the API logs at `/api/verify-schema` or contact Same support.
