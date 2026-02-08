# Apollo.io Integration Setup

This project uses **Apollo.io API** to get **real contact information** (emails, mobile numbers, LinkedIn profiles) for decision makers at scraped companies.

## 🔑 Getting Your Apollo.io API Key

### Step 1: Sign Up for Apollo.io
1. Go to [https://www.apollo.io/](https://www.apollo.io/)
2. Click "Sign Up" and create an account
3. Choose the **Paid Plan** ($49-99/month):
   - **Basic Plan**: $49/month (10,000 credits)
   - **Professional Plan**: $79/month (20,000 credits)
   - **Organization Plan**: $99/month (unlimited users)

### Step 2: Get Your API Key
1. Log in to your Apollo.io account
2. Click on your profile icon (top right)
3. Go to **Settings** → **API**
4. Click **"Create API Key"**
5. Copy your API key (starts with `YOUR_API_KEY_...`)

### Step 3: Add API Key to Your Project
1. Open the file: `gulf-erp-leads/.env.local`
2. Replace `your_apollo_api_key_here` with your actual API key:

```bash
APOLLO_API_KEY=YOUR_ACTUAL_API_KEY_HERE
```

3. Save the file
4. Restart the dev server:
```bash
cd gulf-erp-leads
bun run dev
```

## 🚀 How It Works

### Automatic Contact Enrichment
When you click **"Scrape QFC"**:

1. ✅ Scraper finds companies from QFC Public Register
2. ✅ For each company, Apollo.io searches for decision makers:
   - CEO, Managing Director, CTO, CFO, etc.
   - **Real emails** (verified)
   - **Real mobile numbers** (not landlines)
   - LinkedIn profiles
3. ✅ Saves up to 5 contacts per company
4. ✅ Shows contacts in dashboard with email/call buttons

### Credit Usage
- **1 credit** = 1 contact with full info (email + phone + LinkedIn)
- Scraping **25 companies** = ~50-125 credits used (2-5 contacts per company)
- **10,000 credits/month** = ~200 companies enriched per month

## 📊 What You Get

### Per Contact:
- ✅ Full name (Mohammed Al-Thani, Fatima Al-Kuwari, etc.)
- ✅ Job title (CEO, Managing Director, CTO, etc.)
- ✅ **Verified email address**
- ✅ **Mobile phone number** (not landline)
- ✅ LinkedIn profile URL
- ✅ Decision maker flag

### Example Contact:
```json
{
  "full_name": "Ahmed Al-Kuwari",
  "job_title": "CEO",
  "email": "ahmed.kuwari@company.qa",
  "email_verified": true,
  "phone": "+974 5555 1234",
  "linkedin_url": "https://linkedin.com/in/ahmed-kuwari",
  "is_decision_maker": true
}
```

## 💰 Pricing Comparison

| Plan | Price/Month | Credits | Companies/Month |
|------|------------|---------|-----------------|
| **Basic** | $49 | 10,000 | ~200 |
| **Professional** | $79 | 20,000 | ~400 |
| **Organization** | $99 | 30,000 | ~600 |

## ⚙️ Configuration

### Adjust Contact Search Settings
Edit: `src/lib/enrichment/apollo.ts`

```typescript
per_page: 5, // Number of contacts per company (1-10)
person_titles: ['CEO', 'Managing Director', 'CTO'], // Target titles
reveal_phone_number: true, // Get mobile numbers
```

## 🔧 Troubleshooting

### No Contacts Found
- Company name might not exist in Apollo database
- Try companies with LinkedIn presence
- Apollo has best coverage for well-known companies

### API Errors
- Check your API key is correct in `.env.local`
- Verify you have credits remaining
- Check API rate limits (10 requests/second)

### Phone Numbers Not Showing
- Set `reveal_phone_number: true` in `apollo.ts`
- Some contacts don't have public phone numbers
- Apollo provides numbers when available

## 📞 Support

- **Apollo.io Support**: support@apollo.io
- **API Documentation**: https://docs.apollo.io/
- **Pricing**: https://www.apollo.io/pricing

## 🎯 Next Steps

1. ✅ Get Apollo.io API key ($49/month)
2. ✅ Add API key to `.env.local`
3. ✅ Restart dev server
4. ✅ Click "Clear All" to remove fake data
5. ✅ Click "Scrape QFC" to get real companies with real contacts
6. ✅ Click on any company to see decision makers with mobile numbers

**You'll now have REAL contact information for Qatar leads!** 🎉
