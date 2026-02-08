import { NextResponse } from 'next/server';
import { getSession, requirePermission } from '@/lib/auth/session';
import { getAllRoles, createRole } from '@/lib/database/roles';

// GET /api/roles - Get all roles
export async function GET() {
  try {
    const session = await getSession();
    requirePermission(session, 'canSeeAllLeads'); // Only admins/managers

    const roles = await getAllRoles();
    return NextResponse.json(roles);
  } catch (error) {
    console.error('Get roles error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to fetch roles' },
      { status: error instanceof Error && error.message === 'Unauthorized' ? 401 : 500 }
    );
  }
}

// POST /api/roles - Create new role (admin only)
export async function POST(request: Request) {
  try {
    const session = await getSession();
    requirePermission(session, 'canSeeAllLeads'); // Only admins

    const body = await request.json();
    const { name, description, can_delete_leads, can_see_all_leads, can_assign_leads, can_manage_kpis, can_view_team_performance, can_see_unassigned_leads } = body;

    // Validate input
    if (!name) {
      return NextResponse.json(
        { error: 'Role name is required' },
        { status: 400 }
      );
    }

    // Create role (is_system_role defaults to false for custom roles)
    const role = await createRole({
      name,
      description: description || '',
      can_delete_leads: can_delete_leads || false,
      can_see_all_leads: can_see_all_leads || false,
      can_assign_leads: can_assign_leads || false,
      can_manage_kpis: can_manage_kpis || false,
      can_view_team_performance: can_view_team_performance || false,
      can_see_unassigned_leads: can_see_unassigned_leads || false,
      is_system_role: false,
    });

    return NextResponse.json(role, { status: 201 });
  } catch (error) {
    console.error('Create role error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to create role' },
      { status: 500 }
    );
  }
}
