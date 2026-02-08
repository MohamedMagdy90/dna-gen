import { NextResponse } from 'next/server';
import { supabase } from '@/lib/database/supabase';
import { getSession } from '@/lib/auth/session';
import { createHash } from 'crypto';

interface SearchFilters {
  countries: string[];
  industries: string[];
  employeeRanges: string[];
  revenueMin: number;
  technologies: string[];
  jobTitles: string[];
  pageNumber?: number; // Optional: tracks which page to fetch (rotates automatically)
  companyName?: string; // Optional: search for specific company by name (FREE)
}

interface ApolloContact {
  id: string;
  first_name: string;
  last_name: string;
  name: string;
  title: string;
  email: string;
  email_status?: string;
  linkedin_url?: string;
  phone_numbers?: Array<{
    raw_number: string;
    sanitized_number: string;
    type: string;
    position: number;
    status: string;
  }>;
  organization?: {
    name: string;
    website_url?: string;
    blog_url?: string;
    angellist_url?: string;
    linkedin_url?: string;
    twitter_url?: string;
    facebook_url?: string;
    primary_phone?: {
      number: string;
      source: string;
    };
    languages?: string[];
    alexa_ranking?: number;
    phone?: string;
    linkedin_uid?: string;
    founded_year?: number;
    publicly_traded_symbol?: string;
    publicly_traded_exchange?: string;
    logo_url?: string;
    crunchbase_url?: string;
    primary_domain?: string;
    industry: string;
    keywords?: string[];
    estimated_num_employees: number;
    short_description?: string;
    annual_revenue?: number;
    total_funding?: number;
    latest_funding_round_date?: string;
    latest_funding_stage?: string;
    funding_events?: unknown[];
    technology_names?: string[];
    current_technologies?: Array<{
      uid: string;
      name: string;
      category: string;
    }>;
    account?: {
      id: string;
      name: string;
      website_url?: string;
      phone?: string;
    };
  };
  organization_name?: string;
  organization_id?: string;
  employment_history?: Array<{
    _id: string;
    created_at: string;
    current: boolean;
    degree?: string;
    description?: string;
    emails?: string[];
    end_date?: string;
    grade_level?: string;
    kind?: string;
    major?: string;
    organization_id?: string;
    organization_name?: string;
    raw_address?: string;
    start_date?: string;
    title?: string;
    updated_at: string;
    id: string;
    key: string;
  }>;
}

interface ApolloSearchResponse {
  people: ApolloContact[];  // api_search returns "people", not "contacts"
  total_entries?: number;
  pagination?: {
    page: number;
    per_page: number;
    total_entries: number;
    total_pages: number;
  };
  breadcrumbs?: unknown[];
  partial_results_only?: boolean;
  disable_eu_prospecting?: boolean;
  partial_results_limit?: number;
  pagination_loading?: boolean;
  num_fetch_result?: number;
}

const APOLLO_API_KEY = process.env.APOLLO_API_KEY;
const APOLLO_API_BASE = 'https://api.apollo.io/api/v1';

// Target number of NEW companies to collect before stopping
const TARGET_NEW_COMPANIES = 30; // Reduced from 50 to prevent timeouts

// Maximum pages to search in a single request (prevent timeout)
const MAX_PAGES_PER_REQUEST = 15; // Reduced from 20 to prevent timeouts

// Helper function to generate a hash from search filters
function generateSearchHash(filters: SearchFilters): string {
  const normalized = {
    countries: filters.countries.sort(),
    industries: filters.industries.sort(),
    employeeRanges: filters.employeeRanges.sort(),
    revenueMin: filters.revenueMin,
    technologies: filters.technologies.sort(),
    jobTitles: filters.jobTitles.sort(),
    companyName: filters.companyName?.trim() || '', // Include company name in hash
  };
  return createHash('md5').update(JSON.stringify(normalized)).digest('hex');
}

// Get user's last search progress for these filters
async function getUserSearchProgress(userId: string, searchHash: string) {
  const { data, error } = await supabase
    .from('user_search_progress')
    .select('*')
    .eq('user_id', userId)
    .eq('search_params_hash', searchHash)
    .single();

  if (error || !data) {
    return { lastPage: 0, totalFound: 0 }; // Start from beginning
  }

  return {
    lastPage: data.last_page_searched,
    totalFound: data.total_companies_found,
  };
}

// Save user's search progress
async function saveUserSearchProgress(
  userId: string,
  searchHash: string,
  lastPage: number,
  totalFound: number
) {
  const { error } = await supabase
    .from('user_search_progress')
    .upsert(
      {
        user_id: userId,
        search_params_hash: searchHash,
        last_page_searched: lastPage,
        total_companies_found: totalFound,
        last_searched_at: new Date().toISOString(),
      },
      {
        onConflict: 'user_id,search_params_hash', // Specify the unique constraint columns
      }
    );

  if (error) {
    console.error('❌ [PROGRESS] Error saving search progress:', error);
  } else {
    console.log(`✅ [PROGRESS] Saved: User ${userId}, Page ${lastPage}, Total found: ${totalFound}`);
  }
}

