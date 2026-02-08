import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/database/supabase';
import { getSession } from '@/lib/auth/session';

// GET /api/meetings/[id]/transcript - Get transcript for a meeting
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

    // Check if user has access to this meeting
    const { data: meeting } = await supabase
      .from('meetings')
      .select('created_by')
      .eq('id', id)
      .single();

    if (!meeting) {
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

    // Fetch transcript
    const { data: transcript, error } = await supabase
      .from('meeting_transcripts')
      .select('*')
      .eq('meeting_id', id)
      .order('sequence_number', { ascending: true });

    if (error) {
      console.error('Error fetching transcript:', error);
      return NextResponse.json({ error: 'Failed to fetch transcript' }, { status: 500 });
    }

    return NextResponse.json(transcript || []);
  } catch (error) {
    console.error('Error in GET /api/meetings/[id]/transcript:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST /api/meetings/[id]/transcript - Add transcript segment
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { speaker_name, text_segment, confidence, language } = body;

    if (!text_segment) {
      return NextResponse.json({ error: 'Text segment is required' }, { status: 400 });
    }

    const { id } = await params;
    const supabase = createServerClient();

    // Check if user has access to this meeting
    const { data: meeting } = await supabase
      .from('meetings')
      .select('created_by')
      .eq('id', id)
      .single();

    if (!meeting) {
      return NextResponse.json({ error: 'Meeting not found' }, { status: 404 });
    }

    // Check permissions
    if (meeting.created_by !== session.userId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Get next sequence number
    const { data: lastSegment } = await supabase
      .from('meeting_transcripts')
      .select('sequence_number')
      .eq('meeting_id', id)
      .order('sequence_number', { ascending: false })
      .limit(1)
      .single();

    const nextSequence = lastSegment ? lastSegment.sequence_number + 1 : 1;

    // Insert transcript segment
    const { data: segment, error } = await supabase
      .from('meeting_transcripts')
      .insert({
        meeting_id: id,
        speaker_name: speaker_name || 'Unknown',
        text_segment,
        sequence_number: nextSequence,
        language: language || 'en-US',
        confidence: confidence || null,
      })
      .select()
      .single();

    if (error) {
      console.error('Error adding transcript segment:', error);
      return NextResponse.json({ error: 'Failed to add transcript segment' }, { status: 500 });
    }

    return NextResponse.json({ segment }, { status: 201 });
  } catch (error) {
    console.error('Error in POST /api/meetings/[id]/transcript:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
