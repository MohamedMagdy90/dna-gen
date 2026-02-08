import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/database/supabase';

export async function GET(request: NextRequest) {
  try {
    const supabase = createServerClient();
    const now = new Date();

    // Get all pending reminders
    const { data: allReminders, error } = await supabase
      .from('reminders')
      .select('*')
      .eq('status', 'pending')
      .is('snoozed_until', null);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Process each reminder to show debug info
    const debugInfo = (allReminders || []).map(reminder => {
      const reminderDateTime = new Date(`${reminder.reminder_date}T${reminder.reminder_time}`);
      const isDue = reminderDateTime <= now;

      return {
        id: reminder.id,
        title: reminder.title,
        reminder_date: reminder.reminder_date,
        reminder_time: reminder.reminder_time,
        reminder_datetime_string: `${reminder.reminder_date}T${reminder.reminder_time}`,
        reminder_datetime_parsed: reminderDateTime.toISOString(),
        server_time: now.toISOString(),
        is_due: isDue,
        time_diff_minutes: Math.round((now.getTime() - reminderDateTime.getTime()) / (1000 * 60)),
      };
    });

    return NextResponse.json({
      server_time: now.toISOString(),
      server_time_local: now.toString(),
      total_pending_reminders: allReminders?.length || 0,
      reminders: debugInfo,
    });
  } catch (error) {
    console.error('Error in debug endpoint:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