interface OrganizationSearchResult {
  id: string;
  name: string;
  website_url?: string;
  primary_domain?: string;
  industry?: string;
  estimated_num_employees?: number;
  annual_revenue?: number;
  city?: string;
  state?: string;
  country?: string;
  technologies?: string[];
  technology_names?: string[];
  linkedin_url?: string;
  facebook_url?: string;
  twitter_url?: string;
  phone?: string;
  founded_year?: number;
  publicly_traded_symbol?: string;
  logo_url?: string;
  short_description?: string;
}

// Map our employee ranges to Apollo's format
function getEmployeeCountRange(range: string): { min: number; max?: number } {
  switch (range) {
    case '1-20':
      return { min: 1, max: 20 };
    case '20-200':
      return { min: 20, max: 200 };
    case '200-1000':
      return { min: 200, max: 1000 };
    case '1000+':
      return { min: 1000 };
    default:
      return { min: 1 }; // Changed default to 1 for micro companies
  }
}

// Map country names to Apollo's location format
function getCountryLocations(countries: string[]): string[] {
  const locations: string[] = [];
  if (countries.includes('Qatar')) {
    locations.push('Qatar');
  }
  if (countries.includes('Saudi Arabia')) {
    locations.push('Saudi Arabia');
  }
  return locations;
}

// STEP 1: Search organizations by industry using Organization Search API
async function searchOrganizationsByIndustry(filters: SearchFilters): Promise<Map<string, OrganizationSearchResult>> {
  const orgMap = new Map<string, OrganizationSearchResult>();

  // Build Organization Search request body
  const requestBody: Record<string, unknown> = {
    page: 1,
    per_page: 100, // Max 100 per page for Organization Search
    organization_locations: filters.countries,
    organization_num_employees_ranges: filters.employeeRanges.map(range => {
      const r = getEmployeeCountRange(range);
      return `${r.min},${r.max || 999999}`;
    }),
  };

  // Add industry filter (this WORKS in Organization Search!)
  if (filters.industries.length > 0) {
    requestBody.q_organization_keyword_tags = filters.industries;
  }

  // Add revenue filter
  if (filters.revenueMin > 0) {
    requestBody.revenue_range = { min: filters.revenueMin };
  }

  console.log('📤 [ORG SEARCH] Request body:', JSON.stringify(requestBody, null, 2));

  const response = await fetch(`${APOLLO_API_BASE}/mixed_companies/search`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-cache',
      'x-api-key': APOLLO_API_KEY!,
    },
    body: JSON.stringify(requestBody),
  });

  console.log(`📥 [ORG SEARCH] Apollo response status: ${response.status}`);

  if (!response.ok) {
    const errorText = await response.text();
    console.error('❌ [ORG SEARCH] Apollo API error:', errorText.substring(0, 500));
    throw new Error(`Organization Search failed: ${response.status}`);
  }

  const data = await response.json();
  const organizations = data.organizations || data.accounts || [];

  console.log(`✅ [ORG SEARCH] Found ${organizations.length} organizations`);
  console.log(`📊 [ORG SEARCH] Total available: ${data.pagination?.total_entries || 0}`);

  // Organization Search API does NOT return industry field (even though we filter by it!)
  // Enrichment would cost 1 credit × 99 orgs = 99 credits (very expensive)
  // Instead, we'll use the search filter industry as the company industry
  console.log('💡 [ORG DATA] Apollo Org Search filters by industry but doesn\'t return industry field');
  console.log('💰 [COST SAVE] Skipping enrichment (would cost 99+ credits) - using search filter as industry');

  // Use Organization Search data directly without enrichment (saves 99+ credits!)
  // Use the search filter industries as the company industry since Apollo doesn't return it
  const searchIndustry = filters.industries.length > 0 ? filters.industries.join(', ') : 'General';

  for (const org of organizations) {
    orgMap.set(org.id, {
      id: org.id,
      name: org.name,
      website_url: org.website_url,
      primary_domain: org.primary_domain,
      industry: searchIndustry, // Use search filter industry
      estimated_num_employees: 0, // Apollo doesn't provide this without enrichment
      annual_revenue: org.annual_revenue || org.organization_revenue,
      city: org.city,
      state: org.state,
      country: org.country,
      technologies: org.technologies,
      technology_names: org.technology_names,
      linkedin_url: org.linkedin_url,
      facebook_url: org.facebook_url,
      twitter_url: org.twitter_url,
      phone: org.phone,
      founded_year: org.founded_year,
      publicly_traded_symbol: org.publicly_traded_symbol,
      logo_url: org.logo_url,
      short_description: org.short_description,
    });
  }

  console.log(`📊 [ORG DATA] All ${organizations.length} orgs labeled as: ${searchIndustry}`);

  console.log(`💎 [ORG MAP] Stored ${orgMap.size} organizations WITHOUT enrichment (saving API credits!)`);

  return orgMap;
}

