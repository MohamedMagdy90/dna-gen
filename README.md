# Gulf ERP Lead Generator

**Advanced Lead Generation Platform for Qatar & Saudi Arabia**

Find qualified ERP prospects using Apollo.io's powerful search filters. Target companies by industry, size, revenue, technologies used, and decision-maker job titles.

---

## 🚀 What Changed?

### Old Approach (Scraping) ❌
- Scraped QFC Register for company names only
- No contact information available
- Apollo.io couldn't find Qatar companies
- Web scraping fallback gave wrong emails
- Limited to publicly scrapable sources

### New Approach (Apollo.io Advanced Search) ✅
- **Direct Apollo.io API integration** with advanced filters
- **Qualified leads** with real decision-maker contacts
- **Better data coverage**, especially for Saudi Arabia
- **Smart filtering** by industry, company size, revenue, technologies, and job titles
- **No scraping issues** - just direct API calls

---

## 📊 Key Features

### Advanced Search Filters

1. **Target Countries**
   - Qatar
   - Saudi Arabia

2. **Industries** (select multiple)
   - Manufacturing
   - Construction
   - Retail
   - Food & Beverage
   - Healthcare
   - Trading
   - Logistics
   - Distribution
   - Professional Services

3. **Company Size** (employee count)
   - 20-200 (SME ERP)
   - 200-1,000 (Mid-Market ERP)
   - 1,000+ (Enterprise ERP)

4. **Revenue Filter**
   - Minimum $1M annual revenue

5. **Current Technologies** (optional)
   - QuickBooks
   - Tally
   - Zoho
   - Odoo
   - SAP
   - Oracle
   - Microsoft Dynamics (NAV, GP, BC)

   Companies using these are often good upgrade leads!

6. **Target Job Titles** (decision-makers)
   - CFO (Chief Financial Officer)
   - COO (Chief Operating Officer)
   - Finance Manager
   - Operations Manager
   - Supply Chain Manager
   - HR Manager
   - IT Manager
   - Procurement Manager
   - CEO
   - Managing Director

### Lead Scoring

Each lead is automatically scored based on:
- **Job Title Importance** (CFO/COO get higher scores)
- **Email Verification** (verified emails boost score)
- **Phone Number Availability** (mobile contacts preferred)
- **Company Size** (mid-market sweet spot: 200-1,000 employees)
- **LinkedIn Profile** (additional validation)

**Score Ranges:**
- 🔥 **HOT (100+)**: Contact TODAY
- 🟠 **WARM (70-99)**: Contact this week
- 🔵 **POTENTIAL (40-69)**: Add to nurture campaign
- ⚪ **MONITOR (<40)**: Keep for later

### Contact Enrichment

For each company, Apollo.io provides:
- **Full Name** and **Job Title**
- **Verified Email Address**
- **Mobile/Direct Phone Number** (when available)
- **LinkedIn Profile**
- **Decision-Maker Flag** (C-level executives, managers)

### Excel Export

Export all leads to Excel with:
- Company details (name, industry, country, employees, revenue)
- Website and technologies used
- Contact information (name, title, email, phone, LinkedIn)
- Lead score and source
- Date added

---

## 🔧 Setup Instructions

### 1. Get Apollo.io API Key

1. Sign up for Apollo.io at https://www.apollo.io
2. Go to Settings → API
3. Generate a new API key with **Search** permissions
4. Copy the API key

### 2. Add API Key to Environment Variables

#### For Local Development:
Create/update `.env.local` file:
```bash
APOLLO_API_KEY=your_apollo_api_key_here
```

#### For Netlify Deployment:
1. Go to Netlify Dashboard
2. Site Settings → Environment Variables
3. Add variable:
   - Key: `APOLLO_API_KEY`
   - Value: Your Apollo.io API key
4. Redeploy the site

### 3. Supabase Database

Make sure your Supabase database has these tables:

**companies** table:
```sql
CREATE TABLE companies (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  source TEXT,
  country TEXT,
  industry TEXT,
  employee_count INTEGER,
  revenue NUMERIC,
  website TEXT,
  technologies TEXT,
  score INTEGER DEFAULT 50,
  status TEXT DEFAULT 'new',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  last_enriched TIMESTAMPTZ
);
```

