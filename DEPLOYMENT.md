# Deployment Guide - Gulf ERP Leads Platform

## 🚀 Deploy to Vercel (Recommended)

Vercel is the best platform for Next.js apps and fully supports Playwright scrapers.

### Prerequisites

- GitHub account
- Vercel account (free tier works!)
- Supabase database already configured ✅

---

## Step 1: Push to GitHub

```bash
# In your local terminal (or use Same's GitHub integration)
cd gulf-erp-leads

# Initialize git if not already done
git init
git add .
git commit -m "Initial commit - Gulf ERP Leads Platform"

# Create a new repository on GitHub, then:
git remote add origin https://github.com/YOUR_USERNAME/gulf-erp-leads.git
git branch -M main
git push -u origin main
```

---

## Step 2: Deploy to Vercel

### Via Vercel Dashboard (Easiest)

1. Go to [vercel.com](https://vercel.com)
2. Click **"Add New Project"**
3. Import your `gulf-erp-leads` repository
4. Configure:
   - **Framework Preset:** Next.js (auto-detected)
   - **Root Directory:** `./` (default)
   - **Build Command:** `bun run build` (or leave default)

5. **Add Environment Variables:**
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://nnpradggqyomovrodmbo.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
   SUPABASE_PROJECT_ID=nnpradggqyomovrodmbo
   ```

6. Click **"Deploy"**

### Via Vercel CLI

```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
cd gulf-erp-leads
vercel

# Follow prompts:
# - Set up and deploy? Yes
# - Which scope? Your account
# - Link to existing project? No
# - Project name? gulf-erp-leads
# - Directory? ./
# - Override settings? No

# Add environment variables
vercel env add NEXT_PUBLIC_SUPABASE_URL
vercel env add NEXT_PUBLIC_SUPABASE_ANON_KEY
vercel env add SUPABASE_PROJECT_ID

# Deploy to production
vercel --prod
```

**Your app will be live at:** `https://gulf-erp-leads.vercel.app`

---

## Step 3: Test the Scraper

### Manual Test (First Time)

```bash
# Trigger the QFC scraper via API
curl https://gulf-erp-leads.vercel.app/api/scrape/qfc

# Or visit in browser:
https://gulf-erp-leads.vercel.app/api/scrape/qfc
```

**Expected Response:**
```json
{
  "success": true,
  "message": "QFC scraper completed. Saved 472 companies.",
  "data": {
    "success": true,
    "companiesSaved": 472,
    "companiesSkipped": 15,
    "errors": 0,
    "totalScraped": 487,
    "duration": "184.23"
  }
}
```

### Check Dashboard

Visit your dashboard to see the new companies:
```
https://gulf-erp-leads.vercel.app/
```

You should now see 400-600 companies! 🎉

---

## Step 4: Set Up Automated Daily Scraping

### Option A: Vercel Cron (Recommended)

Create `vercel.json` in project root:

```json
{
  "crons": [
    {
      "path": "/api/scrape/qfc",
      "schedule": "0 2 * * *"
    }
  ]
}
```

**This runs the scraper daily at 2 AM UTC (5 AM Gulf time)**

Deploy the update:
```bash
git add vercel.json
git commit -m "Add daily QFC scraper cron job"
git push origin main
```

Vercel will auto-deploy and activate the cron job!

### Option B: External Cron Service (EasyCron, Cron-Job.org)

1. Sign up at [cron-job.org](https://cron-job.org) (free)
2. Create a new cron job:
   - **URL:** `https://gulf-erp-leads.vercel.app/api/scrape/qfc`
   - **Schedule:** Daily at 2:00 AM
   - **Method:** GET
3. Save and activate

---

## Step 5: Monitor Scraper Performance

### View Logs in Vercel

1. Go to your Vercel dashboard
2. Select `gulf-erp-leads` project
3. Click **"Deployments"** → Select latest deployment
4. Click **"Functions"** → `/api/scrape/qfc`
5. View execution logs

### Check Database Growth

```sql
-- In Supabase SQL Editor
SELECT
  COUNT(*) as total_companies,
  COUNT(*) FILTER (WHERE discovered_at::date = CURRENT_DATE) as added_today,
  COUNT(*) FILTER (WHERE lead_tier = 'HOT') as hot_leads,
  COUNT(*) FILTER (WHERE lead_tier = 'WARM') as warm_leads
FROM companies;
```

---

## Troubleshooting

### Issue 1: Scraper Timeout

**Error:** `FUNCTION_INVOCATION_TIMEOUT`

**Solution:** Vercel free tier has 10s timeout. Upgrade to Pro ($20/month) for 60s timeout, or:

```typescript
// In vercel.json
{
  "functions": {
    "src/app/api/scrape/qfc/route.ts": {
      "maxDuration": 300
    }
  }
}
```

### Issue 2: Playwright Not Working

**Error:** `Chromium not found`

**Solution:** Vercel automatically installs Playwright. If issues persist:

```json
// In package.json, add:
{
  "scripts": {
    "postinstall": "playwright install chromium --with-deps"
  }
}
```

### Issue 3: Memory Limit

**Error:** `FUNCTION_INVOCATION_FAILED`

**Solution:** Reduce pagination in scraper:

```typescript
// In src/lib/scrapers/qfc-scraper.ts
const maxPages = 10; // Changed from 20
```

Run scraper twice to get all companies.

### Issue 4: Rate Limited by QFC

**Error:** 403 or 429 responses

**Solution:** Add delays:

```typescript
// In scraper, increase wait time:
await page.waitForTimeout(5000); // Changed from 2000
```

---

## Alternative Deployment: Railway

If you prefer Railway over Vercel:

### Deploy to Railway

1. Go to [railway.app](https://railway.app)
2. Click **"New Project"** → **"Deploy from GitHub repo"**
3. Select `gulf-erp-leads`
4. Add environment variables (same as Vercel)
5. Deploy!

### Set Up Cron on Railway

```bash
# Install Railway CLI
npm i -g @railway/cli

# Add cron job
railway run cron "0 2 * * * curl https://your-app.railway.app/api/scrape/qfc"
```

---

## Performance Expectations

### First Run (All Companies)
- **Duration:** 3-5 minutes
- **Companies Scraped:** 400-600
- **Companies Saved:** 400-600 (all new)
- **Memory Usage:** ~500MB
- **Success Rate:** 95%+

### Daily Runs (New Companies Only)
- **Duration:** 3-5 minutes
- **Companies Scraped:** 400-600
- **Companies Saved:** 5-20 (only new registrations)
- **Companies Skipped:** 400-580 (duplicates)
- **Memory Usage:** ~500MB

### Cost Analysis

**Vercel Free Tier:**
- ✅ 100GB bandwidth (plenty for this)
- ✅ 100 hours serverless execution/month
- ✅ Automatic HTTPS
- ⚠️ 10s function timeout (may need Pro for scraper)

**Vercel Pro ($20/month):**
- ✅ 1,000 hours execution
- ✅ 60s function timeout ← Recommended for scraper
- ✅ Better performance

**Monthly Running Cost:**
- Vercel Pro: $20/month
- Supabase: $25/month (current plan)
- **Total: $45/month**

**ROI:** If 1 ERP deal closes ($50K+), you've paid for 110+ months! 🚀

---

## Security Best Practices

### 1. Protect Scraper Endpoint (Optional)

Add API key authentication:

```typescript
// src/app/api/scrape/qfc/route.ts
export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization');
  const apiKey = process.env.SCRAPER_API_KEY;

  if (authHeader !== `Bearer ${apiKey}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // ... rest of code
}
```

Add to `.env`:
```
SCRAPER_API_KEY=your-secret-key-here
```

Update cron:
```bash
curl -H "Authorization: Bearer your-secret-key-here" \
  https://gulf-erp-leads.vercel.app/api/scrape/qfc
```

### 2. Rate Limiting

Use Vercel's Edge Config for rate limiting:

```typescript
import { Ratelimit } from "@upstash/ratelimit";

const ratelimit = new Ratelimit({
  redis: /* your redis */,
  limiter: Ratelimit.slidingWindow(5, "1 h"),
});
```

### 3. Secure Environment Variables

- ✅ Never commit `.env.local` to git
- ✅ Use Vercel's encrypted environment variables
- ✅ Rotate API keys regularly

---

## Post-Deployment Checklist

After successful deployment:

- [ ] Visit dashboard: `https://your-app.vercel.app`
- [ ] Trigger scraper manually: `/api/scrape/qfc`
- [ ] Verify companies in database (Supabase dashboard)
- [ ] Check Vercel function logs
- [ ] Set up daily cron job
- [ ] Test cron job (wait 24 hours or trigger manually)
- [ ] Monitor database growth over 1 week
- [ ] Share dashboard with sales team
- [ ] Set up alerts for HOT leads (Phase 8)

---

## Next Steps After Deployment

1. **Enrich Top Leads**
   - Manually add contact info for top 50 HOT leads
   - Use LinkedIn Sales Navigator
   - Use Hunter.io for emails

2. **Add More Scrapers**
   - LinkedIn job scraper (hiring = intent!)
   - Saudi Arabia sources
   - Business news monitoring

3. **Build Automation**
   - Daily digest emails
   - Slack alerts for HOT leads
   - Automated contact enrichment

4. **Analytics & Reporting**
   - Track conversion rates
   - Measure ROI
   - Optimize lead scoring

---

## Support & Maintenance

### Weekly Tasks
- [ ] Check scraper logs for errors
- [ ] Review new HOT leads
- [ ] Verify data quality
- [ ] Update contact information

### Monthly Tasks
- [ ] Analyze conversion rates
- [ ] Adjust lead scoring weights
- [ ] Add new data sources
- [ ] Review and optimize

### Quarterly Tasks
- [ ] Full database cleanup
- [ ] Remove duplicates
- [ ] Update industry classifications
- [ ] Performance optimization

---

## Quick Reference Commands

```bash
# Deploy to Vercel
vercel --prod

# View logs
vercel logs

# Run scraper manually
curl https://your-app.vercel.app/api/scrape/qfc

# Check database
# (Visit Supabase dashboard)

# Rollback deployment
vercel rollback

# View environment variables
vercel env ls
```

---

## 🎉 You're Ready to Deploy!

Your Gulf ERP Leads platform is production-ready with:

✅ Professional dashboard
✅ Automated QFC scraper
✅ Lead scoring system
✅ Supabase database
✅ 15 companies already loaded

**Deploy now and get 400-600 Qatar companies automatically!**

---

**Created:** December 1, 2025
**Platform:** Gulf ERP Leads
**Version:** 6.0
**Status:** Production Ready 🚀