// DIRECT SEARCH: Search people directly without organization filter (FREE - no industry filter)
async function searchPeopleDirectly(filters: SearchFilters, currentPage: number = 1): Promise<ApolloContact[]> {
  console.log('📤 [DIRECT SEARCH] Searching people directly with all filters...');

  // Use provided page number or default to 1
  console.log(`📊 [DIRECT SEARCH] Fetching page ${currentPage}`);

  // Build URL with query parameters
  const params = new URLSearchParams();
  params.append('page', currentPage.toString());
  params.append('per_page', '50');

  // Add person filters
  filters.jobTitles.forEach(title => {
    params.append('person_titles[]', title);
  });

  filters.countries.forEach(country => {
    params.append('person_locations[]', country);
  });

  // Add company size filters
  filters.employeeRanges.forEach(range => {
    const r = getEmployeeCountRange(range);
    params.append('organization_num_employees_ranges[]', `${r.min},${r.max || 999999}`);
  });

  // Add revenue filter
  if (filters.revenueMin > 0) {
    params.append('revenue_range[min]', filters.revenueMin.toString());
  }

  // Add company name filter (FREE - no credits)
  // Using q_organization_name for exact company name matching (more accurate than q_keywords)
  if (filters.companyName && filters.companyName.trim()) {
    params.append('q_organization_name', filters.companyName.trim());
    console.log(`🏢 [COMPANY FILTER] Searching companies matching: "${filters.companyName.trim()}"`);
    console.log(`📋 [JOB TITLES] Searching for ${filters.jobTitles.length} job titles`);
  }

  const url = `${APOLLO_API_BASE}/mixed_people/api_search?${params.toString()}`;
  console.log('📤 [DIRECT SEARCH] Full URL:', url);

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Cache-Control': 'no-cache',
      'x-api-key': APOLLO_API_KEY!,
    },
  });

  console.log(`📥 [DIRECT SEARCH] Apollo response status: ${response.status}`);

  if (!response.ok) {
    const errorText = await response.text();
    console.error('❌ [DIRECT SEARCH] Apollo API error:', errorText.substring(0, 500));
    throw new Error(`Direct People Search failed: ${response.status}`);
  }

  const data: ApolloSearchResponse = await response.json();
  const contacts = data.people || [];

  console.log(`✅ [DIRECT SEARCH] Found ${contacts.length} contacts (no industry filter)`);

  return contacts;
}

// NEW: Bulk fetch with pagination - safely fetches multiple pages
async function searchPeopleDirectlyWithPagination(filters: SearchFilters, pageNumber: number): Promise<ApolloSearchResponse> {
  console.log(`📤 [BULK SEARCH] Fetching page ${pageNumber}...`);

  // Build URL with query parameters (same as searchPeopleDirectly but with dynamic page)
  const params = new URLSearchParams();
  params.append('page', pageNumber.toString());
  params.append('per_page', '50');

  // Add person filters
  filters.jobTitles.forEach(title => {
    params.append('person_titles[]', title);
  });

  filters.countries.forEach(country => {
    params.append('person_locations[]', country);
  });

  // Add company size filters
  filters.employeeRanges.forEach(range => {
    const r = getEmployeeCountRange(range);
    params.append('organization_num_employees_ranges[]', `${r.min},${r.max || 999999}`);
  });

  // Add revenue filter
  if (filters.revenueMin > 0) {
    params.append('revenue_range[min]', filters.revenueMin.toString());
  }

  // Add company name filter (FREE - no credits)
  // Using q_organization_name for exact company name matching (more accurate than q_keywords)
  if (filters.companyName && filters.companyName.trim()) {
    params.append('q_organization_name', filters.companyName.trim());
    console.log(`🏢 [COMPANY FILTER] Searching companies matching: "${filters.companyName.trim()}"`);
    console.log(`📋 [JOB TITLES] Searching for ${filters.jobTitles.length} job titles`);
  }

  const url = `${APOLLO_API_BASE}/mixed_people/api_search?${params.toString()}`;
  console.log('📤 [BULK SEARCH] Full URL:', url);

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Cache-Control': 'no-cache',
      'x-api-key': APOLLO_API_KEY!,
    },
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error(`❌ [BULK SEARCH] Page ${pageNumber} failed:`, errorText.substring(0, 500));
    throw new Error(`Bulk People Search page ${pageNumber} failed: ${response.status}`);
  }

  const data: ApolloSearchResponse = await response.json();
  console.log(`✅ [BULK SEARCH] Page ${pageNumber}: Found ${data.people?.length || 0} contacts`);

  // Debug: Log contact titles to verify matching
  if (data.people && data.people.length > 0) {
    const titles = data.people.map(p => `"${p.title}" at ${p.organization?.name || 'Unknown'}`);
    console.log(`📋 [BULK SEARCH] Contact titles found:`, titles);
  }

  return data;
}

