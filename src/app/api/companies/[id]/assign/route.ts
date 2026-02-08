import { NextResponse } from 'next/server';
import { getSession, requirePermission } from '@/lib/auth/session';
import { assignCompanyToUser, getCompanyById } from '@/lib/database/companies';
import { logActivity } from '@/lib/database/activity-log';
import { createNotification } from '@/lib/database/notifications';

// POST /api/companies/[id]/assign - Assign company to user
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    requirePermission(session, 'canAssignLeads');

    const { userId, userName, notes } = await request.json();
    const { id } = await params;

    if (!userId || !userName) {
      return NextResponse.json(
        { error: 'Missing userId or userName' },
        { status: 400 }
      );
    }

    // Get current assignment before updating
    const currentCompany = await getCompanyById(id);
    const oldAssignedTo = currentCompany.assigned_to_user_name;

    const company = await assignCompanyToUser(id, userId, userName);

    // Log activity
    const activityType = oldAssignedTo ? 'lead_transferred' : 'lead_assigned';
    const title = oldAssignedTo
      ? `Lead transferred to ${userName}`
      : `Lead assigned to ${userName}`;
    const description = notes || (oldAssignedTo
      ? `Transferred from ${oldAssignedTo} to ${userName}`
      : `Assigned to ${userName}`);

    await logActivity({
      companyId: id,
      userId: session?.userId || '',
      userName: session?.fullName || 'System',
      activityType,
      title,
      description,
      metadata: {
        from_user: oldAssignedTo,
        to_user: userName,
        notes,
      },
    });

    // Create notification for the recipient
    const notificationType = oldAssignedTo ? 'lead_transferred' : 'lead_assigned';
    const notificationMessage = oldAssignedTo
      ? `${company.name} has been transferred to you by ${session?.fullName}${notes ? `: ${notes}` : ''}`
      : `${company.name} has been assigned to you by ${session?.fullName}${notes ? `: ${notes}` : ''}`;

    await createNotification({
      userId,
      type: notificationType,
      title: oldAssignedTo ? 'Lead Transferred to You' : 'New Lead Assigned',
      message: notificationMessage,
      metadata: {
        company_id: id,
        company_name: company.name,
        from_user: oldAssignedTo,
        transferred_by: session?.fullName,
        notes,
      },
    });

    return NextResponse.json(company);
  } catch (error) {
    console.error('Assign company error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to assign company' },
      { status: error instanceof Error && error.message === 'Unauthorized' ? 401 :
                error instanceof Error && error.message.includes('Forbidden') ? 403 : 500 }
    );
  }
}
