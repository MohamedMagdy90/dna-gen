'use client';

import { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Mic, MicOff, X, Copy, Check, AlertCircle, Download, FileText, FileType } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import jsPDF from 'jspdf';

interface Meeting {
  id: string;
  title: string;
  meeting_url: string;
  room_name: string;
  transcription_enabled: boolean;
  transcription_language: string;
}

interface MeetingRoomProps {
  meeting: Meeting | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onMeetingEnd?: () => void;
}

interface TranscriptSegment {
  speaker_name: string;
  text_segment: string;
  timestamp: string;
  confidence?: number;
}

// Declare Jitsi API
declare global {
  interface Window {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    JitsiMeetExternalAPI: any;
  }
}

export function MeetingRoom({ meeting, open, onOpenChange, onMeetingEnd }: MeetingRoomProps) {
  const [transcribing, setTranscribing] = useState(false);
  const [transcriptSegments, setTranscriptSegments] = useState<TranscriptSegment[]>([]);
  const [linkCopied, setLinkCopied] = useState(false);
  const [transcriptionError, setTranscriptionError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const jitsiApiRef = useRef<any>(null);

  // Initialize Jitsi iframe API
  useEffect(() => {
    console.log('🎬 Initializing Jitsi iframe API', { meeting: !!meeting, open });

    if (!meeting || !open) {
      console.log('Skipping Jitsi API setup - dialog not open or no meeting');
      return;
    }

    let mounted = true;
    let script: HTMLScriptElement | null = null;

    const initializeJitsi = () => {
      if (!mounted) return;

      // Wait for container to be ready
      if (!containerRef.current) {
        console.log('⏳ Waiting for container to mount...');
        setTimeout(initializeJitsi, 100);
        return;
      }

      console.log('✅ Container ready, loading Jitsi script...');

      // Load Jitsi External API script
      script = document.createElement('script');
      script.src = 'https://meet.dna.systems/external_api.js';
      script.async = true;

      script.onload = () => {
        if (!mounted) return;
        console.log('✅ Jitsi External API script loaded');

        if (window.JitsiMeetExternalAPI && containerRef.current) {
          console.log('🎯 Creating Jitsi Meet instance...');

          const domain = 'meet.dna.systems';
          const options = {
            roomName: meeting.room_name,
            width: '100%',
            height: '100%',
            parentNode: containerRef.current,
            configOverwrite: {
              startWithAudioMuted: false,
              startWithVideoMuted: false,
              prejoinPageEnabled: false,
              transcription: {
                enabled: true,
                preferredLanguage: meeting.transcription_language || 'en-US',
              },
            },
            interfaceConfigOverwrite: {
              TOOLBAR_BUTTONS: [
                'microphone', 'camera', 'closedcaptions', 'desktop', 'fullscreen',
                'hangup', 'chat', 'raisehand', 'tileview', 'settings', 'filmstrip',
              ],
            },
          };

          try {
            const api = new window.JitsiMeetExternalAPI(domain, options);
            jitsiApiRef.current = api;

            console.log('✅ Jitsi API instance created');

            // Listen for ready event
            api.addEventListener('videoConferenceJoined', () => {
              console.log('✅ Joined video conference');
            });

          } catch (error) {
            console.error('❌ Error creating Jitsi API:', error);
            setTranscriptionError('Failed to initialize meeting');
          }

        } else {
          console.error('❌ JitsiMeetExternalAPI not available');
          setTranscriptionError('Jitsi API not loaded');
        }
      };

      script.onerror = () => {
        if (!mounted) return;
        console.error('❌ Failed to load Jitsi External API script');
        setTranscriptionError('Failed to load meeting interface');
      };

      document.body.appendChild(script);
    };

    // Start initialization
    initializeJitsi();

    return () => {
      mounted = false;
      console.log('🧹 Cleaning up Jitsi API');

      if (jitsiApiRef.current) {
        try {
          jitsiApiRef.current.dispose();
          jitsiApiRef.current = null;
        } catch (e) {
          console.error('Error disposing Jitsi API:', e);
        }
      }

      if (script && document.body.contains(script)) {
        try {
          document.body.removeChild(script);
        } catch (e) {
          // Script already removed
        }
      }
    };
  }, [meeting, open]);

  // Load existing transcripts from database
  useEffect(() => {
    if (!meeting || !open) return;

    const loadTranscripts = async () => {
      try {
        const response = await fetch(`/api/meetings/${meeting.id}/transcript`);
        if (response.ok) {
          const data = await response.json();
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const segments: TranscriptSegment[] = data.map((t: any) => ({
            speaker_name: t.speaker_name,
            text_segment: t.text_segment,
            timestamp: t.created_at,
            confidence: t.confidence,
          }));
          setTranscriptSegments(segments);
        }
      } catch (error) {
        console.error('Failed to load transcripts:', error);
      }
    };

    loadTranscripts();
  }, [meeting, open]);

  // Transcription disabled until Jigasi server is configured
  const toggleTranscription = () => {
    // Disabled - requires Jigasi server setup
    console.log('Transcription requires Jigasi server configuration');
  };

  const handleCopyLink = async () => {
    if (!meeting) return;

    try {
      await navigator.clipboard.writeText(meeting.meeting_url);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    } catch (error) {
      console.error('Failed to copy link:', error);
    }
  };

  const downloadTranscriptAsText = () => {
    if (!meeting || transcriptSegments.length === 0) return;

    const text = transcriptSegments
      .map(segment => {
        const time = new Date(segment.timestamp).toLocaleString();
        return `[${time}] ${segment.speaker_name}: ${segment.text_segment}`;
      })
      .join('\n\n');

    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${meeting.title}-transcript.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const downloadTranscriptAsPDF = () => {
    if (!meeting || transcriptSegments.length === 0) return;

    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 20;
    const lineHeight = 7;
    let y = margin;

    // Title
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text(meeting.title, margin, y);
    y += lineHeight * 2;

    // Metadata
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(`Date: ${new Date().toLocaleDateString()}`, margin, y);
    y += lineHeight;
    doc.text(`Total Segments: ${transcriptSegments.length}`, margin, y);
    y += lineHeight * 2;

    // Transcript
    doc.setFontSize(11);
    transcriptSegments.forEach((segment) => {
      const time = new Date(segment.timestamp).toLocaleTimeString();

      // Check if we need a new page
      if (y > pageHeight - margin) {
        doc.addPage();
        y = margin;
      }

      // Speaker and time
      doc.setFont('helvetica', 'bold');
      doc.text(`[${time}] ${segment.speaker_name}:`, margin, y);
      y += lineHeight;

      // Text content with wrapping
      doc.setFont('helvetica', 'normal');
      const lines = doc.splitTextToSize(segment.text_segment, pageWidth - margin * 2);
      lines.forEach((line: string) => {
        if (y > pageHeight - margin) {
          doc.addPage();
          y = margin;
        }
        doc.text(line, margin + 5, y);
        y += lineHeight;
      });

      y += lineHeight / 2;
    });

    doc.save(`${meeting.title}-transcript.pdf`);
  };

  const handleEndMeeting = async () => {
    if (!meeting) return;

    // Dispose Jitsi API
    if (jitsiApiRef.current) {
      try {
        jitsiApiRef.current.executeCommand('hangup');
        jitsiApiRef.current.dispose();
        jitsiApiRef.current = null;
      } catch (e) {
        console.error('Error ending meeting:', e);
      }
    }

    // Update meeting status
    try {
      await fetch(`/api/meetings/${meeting.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'completed',
          ended_at: new Date().toISOString(),
        }),
      });
    } catch (error) {
      console.error('Failed to update meeting status:', error);
    }

    onMeetingEnd?.();
    onOpenChange(false);
  };

  if (!meeting) return null;

  // Detect if language is Arabic
  const isArabic = meeting.transcription_language?.startsWith('ar');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-7xl h-[90vh] flex flex-col p-0">
        <DialogHeader className="px-6 pt-6 pb-4 border-b">
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <DialogTitle>{meeting.title}</DialogTitle>
              <div className="flex items-center gap-2 mt-2 flex-wrap">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleCopyLink}
                  className="gap-2"
                >
                  {linkCopied ? (
                    <>
                      <Check className="h-3 w-3" />
                      Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      Copy Link
                    </>
                  )}
                </Button>

                {meeting.transcription_enabled && (
                  <>
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span>
                            <Button
                              variant="outline"
                              size="sm"
                              disabled
                              className="gap-2 opacity-60"
                            >
                              <Mic className="h-3 w-3" />
                              Start Captions
                            </Button>
                          </span>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p className="text-xs">Requires Jigasi server configuration</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>

                    {transcriptSegments.length > 0 && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="outline" size="sm" className="gap-2">
                            <Download className="h-3 w-3" />
                            Download
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent>
                          <DropdownMenuItem onClick={downloadTranscriptAsText}>
                            <FileText className="h-4 w-4 mr-2" />
                            Download as Text
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={downloadTranscriptAsPDF}>
                            <FileType className="h-4 w-4 mr-2" />
                            Download as PDF
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </>
                )}
              </div>

              {/* Error message */}
              {transcriptionError && (
                <Alert variant="destructive" className="mt-3">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription className="text-xs">
                    {transcriptionError}
                  </AlertDescription>
                </Alert>
              )}
            </div>

            <Button
              variant="destructive"
              onClick={handleEndMeeting}
              className="gap-2 ml-4"
            >
              <X className="h-4 w-4" />
              End Meeting
            </Button>
          </div>
        </DialogHeader>

        <div className="flex-1 flex gap-4 p-6 overflow-hidden">
          {/* Jitsi container */}
          <div
            ref={containerRef}
            className="flex-1 rounded-lg overflow-hidden border relative min-h-[600px] bg-gray-900"
          />

          {/* Live transcript sidebar */}
          {meeting.transcription_enabled && transcriptSegments.length > 0 && (
            <div className="w-80 border rounded-lg p-4 overflow-y-auto bg-muted/30">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-sm">
                  Saved Transcript {isArabic && '(Arabic)'}
                </h3>
                <Badge variant="outline" className="text-xs">
                  {transcriptSegments.length} segments
                </Badge>
              </div>
              <div className="space-y-3">
                {transcriptSegments.map((segment, index) => (
                  <div key={index} className="text-sm border-l-2 border-blue-500 pl-3 py-1">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-medium text-blue-600 dark:text-blue-400">
                        {segment.speaker_name}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {new Date(segment.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                    <p className={`text-muted-foreground ${isArabic ? 'text-right' : ''}`}>
                      {segment.text_segment}
                    </p>
                    {segment.confidence && (
                      <span className="text-xs text-muted-foreground opacity-60">
                        {Math.round(segment.confidence * 100)}% confidence
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