// NEW: Smart pagination - keeps searching until we get TARGET_NEW_COMPANIES or new contacts
async function searchUntilTarget(
  filters: SearchFilters,
  startPage: number,
  existingCompanyNames: Set<string>
): Promise<{ contacts: ApolloContact[]; lastPage: number; newCompaniesFound: number; newContactsToExisting: number }> {
  const PER_PAGE = 50;
  const DELAY_MS = 300; // Reduced delay for faster searching
  const MAX_EXECUTION_TIME_MS = 18000; // 18 seconds max (safe buffer before Netlify's 26s timeout)

  console.log(`\n🎯 [SMART SEARCH] Target: ${TARGET_NEW_COMPANIES} new companies OR new contacts`);
  console.log(`📄 [SMART SEARCH] Starting from page ${startPage}`);
  console.log(`📚 [SMART SEARCH] Already have ${existingCompanyNames.size} companies in database`);
  console.log(`⏱️  [SMART SEARCH] Timeout limit: ${MAX_EXECUTION_TIME_MS / 1000}s`);

  const startTime = Date.now();
  const allNewContacts: ApolloContact[] = [];
  const contactsSeenInSearch = new Set<string>(); // Track contacts seen in THIS search (by apollo_id)
  let currentPage = startPage;
  let newCompaniesCount = 0;
  let newContactsToExistingCount = 0;
  let consecutiveEmptyPages = 0;

  while (newCompaniesCount < TARGET_NEW_COMPANIES && currentPage <= (startPage + MAX_PAGES_PER_REQUEST)) {
    // Check if we're approaching timeout
    const elapsedTime = Date.now() - startTime;
    if (elapsedTime > MAX_EXECUTION_TIME_MS) {
      console.log(`⏰ [SMART SEARCH] Timeout approaching (${elapsedTime}ms) - stopping early`);
      console.log(`📊 [SMART SEARCH] Collected ${newCompaniesCount} new companies + ${newContactsToExistingCount} contacts before timeout`);
      break;
    }
    try {
      // Add delay to avoid rate limits (except first page)
      if (currentPage > startPage) {
        await new Promise(resolve => setTimeout(resolve, DELAY_MS));
      }

      console.log(`\n📥 [SMART SEARCH] Fetching page ${currentPage}...`);

      const pageData = await searchPeopleDirectlyWithPagination(filters, currentPage);
      const pageContacts = pageData.people || [];

      console.log(`📊 [SMART SEARCH] Page ${currentPage}: Got ${pageContacts.length} contacts from Apollo`);

      if (pageContacts.length === 0) {
        consecutiveEmptyPages++;
        console.log(`⚠️  [SMART SEARCH] Page ${currentPage} is empty (${consecutiveEmptyPages} consecutive empty pages)`);

        if (consecutiveEmptyPages >= 2) {
          console.log(`🛑 [SMART SEARCH] Stopping - reached end of results`);
          break;
        }
        currentPage++;
        continue;
      }

      consecutiveEmptyPages = 0; // Reset on non-empty page

      // Smart duplicate detection: check both company AND contact level
      const newContactsOnPage: ApolloContact[] = [];
      let newCompaniesOnPage = 0;
      let newContactsToExistingOnPage = 0;
      const companiesOnThisPage = new Set<string>();

      for (const contact of pageContacts) {
        const companyName = contact.organization?.name || contact.organization_name || 'Unknown Company';
        const contactId = contact.id || `${companyName}-${contact.email || contact.name}`;

        // Skip if we already processed this CONTACT in THIS search session
        if (contactsSeenInSearch.has(contactId)) {
          console.log(`⏭️  [DUPLICATE] Already processed contact ${contact.name} (${contactId}) in this search`);
          continue;
        }

        // Mark contact as seen
        contactsSeenInSearch.add(contactId);

        // Check if this is a new company (for counting purposes)
        const isNewCompany = !existingCompanyNames.has(companyName) && !companiesOnThisPage.has(companyName);

        if (isNewCompany) {
          // New company - add contact
          newContactsOnPage.push(contact);
          newCompaniesOnPage++;
          companiesOnThisPage.add(companyName);
          console.log(`🆕 [NEW COMPANY] ${contact.name} at ${companyName}`);
        } else {
          // Existing company OR additional contact from new company - we'll add it and check for duplicate contact later in the save logic
          // This allows us to enrich existing companies with new contacts
          newContactsOnPage.push(contact);

          if (!existingCompanyNames.has(companyName) && companiesOnThisPage.has(companyName)) {
            // Additional contact from a NEW company found on this same page
            console.log(`➕ [SAME COMPANY] ${contact.name} at ${companyName} (additional contact from new company)`);
          } else {
            // Contact for existing company
            newContactsToExistingOnPage++;
            console.log(`📈 [ENRICH] ${contact.name} for existing company: ${companyName}`);
          }
        }
      }

      const skippedOnPage = pageContacts.length - newContactsOnPage.length;
      console.log(`✅ [SMART SEARCH] Page ${currentPage}: ${newCompaniesOnPage} new companies, ${newContactsToExistingOnPage} contacts for existing companies, ${skippedOnPage} duplicates`);

      if (newContactsOnPage.length > 0) {
        allNewContacts.push(...newContactsOnPage);
        newCompaniesCount += newCompaniesOnPage;
        newContactsToExistingCount += newContactsToExistingOnPage;
        console.log(`📊 [SMART SEARCH] Progress: ${newCompaniesCount} new companies + ${newContactsToExistingCount} new contacts`);
      }

      // Check if we've reached our target
      if (newCompaniesCount >= TARGET_NEW_COMPANIES) {
        console.log(`🎉 [SMART SEARCH] Target reached! Found ${newCompaniesCount} new companies + ${newContactsToExistingCount} new contacts`);
        break;
      }

      currentPage++;

    } catch (error) {
      console.error(`❌ [SMART SEARCH] Error fetching page ${currentPage}:`, error);
      break;
    }
  }

  console.log(`\n✅ [SMART SEARCH] Complete!`);
  console.log(`   📄 Pages searched: ${startPage} to ${currentPage}`);
  console.log(`   🆕 New companies found: ${newCompaniesCount}`);
  console.log(`   📈 New contacts for existing companies: ${newContactsToExistingCount}`);
  console.log(`   💾 Last page: ${currentPage}`);

  return {
    contacts: allNewContacts,
    lastPage: currentPage,
    newCompaniesFound: newCompaniesCount,
    newContactsToExisting: newContactsToExistingCount,
  };
}

