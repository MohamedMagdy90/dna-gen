import { NextResponse } from 'next/server';
import { getSession, requirePermission } from '@/lib/auth/session';
import { updateRole, deleteRole, getRoleById } from '@/lib/database/roles';

// PUT /api/roles/[id] - Update role
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    requirePermission(session, 'canSeeAllLeads'); // Only admins

    const { id } = await params;
    const body = await request.json();

    // Check if it's a system role
    const existingRole = await getRoleById(id);
    if (existingRole?.is_system_role) {
      // Allow updating permissions but not name/description for system roles
      const { can_delete_leads, can_see_all_leads, can_assign_leads, can_manage_kpis, can_view_team_performance, can_see_unassigned_leads } = body;
      const role = await updateRole(id, {
        can_delete_leads,
        can_see_all_leads,
        can_assign_leads,
        can_manage_kpis,
        can_view_team_performance,
        can_see_unassigned_leads,
      });
      return NextResponse.json(role);
    }

    // Update custom role (can update everything)
    const { name, description, can_delete_leads, can_see_all_leads, can_assign_leads, can_manage_kpis, can_view_team_performance, can_see_unassigned_leads } = body;
    const role = await updateRole(id, {
      name,
      description,
      can_delete_leads,
      can_see_all_leads,
      can_assign_leads,
      can_manage_kpis,
      can_view_team_performance,
      can_see_unassigned_leads,
    });

    return NextResponse.json(role);
  } catch (error) {
    console.error('Update role error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to update role' },
      { status: error instanceof Error && error.message === 'Unauthorized' ? 401 :
                error instanceof Error && error.message.includes('Forbidden') ? 403 : 500 }
    );
  }
}

// DELETE /api/roles/[id] - Delete role
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    requirePermission(session, 'canSeeAllLeads'); // Only admins

    const { id } = await params;
    await deleteRole(id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete role error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to delete role' },
      { status: error instanceof Error && error.message === 'Unauthorized' ? 401 :
                error instanceof Error && error.message.includes('Forbidden') ? 403 : 500 }
    );
  }
}
