import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/database/supabase';
import { createNotification } from '@/lib/database/notifications';
import { formatDistanceToNow } from 'date-fns';

export async function GET(request: NextRequest) {
  try {
    const supabase = createServerClient();
    const now = new Date();

    // Get all pending reminders that are due (using reminder_datetime)
    const { data: dueReminders, error } = await supabase
      .from('reminders')
      .select('*')
      .eq('status', 'pending')
      .lte('reminder_datetime', now.toISOString())
      .is('snoozed_until', null);

    if (error) {
      console.error('Error fetching reminders:', error);
      return NextResponse.json({ error: 'Failed to fetch reminders' }, { status: 500 });
    }

    const notifications = [];

    for (const reminder of dueReminders || []) {
      // Check if we already created a notification for this reminder
      const { data: existingNotification } = await supabase
        .from('notifications')
        .select('id')
        .eq('reminder_id', reminder.id)
        .maybeSingle();

      if (!existingNotification) {
        // Fetch company name
        const { data: company } = await supabase
          .from('companies')
          .select('name')
          .eq('id', reminder.company_id)
          .single();

        const companyName = company?.name || 'Unknown Lead';
        const reminderDateTime = new Date(reminder.reminder_datetime);
        const isOverdue = reminderDateTime < now;

        const notification = await createNotification({
          userId: reminder.user_id,
          reminderId: reminder.id,
          type: isOverdue ? 'reminder_overdue' : 'reminder_due',
          title: isOverdue ? `Overdue: ${reminder.title}` : `Reminder: ${reminder.title}`,
          message: reminder.description
            ? `${companyName}: ${reminder.description}`
            : `Follow up on ${companyName} - ${reminder.title}`,
          metadata: {
            company_id: reminder.company_id,
            company_name: companyName,
          },
        });

        if (notification) {
          notifications.push(notification);
        }
      }
    }

    return NextResponse.json({
      success: true,
      checked: dueReminders?.length || 0,
      notificationsCreated: notifications.length,
    });
  } catch (error) {
    console.error('Error in GET /api/reminders/check-due:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
