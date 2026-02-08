'use client';

import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Download, FileText } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

interface TranscriptSegment {
  id: string;
  speaker_name: string;
  text_segment: string;
  timestamp: string;
  sequence_number: number;
}

interface Meeting {
  id: string;
  title: string;
  scheduled_time: string;
}

interface MeetingTranscriptViewerProps {
  meeting: Meeting | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function MeetingTranscriptViewer({ meeting, open, onOpenChange }: MeetingTranscriptViewerProps) {
  const [transcript, setTranscript] = useState<TranscriptSegment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!meeting || !open) return;

    const fetchTranscript = async () => {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch(`/api/meetings/${meeting.id}/transcript`);

        if (!response.ok) {
          throw new Error('Failed to fetch transcript');
        }

        const data = await response.json();
        setTranscript(data.transcript || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load transcript');
      } finally {
        setLoading(false);
      }
    };

    fetchTranscript();
  }, [meeting, open]);

  const handleDownload = () => {
    if (!meeting || transcript.length === 0) return;

    // Generate plain text transcript
    const textContent = [
      `Meeting: ${meeting.title}`,
      `Date: ${new Date(meeting.scheduled_time).toLocaleString()}`,
      ``,
      `--- Transcript ---`,
      ``,
      ...transcript.map(segment => {
        const time = new Date(segment.timestamp).toLocaleTimeString();
        return `[${time}] ${segment.speaker_name}: ${segment.text_segment}`;
      }),
    ].join('\n');

    // Create download link
    const blob = new Blob([textContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `transcript-${meeting.title.replace(/[^a-z0-9]/gi, '-').toLowerCase()}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (!meeting) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>{meeting.title} - Transcript</DialogTitle>
          <DialogDescription>
            Meeting held {formatDistanceToNow(new Date(meeting.scheduled_time), { addSuffix: true })}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto py-4">
          {loading && (
            <div className="flex items-center justify-center py-12">
              <div className="text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
                <p className="text-sm text-muted-foreground">Loading transcript...</p>
              </div>
            </div>
          )}

          {error && (
            <div className="bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 p-4 rounded-md">
              {error}
            </div>
          )}

          {!loading && !error && transcript.length === 0 && (
            <div className="text-center py-12">
              <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">No transcript available for this meeting.</p>
            </div>
          )}

          {!loading && !error && transcript.length > 0 && (
            <div className="space-y-4">
              {transcript.map((segment) => (
                <div key={segment.id} className="border-l-2 border-blue-500 pl-4 py-2">
                  <div className="flex items-start justify-between mb-1">
                    <span className="font-semibold text-sm text-blue-600 dark:text-blue-400">
                      {segment.speaker_name}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {new Date(segment.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                  <p className="text-sm text-foreground">{segment.text_segment}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="border-t pt-4 flex justify-between">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>

          {transcript.length > 0 && (
            <Button onClick={handleDownload} className="gap-2">
              <Download className="h-4 w-4" />
              Download Transcript
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
