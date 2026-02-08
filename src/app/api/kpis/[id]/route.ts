import { NextResponse } from 'next/server';
import { createServerClient } from '@/lib/database/supabase';
import { getSession } from '@/lib/auth/session';

// PUT - Update KPI (admin only)
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!session.permissions.canManageKPIs) {
      return NextResponse.json({ error: 'Forbidden: KPI management permission required' }, { status: 403 });
    }

    const supabase = createServerClient();
    const { id } = await params;

    const body = await request.json();
    const { target_value, period_type } = body;

    // Update KPI
    const { data: updatedKPI, error } = await supabase
      .from('user_kpis')
      .update({
        target_value,
        period_type,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select(`
        *,
        user:users!user_id (
          id,
          full_name,
          email
        )
      `)
      .single();

    if (error) {
      console.error('Error updating KPI:', error);
      return NextResponse.json({ error: 'Failed to update KPI' }, { status: 500 });
    }

    return NextResponse.json(updatedKPI);
  } catch (error) {
    console.error('Error in PUT /api/kpis/[id]:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// DELETE - Delete KPI (admin only)
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!session.permissions.canManageKPIs) {
      return NextResponse.json({ error: 'Forbidden: KPI management permission required' }, { status: 403 });
    }

    const supabase = createServerClient();
    const { id } = await params;

    // Hard delete KPI from database
    const { error } = await supabase
      .from('user_kpis')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Error deleting KPI:', error);
      return NextResponse.json({ error: 'Failed to delete KPI' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error in DELETE /api/kpis/[id]:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
