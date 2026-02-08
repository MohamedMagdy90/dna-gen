import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/database/supabase';
import { getSession } from '@/lib/auth/session';
import { logActivity } from '@/lib/database/activity-log';

// GET /api/meetings/[id] - Get a specific meeting
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const supabase = createServerClient();

    const { data: meeting, error } = await supabase
      .from('meetings')
      .select(`
        *,
        companies(id, name),
        contacts(id, full_name, job_title, email, phone),
        users!meetings_created_by_fkey(id, full_name, email)
      `)
      .eq('id', id)
      .single();

    if (error) {
      console.error('Error fetching meeting:', error);
      return NextResponse.json({ error: 'Meeting not found' }, { status: 404 });
    }

    // Check permissions
    if (
      meeting.created_by !== session.userId &&
      !session.permissions.canSeeAllLeads &&
      session.role !== 'admin'
    ) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    return NextResponse.json({ meeting });
  } catch (error) {
    console.error('Error in GET /api/meetings/[id]:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// PUT /api/meetings/[id] - Update a meeting
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const {
      title,
      scheduled_time,
      status,
      notes,
      started_at,
      ended_at,
      duration_minutes
    } = body;

    const { id } = await params;
    const supabase = createServerClient();

    // Check if meeting exists and user has permission
    const { data: existingMeeting, error: fetchError } = await supabase
      .from('meetings')
      .select('created_by, scheduled_time, started_at, ended_at, duration_minutes, company_id')
      .eq('id', id)
      .single();

    if (fetchError) {
      return NextResponse.json({ error: 'Meeting not found' }, { status: 404 });
    }

    // Check permissions
    if (
      existingMeeting.created_by !== session.userId &&
      !session.permissions.canSeeAllLeads &&
      session.role !== 'admin'
    ) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Update meeting
    const updateData: Record<string, string | number | null | undefined> = {
      updated_at: new Date().toISOString(),
    };

    if (title !== undefined) updateData.title = title;
    if (scheduled_time !== undefined) updateData.scheduled_time = scheduled_time;
    if (status !== undefined) updateData.status = status;
    if (notes !== undefined) updateData.notes = notes;
    if (started_at !== undefined) updateData.started_at = started_at;
    if (ended_at !== undefined) updateData.ended_at = ended_at;
    if (duration_minutes !== undefined) updateData.duration_minutes = duration_minutes;

    // Auto-calculate duration if we have start and end times
    if (started_at && ended_at && duration_minutes === undefined) {
      const start = new Date(started_at);
      const end = new Date(ended_at);
      const durationMs = end.getTime() - start.getTime();
      const calculatedMinutes = Math.round(durationMs / 60000); // Convert ms to minutes
      updateData.duration_minutes = calculatedMinutes;
    }

    // If completing a meeting without start/end times, set them automatically
    if (status === 'completed') {
      // Set start time if not provided
      if (!started_at) {
        if (existingMeeting.started_at) {
          // Use existing start time
          updateData.started_at = existingMeeting.started_at;
        } else if (existingMeeting.scheduled_time) {
          // Use scheduled time as start
          updateData.started_at = existingMeeting.scheduled_time;
        } else {
          // Default to 30 minutes ago
          updateData.started_at = new Date(Date.now() - 30 * 60 * 1000).toISOString();
        }
      }

      // Set end time if not provided
      if (!ended_at) {
        updateData.ended_at = new Date().toISOString();
      }

      // Calculate duration if not provided
      if (duration_minutes === undefined) {
        const startTime = started_at || updateData.started_at || existingMeeting.started_at || existingMeeting.scheduled_time;
        const endTime = ended_at || updateData.ended_at;

        if (startTime && endTime) {
          const start = new Date(startTime as string);
          const end = new Date(endTime as string);
          const durationMs = end.getTime() - start.getTime();
          updateData.duration_minutes = Math.max(1, Math.round(durationMs / 60000)); // At least 1 minute
        }
      }
    }

    const { data: meeting, error } = await supabase
      .from('meetings')
      .update(updateData)
      .eq('id', id)
      .select(`
        *,
        companies(id, name),
        contacts(id, full_name, job_title),
        users!meetings_created_by_fkey(id, full_name, email)
      `)
      .single();

    if (error) {
      console.error('Error updating meeting:', error);
      return NextResponse.json({ error: 'Failed to update meeting' }, { status: 500 });
    }

    // Log activity if meeting was completed and linked to a company
    if (status === 'completed' && meeting.company_id) {
      const duration = meeting.duration_minutes
        ? `${meeting.duration_minutes} minutes`
        : 'duration not recorded';

      await logActivity({
        companyId: meeting.company_id,
        userId: session.userId,
        userName: session.fullName,
        activityType: 'meeting_completed',
        title: `Meeting completed: ${meeting.title}`,
        description: `Duration: ${duration}`,
        metadata: {
          meeting_id: meeting.id,
          meeting_title: meeting.title,
          duration_minutes: meeting.duration_minutes,
          started_at: meeting.started_at,
          ended_at: meeting.ended_at,
        },
      });
    }

    return NextResponse.json({ meeting });
  } catch (error) {
    console.error('Error in PUT /api/meetings/[id]:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// DELETE /api/meetings/[id] - Delete a meeting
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
    const supabase = createServerClient();

    // Check if meeting exists and user has permission
    const { data: existingMeeting, error: fetchError } = await supabase
      .from('meetings')
      .select('created_by')
      .eq('id', id)
      .single();

    if (fetchError) {
      return NextResponse.json({ error: 'Meeting not found' }, { status: 404 });
    }

    // Check permissions (only creator or admin can delete)
    if (
      existingMeeting.created_by !== session.userId &&
      session.role !== 'admin'
    ) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Delete meeting (cascades to transcripts and participants)
    const { error } = await supabase
      .from('meetings')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Error deleting meeting:', error);
      return NextResponse.json({ error: 'Failed to delete meeting' }, { status: 500 });
    }

    return NextResponse.json({ message: 'Meeting deleted successfully' });
  } catch (error) {
    console.error('Error in DELETE /api/meetings/[id]:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
