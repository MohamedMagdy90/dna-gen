import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth/session';
import { updateReminder, deleteReminder } from '@/lib/database/reminders';
import { logActivity } from '@/lib/database/activity-log';
import { createServerClient } from '@/lib/database/supabase';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const { status, snoozed_until, ...otherUpdates } = body;

    const updates: Record<string, unknown> = { ...otherUpdates };

    if (status) {
      updates.status = status;

      if (status === 'completed') {
        updates.completed_at = new Date().toISOString();
        updates.completed_by_id = session.userId;
      } else if (status === 'snoozed' && snoozed_until) {
        updates.snoozed_until = snoozed_until;
      }
    }

    const reminder = await updateReminder(id, updates);

    if (!reminder) {
      return NextResponse.json({ error: 'Failed to update reminder' }, { status: 500 });
    }

    // Log activity based on status change
    if (status) {
      let activityType: 'reminder_completed' | 'reminder_snoozed' | 'reminder_dismissed' = 'reminder_completed';
      let description = 'Reminder marked as completed';

      if (status === 'snoozed') {
        activityType = 'reminder_snoozed';
        description = `Reminder snoozed until ${snoozed_until}`;
      } else if (status === 'dismissed') {
        activityType = 'reminder_dismissed';
        description = 'Reminder dismissed';
      }

      await logActivity({
        companyId: reminder.company_id,
        userId: session.userId,
        userName: session.fullName,
        activityType,
        title: `Reminder ${status}`,
        description,
        metadata: {
          reminder_id: reminder.id,
          reminder_title: reminder.title,
        },
      });
    }

    return NextResponse.json({ reminder });
  } catch (error) {
    console.error('Error in PATCH /api/reminders/[id]:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    // Get reminder details before deleting for activity log
    const supabase = createServerClient();
    const { data: reminder } = await supabase
      .from('reminders')
      .select('*')
      .eq('id', id)
      .single();

    const success = await deleteReminder(id);

    if (!success) {
      return NextResponse.json({ error: 'Failed to delete reminder' }, { status: 500 });
    }

    // Log activity
    if (reminder) {
      await logActivity({
        companyId: reminder.company_id,
        userId: session.userId,
        userName: session.fullName,
        activityType: 'reminder_dismissed',
        title: 'Reminder deleted',
        description: `Deleted reminder: ${reminder.title}`,
        metadata: {
          reminder_title: reminder.title,
        },
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error in DELETE /api/reminders/[id]:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