// STEP 2: Search people at specific organizations using People Search API
async function searchPeopleAtOrganizations(
  organizationMap: Map<string, OrganizationSearchResult>,
  filters: SearchFilters
): Promise<ApolloContact[]> {
  const allContacts: ApolloContact[] = [];
  const organizationIds = Array.from(organizationMap.keys());

  // Apollo allows max 100 organization IDs per request, so batch them
  const batchSize = 100;
  for (let i = 0; i < organizationIds.length; i += batchSize) {
    const batchIds = organizationIds.slice(i, i + batchSize);

    console.log(`📤 [PEOPLE SEARCH] Batch ${Math.floor(i / batchSize) + 1}: Searching ${batchIds.length} organizations`);

    // Build URL with query parameters
    const params = new URLSearchParams();
    params.append('page', '1');
    params.append('per_page', '50');

    // Add organization IDs (this is the key!)
    batchIds.forEach(id => {
      params.append('organization_ids[]', id);
    });

    // Add person filters
    filters.jobTitles.forEach(title => {
      params.append('person_titles[]', title);
    });

    filters.countries.forEach(country => {
      params.append('person_locations[]', country);
    });

    const url = `${APOLLO_API_BASE}/mixed_people/api_search?${params.toString()}`;
    console.log('📤 [PEOPLE SEARCH] Request URL (truncated):', url.substring(0, 200) + '...');

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Cache-Control': 'no-cache',
        'x-api-key': APOLLO_API_KEY!,
      },
    });

    console.log(`📥 [PEOPLE SEARCH] Apollo response status: ${response.status}`);

    if (!response.ok) {
      const errorText = await response.text();
      console.error('❌ [PEOPLE SEARCH] Apollo API error:', errorText.substring(0, 500));
      continue; // Skip this batch but continue with others
    }

    const data: ApolloSearchResponse = await response.json();
    const contacts = data.people || [];

    console.log(`✅ [PEOPLE SEARCH] Found ${contacts.length} contacts in this batch`);

    // Enrich contacts with organization data from Step 1
    for (const contact of contacts) {
      // Try to match organization by ID first, then by name
      const orgId = contact.organization_id;
      const orgName = contact.organization?.name || contact.organization_name;

      let orgData: OrganizationSearchResult | null = null;

      // First try matching by ID
      if (orgId) {
        orgData = organizationMap.get(orgId) || null;
      }

      // If no match by ID, try matching by name
      if (!orgData && orgName) {
        for (const [id, org] of organizationMap.entries()) {
          if (org.name.toLowerCase() === orgName.toLowerCase()) {
            orgData = org;
            console.log(`🔗 [MERGE] Matched "${orgName}" by name (ID mismatch: contact=${orgId}, org=${id})`);
            break;
          }
        }
      }

      if (orgData) {
        // Merge organization data into contact
        contact.organization = {
          ...contact.organization,
          name: orgData.name,
          industry: orgData.industry || 'General',
          estimated_num_employees: orgData.estimated_num_employees || 0,
          annual_revenue: orgData.annual_revenue,
          website_url: orgData.website_url,
          primary_domain: orgData.primary_domain,
          technology_names: orgData.technology_names,
          linkedin_url: orgData.linkedin_url,
          phone: orgData.phone,
          logo_url: orgData.logo_url,
        };
      } else {
        console.log(`⚠️  [MERGE] No match found for "${orgName}" (ID: ${orgId})`);
      }

      allContacts.push(contact);
    }
  }

  return allContacts;
}

