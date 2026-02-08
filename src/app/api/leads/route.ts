import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth/session';
import { createServerClient } from '@/lib/database/supabase';

interface ContactInput {
  full_name: string;
  job_title: string;
  email?: string;
  phone?: string;
  is_decision_maker?: boolean;
}

interface CreateLeadInput {
  company_name: string;
  industry?: string;
  lead_source?: string;
  country?: string;
  employee_count?: number;
  website?: string;
  contacts: ContactInput[];
}

export async function POST(request: NextRequest) {
  try {
    // Get current user session
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Parse request body
    const body: CreateLeadInput = await request.json();

    // Validate input
    if (!body.company_name || !body.company_name.trim()) {
      return NextResponse.json({ error: 'Company name is required' }, { status: 400 });
    }

    if (!body.lead_source || !body.lead_source.trim()) {
      return NextResponse.json({ error: 'Lead source is required' }, { status: 400 });
    }

    if (!body.contacts || body.contacts.length === 0) {
      return NextResponse.json({ error: 'At least one contact is required' }, { status: 400 });
    }

    // Validate contacts
    for (const contact of body.contacts) {
      if (!contact.full_name || !contact.full_name.trim()) {
        return NextResponse.json({ error: 'Contact name is required' }, { status: 400 });
      }
      if (!contact.job_title || !contact.job_title.trim()) {
        return NextResponse.json({ error: 'Contact job title is required' }, { status: 400 });
      }
    }

    const supabase = createServerClient();

    // Create company
    const { data: company, error: companyError } = await supabase
      .from('companies')
      .insert({
        name: body.company_name.trim(),
        source: 'Manual Entry',
        lead_source: body.lead_source.trim(),
        industry: body.industry?.trim() || null,
        country: body.country?.trim() || null,
        employee_count: body.employee_count || null,
        website: body.website?.trim() || null,
        created_by_user_id: session.userId,
        created_by_user_name: session.fullName,
        assigned_to_user_id: session.userId,
        lead_score: 50, // Default score for manual leads
      })
      .select()
      .single();

    if (companyError) {
      console.error('Error creating company:', companyError);
      return NextResponse.json({ error: 'Failed to create company' }, { status: 500 });
    }

    // Create contacts
    const contactsToInsert = body.contacts.map((contact) => ({
      company_id: company.id,
      full_name: contact.full_name.trim(),
      job_title: contact.job_title.trim(),
      email: contact.email?.trim() || null,
      phone: contact.phone?.trim() || null,
      is_decision_maker: contact.is_decision_maker || false,
      email_verified: false,
    }));

    const { data: contacts, error: contactsError } = await supabase
      .from('contacts')
      .insert(contactsToInsert)
      .select();

    if (contactsError) {
      console.error('Error creating contacts:', contactsError);
      // Rollback company creation
      await supabase.from('companies').delete().eq('id', company.id);
      return NextResponse.json({ error: 'Failed to create contacts' }, { status: 500 });
    }

    // Return the created lead with contacts
    return NextResponse.json({
      success: true,
      company: {
        ...company,
        contacts: contacts || [],
      },
    }, { status: 201 });

  } catch (error) {
    console.error('Error in manual lead creation:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    // Get current user session
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Parse request body
    const body: CreateLeadInput & { company_id: string } = await request.json();

    // Validate input
    if (!body.company_id) {
      return NextResponse.json({ error: 'Company ID is required' }, { status: 400 });
    }

    if (!body.company_name || !body.company_name.trim()) {
      return NextResponse.json({ error: 'Company name is required' }, { status: 400 });
    }

    if (!body.contacts || body.contacts.length === 0) {
      return NextResponse.json({ error: 'At least one contact is required' }, { status: 400 });
    }

    // Validate contacts
    for (const contact of body.contacts) {
      if (!contact.full_name || !contact.full_name.trim()) {
        return NextResponse.json({ error: 'Contact name is required' }, { status: 400 });
      }
      if (!contact.job_title || !contact.job_title.trim()) {
        return NextResponse.json({ error: 'Contact job title is required' }, { status: 400 });
      }
    }

    const supabase = createServerClient();

    // Check if company exists and user has permission
    const { data: existingCompany } = await supabase
      .from('companies')
      .select('*')
      .eq('id', body.company_id)
      .single();

    if (!existingCompany) {
      return NextResponse.json({ error: 'Company not found' }, { status: 404 });
    }

    // Only allow editing if user created it or is admin
    if (existingCompany.created_by_user_id !== session.userId && !session.permissions.canDeleteLeads) {
      return NextResponse.json({ error: 'You do not have permission to edit this lead' }, { status: 403 });
    }

    // Update company
    const { data: company, error: companyError } = await supabase
      .from('companies')
      .update({
        name: body.company_name.trim(),
        industry: body.industry?.trim() || null,
        country: body.country?.trim() || null,
        employee_count: body.employee_count || null,
        website: body.website?.trim() || null,
      })
      .eq('id', body.company_id)
      .select()
      .single();

    if (companyError) {
      console.error('Error updating company:', companyError);
      return NextResponse.json({ error: 'Failed to update company' }, { status: 500 });
    }

    // Delete existing contacts
    await supabase.from('contacts').delete().eq('company_id', body.company_id);

    // Create new contacts
    const contactsToInsert = body.contacts.map((contact) => ({
      company_id: body.company_id,
      full_name: contact.full_name.trim(),
      job_title: contact.job_title.trim(),
      email: contact.email?.trim() || null,
      phone: contact.phone?.trim() || null,
      is_decision_maker: contact.is_decision_maker || false,
      email_verified: false,
    }));

    const { data: contacts, error: contactsError } = await supabase
      .from('contacts')
      .insert(contactsToInsert)
      .select();

    if (contactsError) {
      console.error('Error creating contacts:', contactsError);
      return NextResponse.json({ error: 'Failed to update contacts' }, { status: 500 });
    }

    // Return the updated lead with contacts
    return NextResponse.json({
      success: true,
      company: {
        ...company,
        contacts: contacts || [],
      },
    });

  } catch (error) {
    console.error('Error in manual lead update:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    // Get current user session
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get company_id from query params
    const { searchParams } = new URL(request.url);
    const companyId = searchParams.get('id');

    if (!companyId) {
      return NextResponse.json({ error: 'Company ID is required' }, { status: 400 });
    }

    const supabase = createServerClient();

    // Check if company exists and user has permission
    const { data: existingCompany } = await supabase
      .from('companies')
      .select('*')
      .eq('id', companyId)
      .single();

    if (!existingCompany) {
      return NextResponse.json({ error: 'Company not found' }, { status: 404 });
    }

    // Only allow deleting if user created it or has delete permission
    if (existingCompany.created_by_user_id !== session.userId && !session.permissions.canDeleteLeads) {
      return NextResponse.json({ error: 'You do not have permission to delete this lead' }, { status: 403 });
    }

    // Delete contacts first (due to foreign key constraint)
    await supabase.from('contacts').delete().eq('company_id', companyId);

    // Delete starred leads
    await supabase.from('starred_leads').delete().eq('company_id', companyId);

    // Delete AI research
    await supabase.from('ai_research').delete().eq('company_id', companyId);

    // Delete company
    const { error: deleteError } = await supabase
      .from('companies')
      .delete()
      .eq('id', companyId);

    if (deleteError) {
      console.error('Error deleting company:', deleteError);
      return NextResponse.json({ error: 'Failed to delete company' }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message: 'Lead deleted successfully',
    });

  } catch (error) {
    console.error('Error in manual lead deletion:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