**contacts** table:
```sql
CREATE TABLE contacts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  job_title TEXT,
  email TEXT,
  email_verified BOOLEAN DEFAULT FALSE,
  phone TEXT,
  linkedin_url TEXT,
  is_decision_maker BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

---

## 📖 How to Use

### 1. Select Filters

1. **Choose Industries**: Click on the industries you want to target (e.g., Manufacturing, Construction)
2. **Select Company Sizes**: Choose SME, Mid-Market, or Enterprise
3. **Pick Technologies** (optional): Select specific technologies if you want to target companies using them
4. **Choose Job Titles**: Select decision-maker titles (e.g., CFO, COO, Finance Manager)

### 2. Search for Leads

Click the **"Find ERP Leads"** button. The system will:
1. Query Apollo.io's database with your filters
2. Find up to 25 qualified contacts per search
3. Save companies and contacts to your database
4. Display results with lead scores

### 3. Review Results

- View all leads in the table sorted by score
- Click on any lead to see full company details and all contacts
- See verified emails and phone numbers
- Identify decision-makers marked with badges

### 4. Contact Leads

For each lead, you can:
- **Send Email**: Click to open email client with pre-filled subject
- **Call**: Click phone number to dial
- **View LinkedIn**: Open contact's LinkedIn profile

### 5. Export to Excel

Click **"Export to Excel"** to download all leads with full details for your CRM or outreach campaigns.

---

## 💡 Best Practices

### Effective Filtering

1. **Start Broad**: Select multiple industries to get more results
2. **Target Mid-Market**: Companies with 200-1,000 employees are the sweet spot for ERP sales
3. **Use Technologies Filter**: Target companies using QuickBooks, Tally, or Odoo for upgrade opportunities
4. **Multiple Job Titles**: Include CFO, Finance Manager, and Operations Manager to get more contacts

### For Qatar

Apollo.io has **limited coverage** for Qatar companies. If you get few results:
- Remove or broaden industry filters
- Try searching without technology filters
- Focus on larger companies (they're more likely to be in Apollo's database)

### For Saudi Arabia

Apollo.io has **better coverage** for Saudi Arabia:
- Use all filters confidently
- Technology filters work well here
- More contacts available per company

### Lead Prioritization

1. **HOT Leads (100+)**: Contact immediately - these have verified emails, phone numbers, and are decision-makers
2. **WARM Leads (70-99)**: Schedule for this week
3. **POTENTIAL Leads (40-69)**: Add to nurture campaign
4. **MONITOR (<40)**: Keep for future reference

---

## 🚀 Deployment

### Deploy to Netlify

The project is configured for dynamic Netlify deployment:

```bash
# Build command (in netlify.toml)
next build

# The site will run on Netlify Functions
```

**Important**: Make sure to add your `APOLLO_API_KEY` environment variable in Netlify settings before deployment!

---

## 📊 Expected Results

### For Saudi Arabia
- **Good coverage**: 10-25 contacts per search
- **High-quality data**: Verified emails, phone numbers
- **Decision-makers**: C-level executives and managers
- **Technologies**: Accurate detection of current systems

### For Qatar
- **Limited coverage**: 0-10 contacts per search
- **Better for large companies**: More data for established firms
- **Variable quality**: Some contacts may not have phone numbers

---

## 🛠️ Technical Stack

- **Framework**: Next.js 15.3.2
- **Database**: Supabase (PostgreSQL)
- **API**: Apollo.io Search API
- **UI**: React + shadcn/ui components
- **Styling**: Tailwind CSS
- **Export**: ExcelJS
- **Deployment**: Netlify

---

## 📝 API Routes

- `POST /api/search-leads` - Search for leads with filters
- `GET /api/companies` - Get all companies with contacts
- `GET /api/stats` - Get lead statistics
- `GET /api/export` - Export to Excel
- `POST /api/companies/delete-all` - Delete all companies (admin)

---

## ⚙️ Environment Variables

```bash
# Required
APOLLO_API_KEY=your_apollo_api_key_here
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

---

## 🤝 Support

For issues or questions:
1. Check Apollo.io API documentation: https://apolloio.github.io/apollo-api-docs/
2. Verify your API key has Search permissions
3. Check Supabase database connection
4. Review console logs for detailed error messages

---

## 📄 License

MIT License - feel free to use and modify for your needs!

---

**Built with Same.new** 🚀
