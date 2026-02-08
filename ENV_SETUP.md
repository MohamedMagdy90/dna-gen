# 🔑 Apollo API Key Setup

## Step 1: Add Your API Key Here (Local Testing)

Open the file: `.env.local`

Replace `PASTE_YOUR_APOLLO_API_KEY_HERE` with your actual Apollo API key:

```bash
APOLLO_API_KEY=your_actual_key_from_apollo
```

**Save the file.**

---

## Step 2: Add API Key to Netlify (Production Deployment)

For the deployed site to work with Apollo contacts, you MUST add the key to Netlify:

### Option A: Via Netlify Dashboard (Recommended)
1. Go to: https://app.netlify.com/sites/same-65xwpjr8zzl-latest/overview
2. Click **"Site settings"**
3. Click **"Environment variables"** (in left sidebar)
4. Click **"Add a variable"**
5. Add:
   - **Key**: `APOLLO_API_KEY`
   - **Value**: `your_actual_key_from_apollo`
6. Click **"Create variable"**
7. Go back to "Deploys" and click **"Trigger deploy"** → **"Deploy site"**

### Option B: Tell Me When Ready
Once you paste your API key in `.env.local` and tell me, I can:
1. Build the project
2. Deploy to Netlify
3. Give you instructions to add the env var in Netlify dashboard

---

## ✅ How to Test

After adding the key:
1. Go to your deployed site
2. Click **"Scrape Companies"** → **"Scrape QFC"**
3. Wait for scraping to complete
4. Click on any company
5. You should see **real contacts with mobile numbers!** 📱

---

## 🆘 Need Help?

If you see "No contact" after scraping, it means:
- Apollo API key is not set in Netlify (only in .env.local)
- OR the company doesn't exist in Apollo's database

**Solution**: Make sure you added the key to Netlify environment variables (Step 2 above)
