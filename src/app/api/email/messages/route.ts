import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/database/supabase';
import { getSession } from '@/lib/auth/session';

// GET /api/email/messages?contact_id=xxx - Get email message history
export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const contact_id = searchParams.get('contact_id');

    const supabase = createServerClient();

    let query = supabase
      .from('email_messages')
      .select(`
        *,
        contact:contacts(*),
        company:companies(*),
        template:email_templates(*)
      `)
      .eq('user_id', session.userId)
      .order('sent_at', { ascending: false });

    // Filter by contact if provided
    if (contact_id) {
      query = query.eq('contact_id', contact_id);
    }

    const { data: messages, error } = await query;

    if (error) {
      console.error('Error fetching email messages:', error);
      return NextResponse.json({ error: 'Failed to fetch email messages' }, { status: 500 });
    }

    return NextResponse.json({ messages });
  } catch (error) {
    console.error('Error in GET /api/email/messages:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
