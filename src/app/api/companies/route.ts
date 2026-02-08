import { NextResponse } from 'next/server';
import { getCompanies, getCompaniesByUser, getCompaniesForUserWithUnassigned } from '@/lib/database/companies';
import { getSession } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const session = await getSession();

    if (!session) {
      // Not logged in - return empty
      console.log('🔍 DEBUG /api/companies: No session, returning empty');
      return NextResponse.json([]);
    }

    console.log('🔍 DEBUG /api/companies: Session found:', {
      userId: session.userId,
      canSeeAllLeads: session.permissions.canSeeAllLeads,
      canSeeUnassignedLeads: session.permissions.canSeeUnassignedLeads,
    });

    // Check if user can see all leads
    if (session.permissions.canSeeAllLeads) {
      // Admin/Manager - see all companies
      console.log('📊 Fetching ALL companies (admin view)...');
      const companies = await getCompanies();
      console.log('✅ API returning', companies.length, 'companies to frontend');
      return NextResponse.json(companies);
    } else if (session.permissions.canSeeUnassignedLeads) {
      // User can see their own leads + unassigned leads
      console.log('📊 Fetching user companies + unassigned...');
      const companies = await getCompaniesForUserWithUnassigned(session.userId);
      console.log('✅ API returning', companies.length, 'companies to frontend');
      return NextResponse.json(companies);
    } else {
      // Sales rep - see only own companies
      console.log('📊 Fetching user companies only...');
      const companies = await getCompaniesByUser(session.userId);
      console.log('✅ API returning', companies.length, 'companies to frontend');
      return NextResponse.json(companies);
    }
  } catch (error) {
    console.error('❌ Error in companies API:', error);
    return NextResponse.json(
      { error: 'Failed to fetch companies' },
      { status: 500 }
    );
  }
}