export async function POST(request: Request) {
  try {
    // Get current user session to track who created the lead
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    console.log('\n🔍 [LEAD SEARCH] Starting Apollo.io advanced search...');
    console.log(`👤 [LEAD SEARCH] User: ${session.fullName} (${session.userId})`);

    // Parse request body safely
    let filters: SearchFilters;
    let resetProgress = false;
    try {
      const body = await request.json();
      filters = body.filters || body;
      resetProgress = body.resetProgress === true;
      console.log('📋 [LEAD SEARCH] Filters received:', JSON.stringify(filters, null, 2));
      if (resetProgress) {
        console.log('🔄 [LEAD SEARCH] Reset progress flag detected');
      }
    } catch (error) {
      console.error('❌ [LEAD SEARCH] Invalid request body:', error);
      return NextResponse.json(
        {
          error: 'Invalid request',
          message: 'Request body must be valid JSON'
        },
        { status: 400 }
      );
    }

    if (!APOLLO_API_KEY || APOLLO_API_KEY === 'your_apollo_api_key_here') {
      console.log('⚠️  [LEAD SEARCH] Apollo API key not configured');
      return NextResponse.json(
        {
          error: 'Apollo.io API key not configured',
          message: 'Please add your Apollo.io API key to environment variables. Get one at https://www.apollo.io'
        },
        { status: 400 }
      );
    }

    // Validate required filters
    if (
      !filters ||
      !Array.isArray(filters.countries) ||
      !Array.isArray(filters.industries) ||
      !Array.isArray(filters.employeeRanges) ||
      typeof filters.revenueMin !== 'number' ||
      !Array.isArray(filters.technologies) ||
      !Array.isArray(filters.jobTitles)
    ) {
      return NextResponse.json(
        {
          error: 'Invalid filters',
          message: 'Missing or invalid search filters. Please provide all required fields.'
        },
        { status: 400 }
      );
    }

    // Generate search hash to track progress
    const searchHash = generateSearchHash(filters);
    console.log(`🔑 [PROGRESS] Search hash: ${searchHash}`);

    // Get user's search progress
    let startPage = 1;
    let previousTotalFound = 0;

    if (!resetProgress) {
      const progress = await getUserSearchProgress(session.userId, searchHash);
      startPage = progress.lastPage + 1;
      previousTotalFound = progress.totalFound;

      // AUTO-RESET: If searching for a specific company name, always start from page 1
      // (Company name searches are usually small and should be complete, not paginated)
      if (filters.companyName && filters.companyName.trim()) {
        console.log(`🏢 [AUTO-RESET] Company name search detected - forcing start from page 1`);
        startPage = 1;
        previousTotalFound = 0;
        // Delete old progress for this company search
        await supabase
          .from('user_search_progress')
          .delete()
          .eq('user_id', session.userId)
          .eq('search_params_hash', searchHash);
      } else if (startPage > 1) {
        console.log(`📚 [PROGRESS] Resuming from page ${startPage} (previously found ${previousTotalFound} companies)`);
      } else {
        console.log(`🆕 [PROGRESS] Starting new search from page 1`);
      }
    } else {
      console.log(`🔄 [PROGRESS] Resetting search progress - starting from page 1`);
      // Delete old progress
      await supabase
        .from('user_search_progress')
        .delete()
        .eq('user_id', session.userId)
        .eq('search_params_hash', searchHash);
    }

    // Get all existing company names to filter duplicates
    console.log('\n📚 [DATABASE] Loading existing companies...');
    const { data: existingCompanies } = await supabase
      .from('companies')
      .select('name');

    const existingCompanyNames = new Set(
      (existingCompanies || []).map(c => c.name)
    );
    console.log(`📊 [DATABASE] Found ${existingCompanyNames.size} existing companies`);

    // Use smart search to keep searching until we get TARGET_NEW_COMPANIES
    console.log(`\n🎯 [SMART SEARCH] Searching for ${TARGET_NEW_COMPANIES} new companies...`);
    const { contacts, lastPage, newCompaniesFound, newContactsToExisting } = await searchUntilTarget(
      filters,
      startPage,
      existingCompanyNames
    );

    if (contacts.length === 0) {
      console.log('⚠️  [SEARCH] No new contacts found');
      return NextResponse.json({
        message: `No new companies or contacts found on pages ${startPage}-${lastPage}. All results were duplicates. Try "Search from Beginning" button or adjust your filters.`,
        total: 0,
        saved: 0,
        contacts: [],
        lastPage: lastPage,
        startPage: startPage,
        searchComplete: true,
      });
    }

    console.log(`✅ [SEARCH] Found ${contacts.length} contacts: ${newCompaniesFound} new companies + ${newContactsToExisting} contacts for existing companies`);

    // Log sample of industries we got
    const uniqueIndustries = [...new Set(contacts.map(c => c.organization?.industry || 'Unknown'))];
    console.log(`📊 [INDUSTRY CHECK] Industries in results: ${uniqueIndustries.join(', ')}`);

    // Count contacts with full data
    const withIndustryCount = contacts.filter(c => c.organization?.industry && c.organization.industry !== 'Unknown').length;
    console.log(`✅ [DATA QUALITY] ${withIndustryCount} / ${contacts.length} contacts have industry data`);

    // STEP 3: Save contacts to database
    console.log('\n💾 [STEP 3] Saving contacts to database...');

    // Save contacts to database
    let savedCount = 0;
    let newCompaniesCreated = 0;
    let contactsAddedToExisting = 0;
    const savedCompanies: Array<{ id: string; name: string; industry: string; contactName: string; contactTitle: string; contactEmail: string; }> = [];

    for (const contact of contacts) {
      try {
        const companyName = contact.organization?.name || contact.organization_name || 'Unknown Company';

        // Apollo Organization Search doesn't return industry field, so use search filter as fallback
        const industry = contact.organization?.industry ||
                        (filters.industries && filters.industries.length > 0
                          ? filters.industries.join(', ')
                          : 'General');

        // Use the MIDPOINT of employee ranges as approximate employee count
        // This is FREE and based on our search filters (no enrichment needed!)
        let employeeCount = contact.organization?.estimated_num_employees || 0;

        if (employeeCount === 0 && filters.employeeRanges.length > 0) {
          // Use the SMALLEST range as the estimate (most conservative)
          const smallestRange = filters.employeeRanges[0];
          const rangeData = getEmployeeCountRange(smallestRange);
          // Use midpoint of range as estimate
          employeeCount = rangeData.max
            ? Math.floor((rangeData.min + rangeData.max) / 2)
            : rangeData.min + 100; // For 1000+, estimate 1100
        }

        // Check if company already exists
        const { data: existingCompany } = await supabase
          .from('companies')
          .select('id')
          .eq('name', companyName)
          .single();

        let companyId: string;
        let isExistingCompany = false;

        if (existingCompany) {
          // Adding another contact to existing company
          companyId = existingCompany.id;
          isExistingCompany = true;
          console.log(`📈 [ENRICH] Enriching existing company: ${companyName} (${companyId})`);
        } else {
          // Insert new company
          const { data: newCompany, error: companyError } = await supabase
            .from('companies')
            .insert({
              name: companyName,
              source: 'Apollo.io Search',
              industry,
              employee_count: employeeCount,
              revenue: contact.organization?.annual_revenue,
              website: contact.organization?.website_url || contact.organization?.primary_domain,
              technologies: contact.organization?.technology_names?.join(', ') ||
                           contact.organization?.current_technologies?.map(t => t.name).join(', '),
              country: filters.countries[0], // Use first selected country
              lead_score: calculateLeadScore(contact),
              // Track who created this lead
              created_by_user_id: session?.userId || null,
              created_by_user_name: session?.fullName || 'Anonymous',
            })
            .select()
            .single();

          if (companyError) {
            console.error(`❌ [LEAD SEARCH] Error saving company ${companyName}:`, companyError);
            continue;
          }

          companyId = newCompany.id;
          newCompaniesCreated++;
          console.log(`✅ [NEW] Created company: ${companyName} (${companyId})`);
        }

        // Save contact
        const mobilePhone = contact.phone_numbers?.find(p =>
          p.type === 'mobile' || p.type === 'direct'
        )?.sanitized_number || contact.phone_numbers?.[0]?.sanitized_number;

        // Build full name properly
        let fullName = contact.name || '';
        if (!fullName && contact.first_name) {
          fullName = contact.first_name;
          if (contact.last_name && contact.last_name !== 'undefined') {
            fullName += ` ${contact.last_name}`;
          }
        }

        const contactData = {
          company_id: companyId,
          full_name: fullName || 'Unknown Contact',
          job_title: contact.title || '',
          email: contact.email || '',
          email_verified: contact.email_status === 'verified',
          phone: mobilePhone,
          linkedin_url: contact.linkedin_url,
          is_decision_maker: isDecisionMaker(contact.title),
          apollo_id: contact.id || null, // Store Apollo person ID for enrichment
        };

        // Check if this contact already exists (by apollo_id + company_id)
        if (contact.id) {
          const { data: existingContact } = await supabase
            .from('contacts')
            .select('id')
            .eq('apollo_id', contact.id)
            .eq('company_id', companyId)
            .single();

          if (existingContact) {
            console.log(`⏭️  [SKIP] Contact already exists: ${fullName} at ${companyName}`);
            continue; // Skip duplicate contact
          }
        }

        // Insert new contact
        const { error: contactError } = await supabase
          .from('contacts')
          .insert(contactData);

        if (contactError) {
          console.error(`❌ [LEAD SEARCH] Error saving contact:`, contactError);
        } else {
          savedCount++;
          if (isExistingCompany) {
            contactsAddedToExisting++;
            console.log(`✅ [ENRICH] Added contact to existing company: ${fullName} → ${companyName}`);
          } else {
            console.log(`✅ [NEW] Added contact to new company: ${fullName} → ${companyName}`);
          }
          savedCompanies.push({
            id: companyId,
            name: companyName,
            industry,
            contactName: contact.name,
            contactTitle: contact.title,
            contactEmail: contact.email,
          });
        }
      } catch (err) {
        console.error('❌ [LEAD SEARCH] Error processing contact:', err);
      }
    }

    const uniqueCompanies = new Set(savedCompanies.map(c => c.id)).size;

    // Save search progress
    const totalFound = previousTotalFound + newCompaniesFound;
    await saveUserSearchProgress(session.userId, searchHash, lastPage, totalFound);

    console.log(`\n✅ [LEAD SEARCH] SEARCH SUMMARY:`);
    console.log(`   - Pages searched: ${startPage} to ${lastPage}`);
    console.log(`   - Apollo returned: ${contacts.length} contacts`);
    console.log(`   - New companies created: ${newCompaniesCreated}`);
    console.log(`   - Contacts added to existing companies: ${contactsAddedToExisting}`);
    console.log(`   - Total contacts saved: ${savedCount}`);
    console.log(`   - Unique companies affected: ${uniqueCompanies}`);
    console.log(`   - Total found ever: ${totalFound} companies`);

    const searchComplete = newCompaniesFound < TARGET_NEW_COMPANIES;
    let tipMessage = '';

    if (searchComplete) {
      tipMessage = ` 🎉 Search exhausted! Found all available companies. Use "Search from Beginning" to restart.`;
    } else if (newCompaniesFound < TARGET_NEW_COMPANIES) {
      tipMessage = ` ⏱️ Found ${newCompaniesFound} companies (stopped to prevent timeout). Click search again to continue!`;
    } else {
      tipMessage = ` 💡 TIP: Click search again to find ${TARGET_NEW_COMPANIES} more companies (continuing from page ${lastPage + 1})!`;
    }

    // Build enrichment message
    let enrichmentMsg = '';
    if (contactsAddedToExisting > 0) {
      enrichmentMsg = ` Enriched ${contactsAddedToExisting} existing ${contactsAddedToExisting === 1 ? 'company' : 'companies'} with new contacts.`;
    }

    return NextResponse.json({
      message: `Successfully saved ${savedCount} contacts: ${newCompaniesCreated} new ${newCompaniesCreated === 1 ? 'company' : 'companies'} + ${contactsAddedToExisting} contacts to existing companies.${enrichmentMsg}${tipMessage}`,
      total: contacts.length,
      saved: savedCount,
      newCompaniesFound: newCompaniesCreated,
      contactsEnriched: contactsAddedToExisting,
      companies: savedCompanies,
      searchProgress: {
        startPage: startPage,
        lastPage: lastPage,
        totalEverFound: totalFound,
        searchComplete: searchComplete,
      },
      filterStats: {
        apolloResults: contacts.length,
        savedToDatabase: savedCount,
        uniqueCompanies,
        newCompanies: newCompaniesCreated,
        enrichedCompanies: contactsAddedToExisting,
      },
    });

  } catch (error) {
    console.error('❌ [LEAD SEARCH] Fatal error:', error);
    return NextResponse.json(
      {
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined
      },
      { status: 500 }
    );
  }
}

