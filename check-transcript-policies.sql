-- Check RLS policies for meeting_transcripts table
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
FROM pg_policies 
WHERE tablename = 'meeting_transcripts';
