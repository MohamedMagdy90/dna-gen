import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/database/supabase';
import { createNotification } from '@/lib/database/notifications';
import { differenceInMinutes, parseISO, format } from 'date-fns';

export async function GET(request: NextRequest) {
  try {
    const supabase = createServerClient();
    const now = new Date();

    // Get all upcoming meetings in the next 30 minutes that are scheduled (not completed/cancelled)
    const thirtyMinutesFromNow = new Date(now.getTime() + 30 * 60 * 1000);

    const { data: upcomingMeetings, error } = await supabase
      .from('meetings')
      .select('*, companies(name)')
      .gte('start_time', now.toISOString())
      .lte('start_time', thirtyMinutesFromNow.toISOString())
      .eq('status', 'scheduled');

    if (error) {
      console.error('Error fetching upcoming meetings:', error);
      return NextResponse.json({ error: 'Failed to fetch upcoming meetings' }, { status: 500 });
    }

    const notificationsCreated = {
      fifteen_min: 0,
      five_min: 0,
      starting_now: 0,
    };

    for (const meeting of upcomingMeetings || []) {
      const meetingTime = parseISO(meeting.start_time);
      const minutesUntilMeeting = differenceInMinutes(meetingTime, now);
      const companyName = meeting.companies?.name || 'Unknown Company';

      let notificationType: 'fifteen_min' | 'five_min' | 'starting_now' | null = null;
      let title = '';
      let message = '';

      // Determine which reminder to send based on time until meeting
      if (minutesUntilMeeting <= 1 && minutesUntilMeeting >= -1) {
        // Meeting starting now (within 1 minute)
        notificationType = 'starting_now';
        title = `Meeting Starting Now!`;
        message = `Your meeting with ${companyName} is starting now. ${meeting.title || 'Video conference'}`;
      } else if (minutesUntilMeeting <= 5 && minutesUntilMeeting > 1) {
        // 5 minute reminder
        notificationType = 'five_min';
        title = `Meeting in 5 Minutes`;
        message = `Your meeting with ${companyName} starts in 5 minutes. ${meeting.title || 'Video conference'}`;
      } else if (minutesUntilMeeting <= 15 && minutesUntilMeeting > 5) {
        // 15 minute reminder
        notificationType = 'fifteen_min';
        title = `Meeting in 15 Minutes`;
        message = `Your meeting with ${companyName} starts in 15 minutes. ${meeting.title || 'Video conference'}`;
      }

      if (notificationType) {
        // Check if we already sent this specific reminder for this meeting
        const { data: existingNotification } = await supabase
          .from('notifications')
          .select('id')
          .eq('type', 'meeting_reminder')
          .eq('user_id', meeting.user_id)
          .like('message', `%${companyName}%`)
          .like('title', `%${notificationType === 'fifteen_min' ? '15' : notificationType === 'five_min' ? '5' : 'Starting'}%`)
          .gte('created_at', new Date(now.getTime() - 20 * 60 * 1000).toISOString()) // Only check last 20 minutes
          .maybeSingle();

        if (!existingNotification) {
          const notification = await createNotification({
            userId: meeting.user_id,
            type: 'meeting_reminder',
            title,
            message,
          });

          if (notification) {
            notificationsCreated[notificationType]++;
          }
        }
      }
    }

    return NextResponse.json({
      success: true,
      checked: upcomingMeetings?.length || 0,
      notificationsCreated,
      totalNotifications: Object.values(notificationsCreated).reduce((a, b) => a + b, 0),
    });
  } catch (error) {
    console.error('Error in GET /api/meetings/check-upcoming:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