function calculateLeadScore(contact: ApolloContact): number {
  let score = 50; // Base score

  // Job title importance
  const title = contact.title?.toLowerCase() || '';
  if (title.includes('cfo') || title.includes('chief financial')) score += 30;
  else if (title.includes('coo') || title.includes('chief operating')) score += 25;
  else if (title.includes('ceo') || title.includes('chief executive')) score += 20;
  else if (title.includes('finance manager') || title.includes('operations manager')) score += 15;
  else if (title.includes('manager')) score += 10;

  // Email verification
  if (contact.email_status === 'verified') score += 10;

  // Has phone number
  if (contact.phone_numbers && contact.phone_numbers.length > 0) score += 10;

  // Company size (mid-market sweet spot)
  const employees = contact.organization?.estimated_num_employees || 0;
  if (employees >= 200 && employees <= 1000) score += 15;
  else if (employees >= 20 && employees <= 200) score += 10;

  // LinkedIn profile
  if (contact.linkedin_url) score += 5;

  return Math.min(score, 100);
}

function isDecisionMaker(title?: string): boolean {
  if (!title) return false;
  const lower = title.toLowerCase();
  return (
    lower.includes('ceo') ||
    lower.includes('cfo') ||
    lower.includes('coo') ||
    lower.includes('chief') ||
    lower.includes('managing director') ||
    lower.includes('president') ||
    lower.includes('owner')
  );
}
