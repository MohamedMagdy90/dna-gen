import { supabase } from './supabase';
import type { Company, CompanyWithContacts } from '@/types';

export async function getCompanies() {
  // Fetch ALL companies using pagination to bypass PostgREST default limits
  let allCompanies: CompanyWithContacts[] = [];
  let page = 0;
  const pageSize = 1000;
  let hasMore = true;

  while (hasMore) {
    const from = page * pageSize;
    const to = from + pageSize - 1;

    console.log(`🔍 Fetching companies page ${page + 1}, range ${from}-${to}...`);

    const { data, error, count } = await supabase
      .from('companies')
      .select(`
        *,
        contacts (
          id,
          full_name,
          job_title,
          email,
          email_verified,
          phone,
          linkedin_url,
          is_decision_maker
        )
      `, { count: 'exact' })
      .range(from, to)
      .order('created_at', { ascending: false }); // Add consistent ordering

    if (error) {
      console.error('❌ Error fetching companies page:', error);
      break;
    }

    console.log(`✅ Page ${page + 1}: Got ${data?.length || 0} companies, total in DB: ${count}`);

    if (data && data.length > 0) {
      allCompanies = [...allCompanies, ...data];
      hasMore = data.length === pageSize && allCompanies.length < (count || 0);
      page++;
    } else {
      hasMore = false;
    }

    // Safety limit: stop after 100 pages (100,000 companies)
    if (page >= 100) {
      console.warn('⚠️ Reached 100 page limit, stopping pagination');
      break;
    }
  }

  console.log('🔍 DEBUG getCompanies() FINAL:', {
    totalFetched: allCompanies.length,
  });

  // Sort by lead_score on client side if available
  const sorted = allCompanies.sort((a: CompanyWithContacts, b: CompanyWithContacts) => {
    const scoreA = a.lead_score || 0;
    const scoreB = b.lead_score || 0;
    return scoreB - scoreA;
  });

  console.log('✅ getCompanies() returning:', sorted.length, 'companies');

  return sorted as CompanyWithContacts[];
}

export async function getCompanyById(id: string) {
  const { data, error } = await supabase
    .from('companies')
    .select(`
      *,
      contacts (*)
    `)
    .eq('id', id)
    .single();

  if (error) {
    console.error('Error fetching company:', error);
    throw new Error(`Failed to fetch company: ${error.message}`);
  }

  return data as CompanyWithContacts;
}

export async function createCompany(company: Partial<Company>) {
  const { data, error} = await supabase
    .from('companies')
    .insert([company])
    .select()
    .single();

  if (error) {
    console.error('Error creating company:', error);
    throw new Error(`Failed to create company: ${error.message}`);
  }

  return data as Company;
}

export async function updateCompany(id: string, updates: Partial<Company>) {
  const { data, error } = await supabase
    .from('companies')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating company:', error);
    throw new Error(`Failed to update company: ${error.message}`);
  }

  return data as Company;
}

export async function getCompanyStats() {
  // Fetch ALL companies for stats using pagination
  let allCompanies: Array<{ lead_score: number | null; contacted: boolean | null }> = [];
  let page = 0;
  const pageSize = 1000;
  let hasMore = true;

  while (hasMore) {
    const from = page * pageSize;
    const to = from + pageSize - 1;

    const { data, error } = await supabase
      .from('companies')
      .select('lead_score, contacted')
      .range(from, to);

    if (error) {
      console.error('Error fetching stats page:', error);
      break;
    }

    if (data && data.length > 0) {
      allCompanies = [...allCompanies, ...data];
      hasMore = data.length === pageSize;
      page++;
    } else {
      hasMore = false;
    }

    if (page >= 100) break;
  }

  const total = allCompanies.length;
  const hot = allCompanies.filter(c => (c.lead_score || 0) >= 100).length;
  const warm = allCompanies.filter(c => (c.lead_score || 0) >= 70 && (c.lead_score || 0) < 100).length;
  const potential = allCompanies.filter(c => (c.lead_score || 0) >= 40 && (c.lead_score || 0) < 70).length;
  const contacted = allCompanies.filter(c => c.contacted === true).length;

  console.log('📊 Stats calculated from', total, 'companies');

  return {
    total,
    hot,
    warm,
    potential,
    contacted,
  };
}

export async function deleteAllCompanies() {
  console.log('🗑️  Deleting all companies from database...');

  const { error: contactsError } = await supabase
    .from('contacts')
    .delete()
    .neq('id', '00000000-0000-0000-0000-000000000000');

  if (contactsError) {
    console.error('Error deleting contacts:', contactsError);
    throw new Error(`Failed to delete contacts: ${contactsError.message}`);
  }

  const { error: companiesError } = await supabase
    .from('companies')
    .delete()
    .neq('id', '00000000-0000-0000-0000-000000000000');

  if (companiesError) {
    console.error('Error deleting companies:', companiesError);
    throw new Error(`Failed to delete companies: ${companiesError.message}`);
  }

  console.log('✅ All companies and contacts deleted successfully');

  return { success: true };
}

