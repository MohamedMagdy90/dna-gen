import { NextResponse } from 'next/server';
import { createServerClient } from '@/lib/database/supabase';
import { getSession } from '@/lib/auth/session';
import type { UserKPI, UserKPIWithUser } from '@/types';

// GET - Fetch all KPIs (admin can see all, users see their own)
export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const supabase = createServerClient();
    const isAdmin = session.permissions.canManageKPIs;

    // Fetch KPIs
    let query = supabase
      .from('user_kpis')
      .select(`
        *,
        user:users!user_id (
          id,
          full_name,
          email
        )
      `)
      .eq('is_active', true)
      .order('created_at', { ascending: false });

    // If not admin, only show user's own KPIs
    if (!isAdmin) {
      query = query.eq('user_id', session.userId);
    }

    const { data: kpis, error } = await query;

    if (error) {
      console.error('Error fetching KPIs:', error);
      return NextResponse.json({ error: 'Failed to fetch KPIs' }, { status: 500 });
    }

    return NextResponse.json(kpis as UserKPIWithUser[]);
  } catch (error) {
    console.error('Error in GET /api/kpis:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST - Create new KPI (admin only)
export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!session.permissions.canManageKPIs) {
      return NextResponse.json({ error: 'Forbidden: KPI management permission required' }, { status: 403 });
    }

    const supabase = createServerClient();

    const body = await request.json();
    const { user_id, kpi_type, target_value, period_type } = body;

    // Validate inputs
    if (!user_id || !kpi_type || !target_value || !period_type) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // Check if KPI already exists for this user, type, and period
    const { data: existing } = await supabase
      .from('user_kpis')
      .select('id')
      .eq('user_id', user_id)
      .eq('kpi_type', kpi_type)
      .eq('period_type', period_type)
      .eq('is_active', true)
      .single();

    if (existing) {
      return NextResponse.json(
        { error: 'A KPI of this type and period already exists for this user' },
        { status: 400 }
      );
    }

    // Insert new KPI
    const { data: newKPI, error } = await supabase
      .from('user_kpis')
      .insert({
        user_id,
        kpi_type,
        target_value,
        period_type,
        is_active: true,
      })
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
      console.error('Error creating KPI:', error);
      return NextResponse.json({ error: 'Failed to create KPI' }, { status: 500 });
    }

    return NextResponse.json(newKPI as UserKPIWithUser, { status: 201 });
  } catch (error) {
    console.error('Error in POST /api/kpis:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
