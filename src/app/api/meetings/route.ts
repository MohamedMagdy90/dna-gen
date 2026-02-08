import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/database/supabase';
import { getSession } from '@/lib/auth/session';
import { logActivity } from '@/lib/database/activity-log';

// GET /api/meetings - Get all meetings for the user
export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status'); // filter by status
    const companyId = searchParams.get('company_id');

    const supabase = createServerClient();

    // Build query based on permissions
    let query = supabase
      .from('meetings')
      .select(`
        *,
        companies(id, name),
        contacts(id, full_name, job_title),
        users!meetings_created_by_fkey(id, full_name, email)
      `)
      .order('scheduled_time', { ascending: false });

    // Apply filters
    if (status) {
      query = query.eq('status', status);
    }

    if (companyId) {
      query = query.eq('company_id', companyId);
    }

    // If user can't see all leads, only show their own meetings
    if (!session.permissions.canSeeAllLeads) {
      query = query.eq('created_by', session.userId);
    }

    const { data: meetings, error } = await query;

    if (error) {
      console.error('Error fetching meetings:', error);
      return NextResponse.json({ error: 'Failed to fetch meetings' }, { status: 500 });
    }

    return NextResponse.json({ meetings });
  } catch (error) {
    console.error('Error in GET /api/meetings:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST /api/meetings - Create a new meeting
export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const {
      company_id,
      contact_id,
      title,
      scheduled_time,
      transcription_enabled = true,
      transcription_language = 'en-US',
      notes
    } = body;

    // Validate required fields
    if (!title) {
      return NextResponse.json({ error: 'Title is required' }, { status: 400 });
    }

    const supabase = createServerClient();

    // Generate unique room name
    const roomName = `meeting-${Date.now()}-${Math.random().toString(36).substring(7)}`;

    // Generate Jitsi meeting URL (using your own Jitsi server)
    const meetingUrl = `https://meet.dna.systems/${roomName}`;

    // Create meeting
    const { data: meeting, error } = await supabase
      .from('meetings')
      .insert({
        company_id: company_id || null,
        contact_id: contact_id || null,
        created_by: session.userId,
        room_name: roomName,
        meeting_url: meetingUrl,
        title,
        scheduled_time: scheduled_time || new Date().toISOString(),
        status: 'scheduled',
        transcription_enabled,
        transcription_language,
        notes,
      })
      .select(`
        *,
        companies(id, name),
        contacts(id, full_name, job_title),
        users!meetings_created_by_fkey(id, full_name, email)
      `)
      .single();

    if (error) {
      console.error('Error creating meeting:', error);
      return NextResponse.json({ error: 'Failed to create meeting' }, { status: 500 });
    }

    // Log activity if meeting is linked to a company
    if (company_id) {
      const meetingTime = new Date(scheduled_time || new Date()).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });

      await logActivity({
        companyId: company_id,
        userId: session.userId,
        userName: session.fullName,
        activityType: 'meeting_scheduled',
        title: `Meeting scheduled: ${title}`,
        description: `Scheduled for ${meetingTime}`,
        metadata: {
          meeting_id: meeting.id,
          meeting_title: title,
          scheduled_time: scheduled_time || new Date().toISOString(),
          contact_id: contact_id || null,
          meeting_url: meetingUrl,
        },
      });
    }

    return NextResponse.json({ meeting }, { status: 201 });
  } catch (error) {
    console.error('Error in POST /api/meetings:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
