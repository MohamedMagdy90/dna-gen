import { NextResponse } from 'next/server';
import { createServerClient } from '@/lib/database/supabase';
import { getSession } from '@/lib/auth/session';

// DEBUG endpoint - Get recent status changes for current user
export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const supabase = createServerClient();

    // Get all status history for this user
    const { data: statusHistory, error } = await supabase
      .from('status_history')
      .select('*')
      .eq('user_id', session.userId)
      .order('changed_at', { ascending: false })
      .limit(20);

    if (error) {
      console.error('Error fetching status history:', error);
      return NextResponse.json({ error: 'Failed to fetch status history' }, { status: 500 });
    }

    // Also get all contacted status changes in current quarter
    const now = new Date();
    const quarter = Math.floor(now.getMonth() / 3);
    const quarterStart = new Date(now.getFullYear(), quarter * 3, 1, 0, 0, 0);
    const quarterEnd = new Date(now.getFullYear(), quarter * 3 + 3, 0, 23, 59, 59);

    const { data: contactedInQuarter, count } = await supabase
      .from('status_history')
      .select('*', { count: 'exact' })
      .eq('user_id', session.userId)
      .eq('new_status', 'contacted')
      .gte('changed_at', quarterStart.toISOString())
      .lte('changed_at', quarterEnd.toISOString());

    return NextResponse.json({
      userId: session.userId,
      userName: session.fullName,
      currentQuarter: {
        quarter: quarter + 1,
        start: quarterStart.toISOString(),
        end: quarterEnd.toISOString(),
        contactedCount: count,
        contactedRecords: contactedInQuarter,
      },
      recentStatusChanges: statusHistory,
      totalStatusChanges: statusHistory?.length || 0,
    });
  } catch (error) {
    console.error('Error in debug endpoint:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
