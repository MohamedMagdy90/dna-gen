-- Create meetings table
CREATE TABLE IF NOT EXISTS meetings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE SET NULL,
  contact_id UUID REFERENCES contacts(id) ON DELETE SET NULL,
  created_by UUID REFERENCES users(id) ON DELETE CASCADE,
  room_name TEXT UNIQUE NOT NULL,
  meeting_url TEXT NOT NULL,
  title TEXT,
  scheduled_time TIMESTAMPTZ,
  status TEXT DEFAULT 'scheduled', -- scheduled, in_progress, completed, cancelled
  started_at TIMESTAMPTZ,
  ended_at TIMESTAMPTZ,
  duration_minutes INTEGER,
  notes TEXT,
  transcription_enabled BOOLEAN DEFAULT true,
  transcription_language TEXT DEFAULT 'en-US',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create meeting_transcripts table
CREATE TABLE IF NOT EXISTS meeting_transcripts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  meeting_id UUID REFERENCES meetings(id) ON DELETE CASCADE,
  speaker_name TEXT,
  text_segment TEXT NOT NULL,
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  sequence_number INTEGER,
  language TEXT DEFAULT 'en-US',
  confidence NUMERIC(3,2),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create meeting_participants table (optional for future features)
CREATE TABLE IF NOT EXISTS meeting_participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  meeting_id UUID REFERENCES meetings(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  participant_name TEXT,
  joined_at TIMESTAMPTZ,
  left_at TIMESTAMPTZ,
  duration_minutes INTEGER,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes for better query performance
CREATE INDEX idx_meetings_company_id ON meetings(company_id);
CREATE INDEX idx_meetings_contact_id ON meetings(contact_id);
CREATE INDEX idx_meetings_created_by ON meetings(created_by);
CREATE INDEX idx_meetings_status ON meetings(status);
CREATE INDEX idx_meetings_scheduled_time ON meetings(scheduled_time);
CREATE INDEX idx_meeting_transcripts_meeting_id ON meeting_transcripts(meeting_id);
CREATE INDEX idx_meeting_transcripts_timestamp ON meeting_transcripts(timestamp);
CREATE INDEX idx_meeting_participants_meeting_id ON meeting_participants(meeting_id);

-- Enable Row Level Security
ALTER TABLE meetings ENABLE ROW LEVEL SECURITY;
ALTER TABLE meeting_transcripts ENABLE ROW LEVEL SECURITY;
ALTER TABLE meeting_participants ENABLE ROW LEVEL SECURITY;

-- RLS Policies for meetings
CREATE POLICY "Users can view meetings they created or are assigned to"
  ON meetings FOR SELECT
  USING (
    created_by = (SELECT id FROM users WHERE id = auth.uid())
    OR
    EXISTS (
      SELECT 1 FROM users
      WHERE id = auth.uid()
      AND (can_see_all_leads = true OR role = 'admin')
    )
  );

CREATE POLICY "Users can create meetings"
  ON meetings FOR INSERT
  WITH CHECK (
    created_by = (SELECT id FROM users WHERE id = auth.uid())
  );

CREATE POLICY "Users can update their own meetings"
  ON meetings FOR UPDATE
  USING (
    created_by = (SELECT id FROM users WHERE id = auth.uid())
    OR
    EXISTS (
      SELECT 1 FROM users
      WHERE id = auth.uid()
      AND (can_see_all_leads = true OR role = 'admin')
    )
  );

CREATE POLICY "Users can delete their own meetings"
  ON meetings FOR DELETE
  USING (
    created_by = (SELECT id FROM users WHERE id = auth.uid())
    OR
    EXISTS (
      SELECT 1 FROM users
      WHERE id = auth.uid()
      AND role = 'admin'
    )
  );

-- RLS Policies for meeting_transcripts
CREATE POLICY "Users can view transcripts for meetings they can access"
  ON meeting_transcripts FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM meetings
      WHERE id = meeting_id
      AND (
        created_by = (SELECT id FROM users WHERE id = auth.uid())
        OR
        EXISTS (
          SELECT 1 FROM users
          WHERE id = auth.uid()
          AND (can_see_all_leads = true OR role = 'admin')
        )
      )
    )
  );

CREATE POLICY "Users can insert transcripts for their meetings"
  ON meeting_transcripts FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM meetings
      WHERE id = meeting_id
      AND created_by = (SELECT id FROM users WHERE id = auth.uid())
    )
  );

CREATE POLICY "Users can update transcripts for their meetings"
  ON meeting_transcripts FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM meetings
      WHERE id = meeting_id
      AND created_by = (SELECT id FROM users WHERE id = auth.uid())
    )
  );

-- RLS Policies for meeting_participants
CREATE POLICY "Users can view participants for meetings they can access"
  ON meeting_participants FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM meetings
      WHERE id = meeting_id
      AND (
        created_by = (SELECT id FROM users WHERE id = auth.uid())
        OR
        EXISTS (
          SELECT 1 FROM users
          WHERE id = auth.uid()
          AND (can_see_all_leads = true OR role = 'admin')
        )
      )
    )
  );

CREATE POLICY "Users can insert participants for their meetings"
  ON meeting_participants FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM meetings
      WHERE id = meeting_id
      AND created_by = (SELECT id FROM users WHERE id = auth.uid())
    )
  );