// ============================================
// USER-SPECIFIC FUNCTIONS
// ============================================

export async function getCompaniesByUser(userId: string) {
  // Fetch ALL user companies using pagination
  let allCompanies: CompanyWithContacts[] = [];
  let page = 0;
  const pageSize = 1000;
  let hasMore = true;

  while (hasMore) {
    const from = page * pageSize;
    const to = from + pageSize - 1;

    console.log(`🔍 Fetching user companies page ${page + 1}, range ${from}-${to}...`);

    const { data, error, count } = await supabase
      .from('companies')
      .select(`
        *,
        contacts (
          id,
          full_name,
          job_title,
          email,
          email_verified,
          phone,
          linkedin_url,
          is_decision_maker
        )
      `, { count: 'exact' })
      .or(`created_by_user_id.eq.${userId},assigned_to_user_id.eq.${userId}`)
      .range(from, to)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('❌ Error fetching user companies page:', error);
      break;
    }

    console.log(`✅ Page ${page + 1}: Got ${data?.length || 0} companies, total matching: ${count}`);

    if (data && data.length > 0) {
      allCompanies = [...allCompanies, ...data];
      hasMore = data.length === pageSize && allCompanies.length < (count || 0);
      page++;
    } else {
      hasMore = false;
    }

    if (page >= 100) {
      console.warn('⚠️ Reached 100 page limit');
      break;
    }
  }

  const sorted = allCompanies.sort((a: CompanyWithContacts, b: CompanyWithContacts) => {
    const scoreA = a.lead_score || 0;
    const scoreB = b.lead_score || 0;
    return scoreB - scoreA;
  });

  console.log('✅ getCompaniesByUser() returning:', sorted.length, 'companies for user', userId);

  return sorted as CompanyWithContacts[];
}

export async function getCompaniesForUserWithUnassigned(userId: string) {
  // Get companies where:
  // 1. User created them OR is assigned to them
  // 2. OR the company is unassigned (no assigned_to_user_id)
  let allCompanies: CompanyWithContacts[] = [];
  let page = 0;
  const pageSize = 1000;
  let hasMore = true;

  while (hasMore) {
    const from = page * pageSize;
    const to = from + pageSize - 1;

    console.log(`🔍 Fetching user+unassigned companies page ${page + 1}, range ${from}-${to}...`);

    const { data, error, count } = await supabase
      .from('companies')
      .select(`
        *,
        contacts (
          id,
          full_name,
          job_title,
          email,
          email_verified,
          phone,
          linkedin_url,
          is_decision_maker
        )
      `, { count: 'exact' })
      .or(`created_by_user_id.eq.${userId},assigned_to_user_id.eq.${userId},assigned_to_user_id.is.null`)
      .range(from, to)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('❌ Error fetching user+unassigned companies page:', error);
      break;
    }

    console.log(`✅ Page ${page + 1}: Got ${data?.length || 0} companies, total matching: ${count}`);

    if (data && data.length > 0) {
      allCompanies = [...allCompanies, ...data];
      hasMore = data.length === pageSize && allCompanies.length < (count || 0);
      page++;
    } else {
      hasMore = false;
    }

    if (page >= 100) {
      console.warn('⚠️ Reached 100 page limit');
      break;
    }
  }

  const sorted = allCompanies.sort((a: CompanyWithContacts, b: CompanyWithContacts) => {
    const scoreA = a.lead_score || 0;
    const scoreB = b.lead_score || 0;
    return scoreB - scoreA;
  });

  console.log('✅ getCompaniesForUserWithUnassigned() returning:', sorted.length, 'companies for user', userId);

  return sorted as CompanyWithContacts[];
}

export async function deleteCompany(id: string) {
  const { error } = await supabase
    .from('companies')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting company:', error);
    throw new Error(`Failed to delete company: ${error.message}`);
  }

  return { success: true };
}

export async function assignCompanyToUser(
  companyId: string,
  userId: string,
  userName: string
) {
  const { data, error } = await supabase
    .from('companies')
    .update({
      assigned_to_user_id: userId,
      assigned_to_user_name: userName,
    })
    .eq('id', companyId)
    .select()
    .single();

  if (error) {
    console.error('Error assigning company:', error);
    throw new Error(`Failed to assign company: ${error.message}`);
  }

  return data as Company;
}
