import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/database/supabase';
import { getSession } from '@/lib/auth/session';
import { logActivity } from '@/lib/database/activity-log';

// GET /api/whatsapp/messages?contact_id=xxx - Get messages for a contact
export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const contactId = searchParams.get('contact_id');

    if (!contactId) {
      return NextResponse.json({ error: 'Contact ID is required' }, { status: 400 });
    }

    const supabase = createServerClient();

    // Build query based on permissions
    let query = supabase
      .from('whatsapp_messages')
      .select(`
        *,
        whatsapp_templates(name)
      `)
      .eq('contact_id', contactId)
      .order('sent_at', { ascending: false });

    // If user can't see all leads, only show their own messages
    if (!session.permissions.canSeeAllLeads) {
      query = query.eq('user_id', session.userId);
    }

    const { data: messages, error } = await query;

    if (error) {
      console.error('Error fetching messages:', error);
      return NextResponse.json({ error: 'Failed to fetch messages' }, { status: 500 });
    }

    return NextResponse.json({ messages });
  } catch (error) {
    console.error('Error in GET /api/whatsapp/messages:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST /api/whatsapp/messages - Record a new WhatsApp message
export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { contact_id, company_id, template_id, message_sent, contact_phone, user_whatsapp } = body;

    if (!contact_id || !company_id || !message_sent || !contact_phone || !user_whatsapp) {
      return NextResponse.json({
        error: 'Missing required fields: contact_id, company_id, message_sent, contact_phone, user_whatsapp'
      }, { status: 400 });
    }

    const supabase = createServerClient();

    const { data: message, error } = await supabase
      .from('whatsapp_messages')
      .insert({
        contact_id,
        company_id,
        user_id: session.userId,
        template_id: template_id || null,
        message_sent,
        contact_phone,
        user_whatsapp,
      })
      .select()
      .single();

    if (error) {
      console.error('Error recording message:', error);
      return NextResponse.json({ error: 'Failed to record message' }, { status: 500 });
    }

    // Update company's last contact information
    const now = new Date().toISOString();

    // Get current company data to check email contact
    const { data: company } = await supabase
      .from('companies')
      .select('last_email_date')
      .eq('id', company_id)
      .single();

    // Determine contact method: 'both' if email was also used, otherwise 'whatsapp'
    const hasEmail = company?.last_email_date;
    const contactMethod = hasEmail ? 'both' : 'whatsapp';

    // Update company contact info and automatically set status to "contacted"
    const { error: updateError } = await supabase
      .from('companies')
      .update({
        last_contact_method: contactMethod,
        last_contact_date: now,
        last_whatsapp_date: now,
        status: 'contacted', // Auto-update status when WhatsApp is sent
      })
      .eq('id', company_id);

    if (updateError) {
      console.error('Error updating company contact info:', updateError);
      // Continue anyway - message was recorded
    }

    // Log activity
    await logActivity({
      companyId: company_id,
      userId: session.userId,
      userName: session.fullName,
      activityType: 'whatsapp_sent',
      title: 'WhatsApp message sent',
      description: `Sent to ${contact_phone}`,
      metadata: {
        contact_id,
        template_id: template_id || null,
        contact_phone,
        message_preview: message_sent.substring(0, 100),
      },
    });

    return NextResponse.json({ message }, { status: 201 });
  } catch (error) {
    console.error('Error in POST /api/whatsapp/messages:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
