import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth/session';
import { createReminder, getReminders, getCompanyReminders } from '@/lib/database/reminders';
import { logActivity } from '@/lib/database/activity-log';
import { getCompanyById } from '@/lib/database/companies';

export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const companyId = searchParams.get('companyId');
    const status = searchParams.get('status');

    let reminders;
    if (companyId) {
      reminders = await getCompanyReminders(companyId);
    } else {
      reminders = await getReminders(session.userId, status as 'pending' | 'completed' | 'dismissed' | 'snoozed' | undefined);
    }

    return NextResponse.json({ reminders });
  } catch (error) {
    console.error('Error in GET /api/reminders:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { companyId, userId, title, description, reminderDate, reminderTime, reminderDatetime, priority } = body;

    if (!companyId || !userId || !title) {
      return NextResponse.json(
        { error: 'Missing required fields: companyId, userId, title' },
        { status: 400 }
      );
    }

    // Check if the lead is assigned to the current user
    const company = await getCompanyById(companyId);
    if (!company.assigned_to_user_id) {
      return NextResponse.json({ error: 'Lead must be assigned before reminders can be created' }, { status: 403 });
    }
    if (company.assigned_to_user_id !== session.userId) {
      return NextResponse.json({ error: 'Only the assigned user can create reminders' }, { status: 403 });
    }

    const reminder = await createReminder({
      companyId,
      userId,
      createdById: session.userId,
      createdByName: session.fullName,
      title,
      description,
      reminderDate: reminderDate || new Date(reminderDatetime).toISOString().split('T')[0],
      reminderTime: reminderTime || new Date(reminderDatetime).toISOString().split('T')[1].substring(0, 8),
      reminderDatetime,
      priority,
    });

    if (!reminder) {
      return NextResponse.json({ error: 'Failed to create reminder' }, { status: 500 });
    }

    // Log activity
    await logActivity({
      companyId,
      userId: session.userId,
      userName: session.fullName,
      activityType: 'reminder_created',
      title: 'Reminder created',
      description: `Reminder set for ${reminderDate} at ${reminderTime}: ${title}`,
      metadata: {
        reminder_id: reminder.id,
        priority,
        assigned_to: userId,
      },
    });

    return NextResponse.json({ reminder }, { status: 201 });
  } catch (error) {
    console.error('Error in POST /api/reminders:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
