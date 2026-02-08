import { NextResponse } from 'next/server';
import { supabase } from '@/lib/database/supabase';
import { getSession } from '@/lib/auth/session';
import { logActivity } from '@/lib/database/activity-log';

const APOLLO_API_KEY = process.env.APOLLO_API_KEY;
const APOLLO_API_BASE = 'https://api.apollo.io/api/v1';

export async function POST(request: Request) {
  try {
    console.log('\n🔍 [ENRICH] Starting contact enrichment...');

    const session = await getSession();
    const body = await request.json();
    const { contactId } = body;

    if (!contactId) {
      return NextResponse.json(
        { error: 'Contact ID is required' },
        { status: 400 }
      );
    }

    if (!APOLLO_API_KEY || APOLLO_API_KEY === 'your_apollo_api_key_here') {
      return NextResponse.json(
        { error: 'Apollo.io API key not configured' },
        { status: 400 }
      );
    }

    // Get contact from database
    const { data: contact, error: fetchError } = await supabase
      .from('contacts')
      .select('*, companies(*)')
      .eq('id', contactId)
      .single();

    if (fetchError || !contact) {
      console.error('❌ [ENRICH] Contact not found:', fetchError);
      return NextResponse.json(
        { error: 'Contact not found' },
        { status: 404 }
      );
    }

    // Check if already fully enriched (has both email AND phone)
    if (contact.email && contact.email !== '' && contact.phone && contact.phone !== '') {
      console.log(`ℹ️  [ENRICH] Contact already fully enriched - Email: ${contact.email}, Phone: ${contact.phone}`);
      return NextResponse.json({
        success: true,
        message: 'Contact already enriched',
        contact: {
          id: contactId,
          full_name: contact.full_name,
          email: contact.email,
          email_verified: contact.email_verified,
          phone: contact.phone,
          linkedin_url: contact.linkedin_url,
        },
        creditsUsed: 0,
      });
    }

    // If we have email but no phone, still enrich to get phone
    if (contact.email && contact.email !== '' && (!contact.phone || contact.phone === '')) {
      console.log(`📞 [ENRICH] Contact has email but missing phone - will enrich to get phone number`);
    }

    console.log(`📋 [ENRICH] Enriching: ${contact.full_name} (${contact.job_title}) at ${contact.companies?.name}`);
    console.log(`📋 [ENRICH] Contact has Apollo ID: ${contact.apollo_id || 'NONE'}`);
    console.log(`📋 [ENRICH] Contact has LinkedIn: ${contact.linkedin_url || 'NONE'}`);

    // Build the webhook URL for Apollo to send phone numbers back to us
    // Apollo will call this URL asynchronously (several minutes later) with phone data
    // Automatically detect the current deployment URL from the request
    const host = request.headers.get('host') || 'localhost:3000';
    const protocol = host.includes('localhost') ? 'http' : 'https';
    const webhookUrl = `${protocol}://${host}/api/apollo-webhook`;

    console.log(`🔗 [ENRICH] Webhook URL (auto-detected): ${webhookUrl}`);

    // Build enrichment payload based on available data
    const enrichPayload: Record<string, unknown> = {
      reveal_personal_emails: true,
      reveal_phone_number: true, // Note: singular, not plural (as per Apollo docs)
      webhook_url: webhookUrl, // Required for phone numbers - Apollo will POST to this URL later
    };

    // STRATEGY 1: Use Apollo ID if we have it (most reliable)
    if (contact.apollo_id) {
      enrichPayload.id = contact.apollo_id;
      console.log(`🎯 [ENRICH] USING STRATEGY 1: Apollo ID = ${contact.apollo_id}`);
    }
    // STRATEGY 2: Use LinkedIn URL (very reliable)
    else if (contact.linkedin_url) {
      enrichPayload.linkedin_url = contact.linkedin_url;
      console.log(`🔗 [ENRICH] Using LinkedIn URL: ${contact.linkedin_url}`);
    }
    // STRATEGY 3: Use name + company (less reliable but works)
    else {
      const nameParts = contact.full_name.trim().split(' ');
      const firstName = nameParts[0] || '';
      const lastName = nameParts.slice(1).join(' ') || '';

      if (firstName && firstName !== 'undefined') enrichPayload.first_name = firstName;
      if (lastName && lastName !== 'undefined' && lastName !== '') enrichPayload.last_name = lastName;

      // Add company info for better matching
      if (contact.companies?.name) {
        enrichPayload.organization_name = contact.companies.name;
      }

      // Clean up domain if available
      if (contact.companies?.website) {
        let domain = contact.companies.website;
        domain = domain.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
        if (domain) enrichPayload.domain = domain;
      }

      console.log(`👤 [ENRICH] Using name + company: ${firstName} ${lastName} at ${contact.companies?.name}`);
    }

    console.log('📤 [ENRICH] Request payload:', JSON.stringify(enrichPayload, null, 2));

    // Always use the match endpoint for enrichment (it reveals emails/phones)
    // The GET /people/{id} endpoint doesn't actually reveal hidden data
    console.log(`🔍 [ENRICH] Using enrichment endpoint: POST /people/match`);
    console.log(`📤 [ENRICH] Enrichment strategy: ${contact.apollo_id ? 'Apollo ID' : contact.linkedin_url ? 'LinkedIn URL' : 'Name + Company'}`);

    const enrichResponse = await fetch(`${APOLLO_API_BASE}/people/match`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache',
        'x-api-key': APOLLO_API_KEY,
      },
      body: JSON.stringify(enrichPayload),
    });

    console.log(`📥 [ENRICH] Apollo response status: ${enrichResponse.status}`);

    if (!enrichResponse.ok) {
      const errorText = await enrichResponse.text();
      console.error('❌ [ENRICH] Apollo API error:', errorText.substring(0, 500));
      return NextResponse.json(
        {
          error: 'Enrichment failed',
          message: `Apollo returned status ${enrichResponse.status}`,
          details: errorText.substring(0, 200)
        },
        { status: enrichResponse.status }
      );
    }

    const enrichData = await enrichResponse.json();

    console.log('🔍 [ENRICH] Apollo full response:', JSON.stringify(enrichData, null, 2));

    if (!enrichData.person) {
      console.log('⚠️  [ENRICH] No match found in Apollo database');
      console.log('📋 [ENRICH] Response keys:', Object.keys(enrichData).join(', '));
      return NextResponse.json({
        success: false,
        message: 'No enrichment data available. Apollo could not find a match for this contact.',
        creditsUsed: 1, // Still consumed credit even if no match
      });
    }

    const person = enrichData.person;
    console.log('🔍 [ENRICH] Person object:', JSON.stringify(person, null, 2));

    // Extract email (verified preferred)
    const email = person.email || '';
    const emailVerified = person.email_status === 'verified';

    console.log(`📧 [ENRICH] Email from Apollo: "${email}"`);
    console.log(`📧 [ENRICH] Email status: ${person.email_status || 'none'}`);

    // Check if email is a placeholder (not revealed)
    if (email && (email.includes('email_not_unlocked') || email === 'email_not_unlocked@domain.com')) {
      console.log(`❌ [ENRICH] Apollo returned PLACEHOLDER email - enrichment did NOT reveal data!`);
      console.log(`❌ [ENRICH] Possible reasons: (1) Out of Apollo credits, (2) API key lacks reveal permission, (3) Apollo doesn't have this email`);
      console.log(`❌ [ENRICH] Check your Apollo.io account credits and API key permissions`);
    }

    // NOTE: Phone numbers are NOT in the immediate response when using webhook mode!
    // Apollo sends phone numbers to our webhook asynchronously (several minutes later)
    console.log(`📞 [ENRICH] Phone numbers will be delivered to webhook URL`);
    console.log(`📞 [ENRICH] NOTE: Phones are NOT in immediate API response (Apollo webhook system)`);
    console.log(`⏰ [ENRICH] Expect webhook callback in 2-5 minutes with phone data`);

    // Extract phone numbers from immediate response (usually empty when using webhook)
    const phoneNumbers = person.phone_numbers || [];
    console.log(`📞 [ENRICH] Phone numbers in immediate response: ${phoneNumbers.length}`);

    const mobilePhone = phoneNumbers.find((p: { type: string }) =>
      p.type === 'mobile' || p.type === 'direct'
    )?.sanitized_number || phoneNumbers[0]?.sanitized_number || '';

    console.log(`✅ [ENRICH] Immediate extraction - Email: ${email || 'NONE'}, Phone: ${mobilePhone || 'WEBHOOK PENDING'}, Verified: ${emailVerified}`);

    // Update contact in database
    const updateData: Record<string, unknown> = {
      linkedin_url: person.linkedin_url || contact.linkedin_url,
    };

    // Only save real emails, not placeholders
    if (email && !email.includes('email_not_unlocked') && email !== 'email_not_unlocked@domain.com') {
      updateData.email = email;
      updateData.email_verified = emailVerified;
      console.log(`📧 [ENRICH] Saving real email to database: ${email}`);
    } else if (email && email.includes('email_not_unlocked')) {
      console.log(`⚠️  [ENRICH] Skipping placeholder email - will not save to database`);
    }

    if (mobilePhone) {
      updateData.phone = mobilePhone;
      console.log(`📞 [ENRICH] Adding phone to update: ${mobilePhone}`);
    } else {
      console.log(`⚠️  [ENRICH] No phone number found in Apollo response`);
    }

    // Store Apollo ID if we didn't have it before
    if (!contact.apollo_id && person.id) {
      updateData.apollo_id = person.id;
    }

    console.log(`💾 [ENRICH] Updating contact with data:`, JSON.stringify(updateData, null, 2));

    const { error: updateError } = await supabase
      .from('contacts')
      .update(updateData)
      .eq('id', contactId);

    if (updateError) {
      console.error('❌ [ENRICH] Error updating contact:', updateError);
      return NextResponse.json(
        { error: 'Failed to update contact' },
        { status: 500 }
      );
    }

    console.log(`✅ [ENRICH] Contact updated successfully with ${mobilePhone ? 'phone' : 'no phone'}`);

    // Log activity if we got real data
    const hasRealData = (email && !email.includes('email_not_unlocked')) || mobilePhone;
    if (hasRealData && session && contact.companies) {
      const enrichedFields = [];
      if (email && !email.includes('email_not_unlocked')) enrichedFields.push('email');
      if (mobilePhone) enrichedFields.push('phone');

      await logActivity({
        companyId: contact.company_id,
        userId: session.userId,
        userName: session.fullName,
        activityType: 'contact_enriched',
        title: `Contact enriched: ${contact.full_name}`,
        description: `Revealed ${enrichedFields.join(' and ')} for ${contact.full_name}`,
        metadata: {
          contact_id: contactId,
          contact_name: contact.full_name,
          fields_enriched: enrichedFields,
          email_revealed: email && !email.includes('email_not_unlocked') ? email : null,
          phone_revealed: mobilePhone || null,
        },
      });
    }

    // Determine if we got placeholder data
    const gotPlaceholder = email && email.includes('email_not_unlocked');
    const hasRealEmail = email && !email.includes('email_not_unlocked');

    let message = '';
    if (gotPlaceholder) {
      message = '⚠️ Apollo returned placeholder data - check your API credits and permissions';
    } else if (hasRealEmail) {
      message = '✅ Email enriched! Phone numbers will arrive via webhook in 2-5 minutes.';
    } else {
      message = 'Contact found. Email not available. Phone numbers pending via webhook.';
    }

    return NextResponse.json({
      success: !gotPlaceholder,
      message,
      contact: {
        id: contactId,
        full_name: contact.full_name,
        email: hasRealEmail ? email : null,
        email_verified: hasRealEmail ? emailVerified : false,
        phone: mobilePhone || null,
        linkedin_url: person.linkedin_url || contact.linkedin_url,
      },
      creditsUsed: 1,
      phoneNumbersPending: true,
      webhookInfo: 'Phone numbers will be delivered via Apollo webhook in 2-5 minutes. Check back shortly!',
      warning: gotPlaceholder ? 'Apollo API did not reveal contact data. Check your Apollo.io account credits and API key permissions at https://app.apollo.io/#/settings/credits' : undefined,
    });

  } catch (error) {
    console.error('❌ [ENRICH] Fatal error:', error);
    return NextResponse.json(
      {
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}
