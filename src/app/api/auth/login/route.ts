import { NextResponse } from 'next/server';
import { getUserByEmail, updateLastLogin } from '@/lib/database/users';
import { verifyPassword } from '@/lib/auth/password';
import { createSession } from '@/lib/auth/session';
import type { UserSession, Role } from '@/types';

export async function POST(request: Request) {
  try {
    const { email, password } = await request.json();

    console.log('🔍 LOGIN ATTEMPT:', { email, passwordLength: password?.length });

    if (!email || !password) {
      console.log('❌ Missing email or password');
      return NextResponse.json(
        { error: 'Email and password are required' },
        { status: 400 }
      );
    }

    // Get user by email
    const user = await getUserByEmail(email);
    console.log('👤 User lookup result:', {
      found: !!user,
      email: user?.email,
      isActive: user?.is_active,
      hasPasswordHash: !!user?.password_hash,
      passwordHashLength: user?.password_hash?.length,
      roleId: user?.role_id,
    });

    if (!user) {
      console.log('❌ User not found');
      return NextResponse.json(
        { error: 'Invalid email or password' },
        { status: 401 }
      );
    }

    // Verify password
    console.log('🔐 Verifying password...');
    const isValid = await verifyPassword(password, user.password_hash);
    console.log('🔐 Password verification result:', isValid);

    if (!isValid) {
      console.log('❌ Invalid password');
      return NextResponse.json(
        { error: 'Invalid email or password' },
        { status: 401 }
      );
    }

    console.log('✅ Login successful for:', email);

    // Update last login
    await updateLastLogin(user.id);

    // Get permissions from role_data (new system) or fallback to legacy fields
    const roleData = user.role_data as Role | undefined;
    const permissions = roleData ? {
      canDeleteLeads: roleData.can_delete_leads,
      canSeeAllLeads: roleData.can_see_all_leads,
      canAssignLeads: roleData.can_assign_leads,
      canManageKPIs: roleData.can_manage_kpis,
      canViewTeamPerformance: roleData.can_view_team_performance,
      canSeeUnassignedLeads: roleData.can_see_unassigned_leads,
    } : {
      // Fallback to legacy permission fields if no role_data
      canDeleteLeads: user.can_delete_leads,
      canSeeAllLeads: user.can_see_all_leads,
      canAssignLeads: user.can_assign_leads,
      canManageKPIs: user.can_manage_kpis,
      canViewTeamPerformance: false, // Default to false for legacy users
      canSeeUnassignedLeads: false, // Default to false for legacy users
    };

    // Create session
    const session: UserSession = {
      userId: user.id,
      email: user.email,
      fullName: user.full_name,
      role: roleData ? roleData.name : user.role,
      roleId: user.role_id || '',
      permissions,
    };

    await createSession(session);

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        role: session.role,
        roleId: session.roleId,
        permissions: session.permissions,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
