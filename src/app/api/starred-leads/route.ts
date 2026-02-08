import { NextResponse } from 'next/server';
import { createServerClient } from '@/lib/database/supabase';
import { getSession } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

// GET - Fetch all starred company IDs for the current user
export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const supabase = createServerClient();
    const { data, error } = await supabase
      .from('starred_leads')
      .select('company_id, starred_at')
      .eq('user_id', session.userId)
      .order('starred_at', { ascending: false });

    if (error) {
      console.error('Error fetching starred leads:', error);
      return NextResponse.json({ error: 'Failed to fetch starred leads' }, { status: 500 });
    }

    // Return array of company IDs for easy lookup
    return NextResponse.json(data || []);
  } catch (error) {
    console.error('Error in GET /api/starred-leads:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST - Toggle starred status for a company
export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { company_id } = await request.json();

    if (!company_id) {
      return NextResponse.json({ error: 'company_id is required' }, { status: 400 });
    }

    const supabase = createServerClient();

    // Check if already starred
    const { data: existing } = await supabase
      .from('starred_leads')
      .select('id')
      .eq('user_id', session.userId)
      .eq('company_id', company_id)
      .single();

    if (existing) {
      // Already starred, so unstar it
      const { error } = await supabase
        .from('starred_leads')
        .delete()
        .eq('user_id', session.userId)
        .eq('company_id', company_id);

      if (error) {
        console.error('Error removing starred lead:', error);
        return NextResponse.json({ error: 'Failed to unstar lead' }, { status: 500 });
      }

      return NextResponse.json({ starred: false, message: 'Lead unstarred' });
    } else {
      // Not starred, so star it
      const { error } = await supabase
        .from('starred_leads')
        .insert({
          user_id: session.userId,
          company_id: company_id,
        });

      if (error) {
        console.error('Error adding starred lead:', error);
        return NextResponse.json({ error: 'Failed to star lead' }, { status: 500 });
      }

      return NextResponse.json({ starred: true, message: 'Lead starred' });
    }
  } catch (error) {
    console.error('Error in POST /api/starred-leads:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// DELETE - Remove a starred lead
export async function DELETE(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { company_id } = await request.json();

    if (!company_id) {
      return NextResponse.json({ error: 'company_id is required' }, { status: 400 });
    }

    const supabase = createServerClient();
    const { error } = await supabase
      .from('starred_leads')
      .delete()
      .eq('user_id', session.userId)
      .eq('company_id', company_id);

    if (error) {
      console.error('Error deleting starred lead:', error);
      return NextResponse.json({ error: 'Failed to delete starred lead' }, { status: 500 });
    }

    return NextResponse.json({ success: true, message: 'Lead unstarred' });
  } catch (error) {
    console.error('Error in DELETE /api/starred-leads:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
