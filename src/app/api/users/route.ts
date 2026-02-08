import { NextResponse } from 'next/server';
import { getSession, requirePermission } from '@/lib/auth/session';
import { getAllUsers, createUser } from '@/lib/database/users';
import { hashPassword, validatePassword } from '@/lib/auth/password';
import type { User } from '@/types';

// GET /api/users - Get all users (for assignment purposes, any user with canAssignLeads can see user list)
export async function GET() {
  try {
    const session = await getSession();

    // Allow if user can assign leads OR see all leads
    if (!session?.permissions.canAssignLeads && !session?.permissions.canSeeAllLeads) {
      throw new Error('Unauthorized');
    }

    const users = await getAllUsers();

    // Remove password hashes from response
    const sanitized = users.map((u: User) => {
      const { password_hash: _pw, ...rest } = u;
      return rest;
    });

    return NextResponse.json({ users: sanitized });
  } catch (error) {
    console.error('Get users error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to fetch users' },
      { status: error instanceof Error && error.message === 'Unauthorized' ? 401 : 500 }
    );
  }
}

// POST /api/users - Create new user (admin only)
export async function POST(request: Request) {
  try {
    const session = await getSession();
    requirePermission(session, 'canSeeAllLeads'); // Only admins

    const body = await request.json();
    const { email, password, full_name, role_id, role, can_delete_leads, can_see_all_leads, can_assign_leads } = body;

    // Validate input
    if (!email || !password || !full_name) {
      return NextResponse.json(
        { error: 'Missing required fields (email, password, full_name)' },
        { status: 400 }
      );
    }

    // Must have either role_id (new system) or role (legacy)
    if (!role_id && !role) {
      return NextResponse.json(
        { error: 'Must specify role_id or role' },
        { status: 400 }
      );
    }

    // Validate password
    const passwordCheck = validatePassword(password);
    if (!passwordCheck.valid) {
      return NextResponse.json(
        { error: passwordCheck.message },
        { status: 400 }
      );
    }

    // Hash password
    const password_hash = await hashPassword(password);

    // Create user with role_id (new system) or fallback to legacy role
    const user = await createUser({
      email,
      password_hash,
      full_name,
      role_id: role_id || undefined,
      role: role || 'sales_rep', // Legacy field
      can_delete_leads: can_delete_leads || false,
      can_see_all_leads: can_see_all_leads || false,
      can_assign_leads: can_assign_leads || false,
      can_manage_kpis: false, // Default to false for new users
      is_active: true,
    });

    // Remove password hash from response
    const { password_hash: _pw, ...sanitized } = user;

    return NextResponse.json(sanitized, { status: 201 });
  } catch (error) {
    console.error('Create user error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to create user' },
      { status: 500 }
    );
  }
}
