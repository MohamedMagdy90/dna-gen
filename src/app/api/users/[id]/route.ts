import { NextResponse } from 'next/server';
import { getSession, requirePermission } from '@/lib/auth/session';
import { getUserById, updateUser, deleteUser } from '@/lib/database/users';
import { hashPassword, validatePassword } from '@/lib/auth/password';

// PUT /api/users/[id] - Update user (admin only)
export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    requirePermission(session, 'canSeeAllLeads'); // Only admins

    const { id } = await context.params;
    const body = await request.json();
    const { email, password, full_name, role_id, is_active } = body;

    // Check if user exists
    const existingUser = await getUserById(id);
    if (!existingUser) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    // Prepare update data
    const updateData: Record<string, unknown> = {};

    if (email !== undefined) updateData.email = email;
    if (full_name !== undefined) updateData.full_name = full_name;
    if (role_id !== undefined) updateData.role_id = role_id;
    if (is_active !== undefined) updateData.is_active = is_active;

    // If password is provided, validate and hash it
    if (password) {
      const passwordCheck = validatePassword(password);
      if (!passwordCheck.valid) {
        return NextResponse.json(
          { error: passwordCheck.message },
          { status: 400 }
        );
      }
      updateData.password_hash = await hashPassword(password);
    }

    const updatedUser = await updateUser(id, updateData);

    // Remove password hash from response
    const { password_hash, ...sanitized } = updatedUser as unknown as { password_hash?: string; [key: string]: unknown };

    return NextResponse.json(sanitized);
  } catch (error) {
    console.error('Update user error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to update user' },
      { status: 500 }
    );
  }
}

// DELETE /api/users/[id] - Delete user (admin only)
export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    requirePermission(session, 'canSeeAllLeads'); // Only admins

    const { id } = await context.params;

    // Check if user exists
    const existingUser = await getUserById(id);
    if (!existingUser) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    // Prevent deleting yourself
    if (session?.userId === id) {
      return NextResponse.json(
        { error: 'Cannot delete your own account' },
        { status: 400 }
      );
    }

    await deleteUser(id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete user error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to delete user' },
      { status: 500 }
    );
  }
}
