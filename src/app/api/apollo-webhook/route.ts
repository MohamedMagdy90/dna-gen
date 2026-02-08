import { NextResponse } from 'next/server';
import { supabase } from '@/lib/database/supabase';

const APOLLO_API_KEY = process.env.APOLLO_API_KEY;

export async function POST(request: Request) {
  try {
    console.log('\n📞 [WEBHOOK] Received phone number webhook from Apollo...');

    const body = await request.json();
    console.log('📥 [WEBHOOK] Webhook payload:', JSON.stringify(body, null, 2));

    // Validate the webhook is from Apollo
    // Apollo doesn't send a signature, so we just validate the structure
    if (!body.people || !Array.isArray(body.people)) {
      console.error('❌ [WEBHOOK] Invalid webhook payload - missing people array');
      return NextResponse.json(
        { error: 'Invalid webhook payload' },
        { status: 400 }
      );
    }

    console.log(`📋 [WEBHOOK] Processing ${body.people.length} contact(s) with phone data`);

    // Process each person's phone numbers
    for (const person of body.people) {
      const apolloId = person.id;
      const phoneNumbers = person.phone_numbers || [];

      console.log(`\n👤 [WEBHOOK] Processing Apollo ID: ${apolloId}`);
      console.log(`📞 [WEBHOOK] Phone numbers received: ${phoneNumbers.length}`);

      if (phoneNumbers.length === 0) {
        console.log(`⚠️  [WEBHOOK] No phone numbers for Apollo ID: ${apolloId}`);
        continue;
      }

      // Find ALL contacts in our database with this Apollo ID
      // (Same person can appear at multiple companies or be saved multiple times)
      const { data: contacts, error: fetchError } = await supabase
        .from('contacts')
        .select('id, full_name, phone')
        .eq('apollo_id', apolloId);

      if (fetchError || !contacts || contacts.length === 0) {
        console.error(`❌ [WEBHOOK] No contacts found for Apollo ID: ${apolloId}`, fetchError);
        continue;
      }

      console.log(`✅ [WEBHOOK] Found ${contacts.length} contact(s) with Apollo ID ${apolloId}`);

      // Extract the best phone number (prefer mobile, then direct, then any)
      const mobilePhone = phoneNumbers.find((p: { type_cd: string }) =>
        p.type_cd === 'mobile'
      )?.sanitized_number ||
      phoneNumbers.find((p: { type_cd: string }) =>
        p.type_cd === 'direct'
      )?.sanitized_number ||
      phoneNumbers[0]?.sanitized_number || '';

      console.log(`📞 [WEBHOOK] Best phone number: ${mobilePhone || 'NONE'}`);
      console.log(`📞 [WEBHOOK] Phone details:`, JSON.stringify(phoneNumbers[0], null, 2));

      if (!mobilePhone) {
        console.log(`⚠️  [WEBHOOK] No valid phone number found`);
        continue;
      }

      // Update ALL contacts with this Apollo ID
      const { error: updateError } = await supabase
        .from('contacts')
        .update({ phone: mobilePhone })
        .eq('apollo_id', apolloId);

      if (updateError) {
        console.error(`❌ [WEBHOOK] Error updating contacts with Apollo ID ${apolloId}:`, updateError);
        continue;
      }

      console.log(`✅ [WEBHOOK] Updated ${contacts.length} contact(s) (${contacts.map(c => c.full_name).join(', ')}) with phone: ${mobilePhone}`);
    }

    console.log(`\n✅ [WEBHOOK] Webhook processing complete`);
    console.log(`📊 [WEBHOOK] Credits consumed: ${body.credits_consumed || 0}`);

    return NextResponse.json({
      success: true,
      message: `Processed ${body.people.length} contact(s)`,
      credits_consumed: body.credits_consumed || 0,
    });

  } catch (error) {
    console.error('❌ [WEBHOOK] Fatal error:', error);
    return NextResponse.json(
      {
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}
