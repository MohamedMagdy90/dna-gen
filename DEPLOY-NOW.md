# 🚀 Deploy in 5 Minutes

## Quick Start: Get Your Scraper Running NOW

### Step 1: Push to GitHub (2 minutes)

```bash
# If you haven't already:
git init
git add .
git commit -m "Gulf ERP Leads Platform - Ready to deploy"

# Create repo on GitHub, then:
git remote add origin https://github.com/YOUR_USERNAME/gulf-erp-leads.git
git push -u origin main
```

**OR use Same's GitHub integration** - Click the GitHub button in Same!

---

### Step 2: Deploy to Vercel (2 minutes)

1. Go to **[vercel.com/new](https://vercel.com/new)**
2. Click **"Import Git Repository"**
3. Select your `gulf-erp-leads` repo
4. Click **"Deploy"** (don't change anything!)

**Your app is now live!** 🎉

---

### Step 3: Add Environment Variables (1 minute)

In Vercel dashboard:

1. Go to **Settings** → **Environment Variables**
2. Add these three:

```
NEXT_PUBLIC_SUPABASE_URL
https://nnpradggqyomovrodmbo.supabase.co

NEXT_PUBLIC_SUPABASE_ANON_KEY
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5ucHJhZGdncXlvbW92cm9kbWJvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ2MDg2MjQsImV4cCI6MjA4MDE4NDYyNH0.C-YnNVXGvhdcpcvNPAKCN_xXouNQ3a9etGn7etrWcIY

SUPABASE_PROJECT_ID
nnpradggqyomovrodmbo
```

3. Click **"Redeploy"** (top right)

---

### Step 4: Run the Scraper!

Once redeployed, trigger the scraper:

**Option A:** Open in browser
```
https://your-app-name.vercel.app/api/scrape/qfc
```

**Option B:** Use curl
```bash
curl https://your-app-name.vercel.app/api/scrape/qfc
```

**Wait 3-5 minutes** for scraper to complete!

---

### Step 5: Check Results

Visit your dashboard:
```
https://your-app-name.vercel.app/
```

**You should now see 400-600 companies!** 🎉

---

## Set Up Daily Auto-Scraping (Optional)

### Add to your project root: `vercel.json`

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

Push to GitHub:
```bash
git add vercel.json
git commit -m "Add daily scraper cron"
git push
```

Vercel will auto-deploy and run scraper daily at 2 AM!

---

## Troubleshooting

### "This Serverless Function has timed out"

Upgrade to Vercel Pro ($20/month) for 60s timeout:
- Vercel Dashboard → **Settings** → **Upgrade to Pro**

OR reduce pages in scraper:
```typescript
// src/lib/scrapers/qfc-scraper.ts
const maxPages = 10; // Run twice to get all companies
```

### "Module not found"

Redeploy:
- Vercel Dashboard → **Deployments** → **Redeploy**

### Scraper shows 0 companies

Check Vercel logs:
- **Deployments** → Latest → **Functions** → View logs

---

## That's It!

✅ Dashboard live
✅ Scraper deployed
✅ Database connected
✅ 400-600 leads incoming

**Total time: ~5 minutes**

Now go get those ERP leads! 💪

---

## Full Documentation

For advanced setup, monitoring, and automation:
👉 See [DEPLOYMENT.md](./DEPLOYMENT.md)
