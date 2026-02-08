import { cookies } from 'next/headers';
import jwt from 'jsonwebtoken';
import type { UserSession } from '@/types';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
const SESSION_COOKIE_NAME = 'gulf-erp-session';

export async function createSession(user: UserSession): Promise<string> {
  const token = jwt.sign(user, JWT_SECRET, { expiresIn: '7d' });

  (await cookies()).set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60, // 7 days
  });

  return token;
}

export async function getSession(): Promise<UserSession | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

    if (!token) return null;

    const session = jwt.verify(token, JWT_SECRET) as UserSession;
    return session;
  } catch {
    return null;
  }
}

export async function destroySession(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE_NAME);
}

export function requireAuth(session: UserSession | null): UserSession {
  if (!session) {
    throw new Error('Unauthorized');
  }
  return session;
}

export function requirePermission(
  session: UserSession | null,
  permission: 'canDeleteLeads' | 'canSeeAllLeads' | 'canAssignLeads' | 'canManageKPIs' | 'canViewTeamPerformance' | 'canSeeUnassignedLeads'
): UserSession {
  const user = requireAuth(session);
  if (!user.permissions[permission]) {
    throw new Error('Forbidden: Insufficient permissions');
  }
  return user;
}
