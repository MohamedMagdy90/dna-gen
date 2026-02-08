'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  Plus,
  Video,
  Calendar,
  Clock,
  Building2,
  User,
  Copy,
  Check,
  FileText,
  Trash2,
  MessageCircle,
  ExternalLink
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import type { CompanyWithContacts } from '@/types';
import { ScheduleMeetingDialog } from './schedule-meeting-dialog';
import { MeetingRoom } from './meeting-room';
import { MeetingTranscriptViewer } from './meeting-transcript-viewer';

interface Meeting {
  id: string;
  title: string;
  meeting_url: string;
  room_name: string;
  scheduled_time: string;
  status: string;
  created_at: string;
  transcription_enabled: boolean;
  transcription_language: string;
  companies: { id: string; name: string } | null;
  contacts: { id: string; full_name: string; job_title: string } | null;
  users: { id: string; full_name: string; email: string } | null;
  notes: string | null;
}

interface MeetingsTabProps {
  companies: CompanyWithContacts[];
}

export function MeetingsTab({ companies }: MeetingsTabProps) {
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [showScheduleDialog, setShowScheduleDialog] = useState(false);
  const [selectedMeeting, setSelectedMeeting] = useState<Meeting | null>(null);
  const [showMeetingRoom, setShowMeetingRoom] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>('all');

  const fetchMeetings = async () => {
    setLoading(true);
    try {
      const url = filterStatus === 'all'
        ? '/api/meetings'
        : `/api/meetings?status=${filterStatus}`;

      const response = await fetch(url);
      if (!response.ok) throw new Error('Failed to fetch meetings');

      const data = await response.json();
      setMeetings(data.meetings || []);
    } catch (error) {
      console.error('Failed to fetch meetings:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMeetings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterStatus]);

  const handleCopyLink = async (meetingUrl: string, meetingId: string) => {
    try {
      await navigator.clipboard.writeText(meetingUrl);
      setCopiedId(meetingId);
      setTimeout(() => setCopiedId(null), 2000);
    } catch (error) {
      console.error('Failed to copy link:', error);
    }
  };

  const handleSendViaWhatsApp = (meeting: Meeting) => {
    const contact = meeting.contacts;
    if (!contact) {
      alert('No contact associated with this meeting');
      return;
    }

    // This would trigger your existing WhatsApp dialog
    // For now, we'll just open WhatsApp web with the link
    const message = encodeURIComponent(
      `Hi ${contact.full_name}, join our meeting "${meeting.title}": ${meeting.meeting_url}`
    );
    window.open(`https://wa.me/?text=${message}`, '_blank');
  };

  const handleJoinMeeting = (meeting: Meeting) => {
    setSelectedMeeting(meeting);
    setShowMeetingRoom(true);

    // Update meeting status to in_progress if it's scheduled
    if (meeting.status === 'scheduled') {
      fetch(`/api/meetings/${meeting.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'in_progress',
          started_at: new Date().toISOString(),
        }),
      }).then(() => fetchMeetings());
    }
  };

  const handleViewTranscript = (meeting: Meeting) => {
    setSelectedMeeting(meeting);
    setShowTranscript(true);
  };

  const handleDeleteMeeting = async (meetingId: string) => {
    if (!confirm('Are you sure you want to delete this meeting?')) return;

    try {
      const response = await fetch(`/api/meetings/${meetingId}`, {
        method: 'DELETE',
      });

      if (!response.ok) throw new Error('Failed to delete meeting');

      fetchMeetings();
    } catch (error) {
      console.error('Failed to delete meeting:', error);
      alert('Failed to delete meeting');
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, { variant: "default" | "secondary" | "destructive" | "outline", label: string }> = {
      scheduled: { variant: 'secondary', label: 'Scheduled' },
      in_progress: { variant: 'default', label: 'In Progress' },
      completed: { variant: 'outline', label: 'Completed' },
      cancelled: { variant: 'destructive', label: 'Cancelled' },
    };

    const config = variants[status] || variants.scheduled;
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Meetings</h2>
          <p className="text-muted-foreground">Schedule and manage video meetings with your leads</p>
        </div>
        <Button onClick={() => setShowScheduleDialog(true)} className="gap-2">
          <Plus className="h-4 w-4" />
          Schedule Meeting
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Meetings</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{meetings.length}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Scheduled</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {meetings.filter(m => m.status === 'scheduled').length}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Completed</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {meetings.filter(m => m.status === 'completed').length}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">In Progress</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {meetings.filter(m => m.status === 'in_progress').length}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2">
        <Button
          variant={filterStatus === 'all' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setFilterStatus('all')}
        >
          All
        </Button>
        <Button
          variant={filterStatus === 'scheduled' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setFilterStatus('scheduled')}
        >
          Scheduled
        </Button>
        <Button
          variant={filterStatus === 'in_progress' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setFilterStatus('in_progress')}
        >
          In Progress
        </Button>
        <Button
          variant={filterStatus === 'completed' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setFilterStatus('completed')}
        >
          Completed
        </Button>
      </div>

      {/* Meetings Table */}
      <Card>
        <CardHeader>
          <CardTitle>Meetings List</CardTitle>
          <CardDescription>
            Click on a meeting to view details or join the video call
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : meetings.length === 0 ? (
            <div className="text-center py-12">
              <Video className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground mb-4">No meetings yet</p>
              <Button onClick={() => setShowScheduleDialog(true)} variant="outline" className="gap-2">
                <Plus className="h-4 w-4" />
                Schedule Your First Meeting
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Meeting</TableHead>
                  <TableHead>Company / Contact</TableHead>
                  <TableHead>Scheduled</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {meetings.map((meeting) => (
                  <TableRow key={meeting.id}>
                    <TableCell>
                      <div>
                        <div className="font-medium">{meeting.title}</div>
                        <div className="text-sm text-muted-foreground">
                          By {meeting.users?.full_name || 'Unknown'}
                        </div>
                      </div>
                    </TableCell>

                    <TableCell>
                      {meeting.companies && (
                        <div className="flex items-center gap-2">
                          <Building2 className="h-4 w-4 text-muted-foreground" />
                          <span>{meeting.companies.name}</span>
                        </div>
                      )}
                      {meeting.contacts && (
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <User className="h-3 w-3" />
                          <span>{meeting.contacts.full_name}</span>
                        </div>
                      )}
                      {!meeting.companies && !meeting.contacts && (
                        <span className="text-muted-foreground">No lead assigned</span>
                      )}
                    </TableCell>

                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm">
                          {formatDistanceToNow(new Date(meeting.scheduled_time), { addSuffix: true })}
                        </span>
                      </div>
                    </TableCell>

                    <TableCell>{getStatusBadge(meeting.status)}</TableCell>

                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleJoinMeeting(meeting)}
                          className="gap-2"
                        >
                          <Video className="h-3 w-3" />
                          Join
                        </Button>

                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleCopyLink(meeting.meeting_url, meeting.id)}
                          title="Copy meeting link"
                        >
                          {copiedId === meeting.id ? (
                            <Check className="h-4 w-4 text-green-600" />
                          ) : (
                            <Copy className="h-4 w-4" />
                          )}
                        </Button>

                        {meeting.contacts && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleSendViaWhatsApp(meeting)}
                            title="Send via WhatsApp"
                          >
                            <MessageCircle className="h-4 w-4" />
                          </Button>
                        )}

                        {meeting.status === 'completed' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleViewTranscript(meeting)}
                            title="View transcript"
                          >
                            <FileText className="h-4 w-4" />
                          </Button>
                        )}

                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteMeeting(meeting.id)}
                          title="Delete meeting"
                        >
                          <Trash2 className="h-4 w-4 text-red-600" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Dialogs */}
      <ScheduleMeetingDialog
        open={showScheduleDialog}
        onOpenChange={setShowScheduleDialog}
        companies={companies}
        onMeetingCreated={fetchMeetings}
      />

      <MeetingRoom
        meeting={selectedMeeting}
        open={showMeetingRoom}
        onOpenChange={setShowMeetingRoom}
        onMeetingEnd={fetchMeetings}
      />

      <MeetingTranscriptViewer
        meeting={selectedMeeting}
        open={showTranscript}
        onOpenChange={setShowTranscript}
      />
    </div>
  );
}
