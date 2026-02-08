import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getSession } from '@/lib/auth/session';

// Use service role client to bypass RLS (we check permissions in the route)
const getSupabaseAdmin = () => {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    }
  );
};

// GET /api/users/[id]/off-days - Get all off days for a user
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id: userId } = await params;
    const supabase = getSupabaseAdmin();

    // Check permissions: user can view their own off days or admin can view all
    if (session.userId !== userId && !session.permissions.canManageKPIs) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { data, error } = await supabase
      .from('user_off_days')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching off days:', error);
      return NextResponse.json({ error: 'Failed to fetch off days' }, { status: 500 });
    }

    return NextResponse.json(data || []);
  } catch (error) {
    console.error('Error in GET /api/users/[id]/off-days:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST /api/users/[id]/off-days - Add off days for a user
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Only admins can add off days
    if (!session.permissions.canManageKPIs) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id: userId } = await params;
    const body = await request.json();
    const { type, days_of_week, specific_dates, reason } = body;

    if (!type || !['weekly_off', 'public_holiday', 'custom'].includes(type)) {
      return NextResponse.json({ error: 'Invalid type' }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();

    interface OffDayInsert {
      user_id: string;
      type: string;
      day_of_week: number | null;
      specific_date: string | null;
      reason: string | null;
    }

    let offDaysToInsert: OffDayInsert[] = [];

    if (type === 'weekly_off') {
      // Weekly recurring off days
      if (!days_of_week || !Array.isArray(days_of_week) || days_of_week.length === 0) {
        return NextResponse.json({ error: 'days_of_week array is required for weekly_off' }, { status: 400 });
      }

      offDaysToInsert = days_of_week.map((dayOfWeek: number) => ({
        user_id: userId,
        type: 'weekly_off',
        day_of_week: dayOfWeek,
        specific_date: null,
        reason: reason || null,
      }));
    } else {
      // Specific date off days (public_holiday or custom)
      if (!specific_dates || !Array.isArray(specific_dates) || specific_dates.length === 0) {
        return NextResponse.json({ error: 'specific_dates array is required' }, { status: 400 });
      }

      offDaysToInsert = specific_dates.map((date: string) => ({
        user_id: userId,
        type,
        day_of_week: null,
        specific_date: date,
        reason: reason || null,
      }));
    }

    const { data, error } = await supabase
      .from('user_off_days')
      .insert(offDaysToInsert)
      .select();

    if (error) {
      console.error('Error adding off days:', error);
      return NextResponse.json({ error: 'Failed to add off days' }, { status: 500 });
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error('Error in POST /api/users/[id]/off-days:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
