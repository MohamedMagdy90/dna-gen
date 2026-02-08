import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/database/supabase';
import { getSession } from '@/lib/auth/session';
import { hashPassword } from '@/lib/auth/password';

// GET /api/users/me - Get current user profile
export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const supabase = createServerClient();

    const { data: user, error } = await supabase
      .from('users')
      .select('id, email, full_name, role, role_id, can_delete_leads, can_see_all_leads, can_assign_leads, is_active, whatsapp_number, smtp_host, smtp_port, smtp_user, smtp_password, smtp_from_name, smtp_secure, created_at, last_login')
      .eq('id', session.userId)
      .single();

    if (error) {
      console.error('Error fetching user:', error);
      return NextResponse.json({ error: 'Failed to fetch user' }, { status: 500 });
    }

    return NextResponse.json({ user });
  } catch (error) {
    console.error('Error in GET /api/users/me:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// PUT /api/users/me - Update current user profile
export async function PUT(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { full_name, email, password, whatsapp_number, smtp_host, smtp_port, smtp_user, smtp_password, smtp_from_name, smtp_secure } = body;

    const supabase = createServerClient();

    const updateData: Record<string, string | number | boolean> = {};
    if (full_name !== undefined) updateData.full_name = full_name;
    if (email !== undefined) updateData.email = email;
    if (whatsapp_number !== undefined) updateData.whatsapp_number = whatsapp_number;
    if (smtp_host !== undefined) updateData.smtp_host = smtp_host;
    if (smtp_port !== undefined) updateData.smtp_port = smtp_port;
    if (smtp_user !== undefined) updateData.smtp_user = smtp_user;
    if (smtp_password !== undefined) updateData.smtp_password = smtp_password;
    if (smtp_from_name !== undefined) updateData.smtp_from_name = smtp_from_name;
    if (smtp_secure !== undefined) updateData.smtp_secure = smtp_secure;
    if (password) {
      updateData.password_hash = await hashPassword(password);
    }

    const { data: user, error } = await supabase
      .from('users')
      .update(updateData)
      .eq('id', session.userId)
      .select('id, email, full_name, role, role_id, can_delete_leads, can_see_all_leads, can_assign_leads, is_active, whatsapp_number, smtp_host, smtp_port, smtp_user, smtp_password, smtp_from_name, smtp_secure, created_at, last_login')
      .single();

    if (error) {
      console.error('Error updating user:', error);
      return NextResponse.json({ error: 'Failed to update user' }, { status: 500 });
    }

    return NextResponse.json({ user });
  } catch (error) {
    console.error('Error in PUT /api/users/me:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
