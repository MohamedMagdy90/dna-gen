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

// DELETE /api/users/[id]/off-days/[offDayId] - Delete an off day
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; offDayId: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Only admins can delete off days
    if (!session.permissions.canManageKPIs) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id: userId, offDayId } = await params;
    const supabase = getSupabaseAdmin();

    const { error } = await supabase
      .from('user_off_days')
      .delete()
      .eq('id', offDayId)
      .eq('user_id', userId); // Ensure the off day belongs to this user

    if (error) {
      console.error('Error deleting off day:', error);
      return NextResponse.json({ error: 'Failed to delete off day' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error in DELETE /api/users/[id]/off-days/[offDayId]:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
