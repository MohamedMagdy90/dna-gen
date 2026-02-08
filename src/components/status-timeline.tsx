'use client';

import { useEffect, useState, useCallback } from 'react';
import { StatusBadge } from './status-badge';
import { formatDistanceToNow } from 'date-fns';
import { Clock, User, MessageSquare, ArrowRight } from 'lucide-react';
import { LeadStatus } from '@/types';

interface StatusHistoryEntry {
  id: string;
  company_id: string;
  user_id: string;
  user_name: string;
  old_status: LeadStatus | null;
  new_status: LeadStatus;
  notes: string | null;
  created_at: string;
}

interface StatusTimelineProps {
  companyId: string;
  refreshTrigger?: number;
}

export function StatusTimeline({ companyId, refreshTrigger }: StatusTimelineProps) {
  const [history, setHistory] = useState<StatusHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchHistory = useCallback(async () => {
    try {
      const response = await fetch(`/api/companies/${companyId}/status`);
      if (response.ok) {
        const data = await response.json();
        setHistory(data.history || []);
      }
    } catch (error) {
      console.error('Error fetching status history:', error);
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory, refreshTrigger]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (history.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <Clock className="w-12 h-12 mx-auto mb-3 opacity-50" />
        <p className="text-sm">No status changes yet</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {history.map((entry, index) => (
        <div key={entry.id} className="relative">
          {/* Timeline line */}
          {index < history.length - 1 && (
            <div className="absolute left-4 top-10 bottom-0 w-0.5 bg-border" />
          )}

          {/* Timeline entry */}
          <div className="flex gap-4">
            {/* Timeline dot */}
            <div className="relative flex-shrink-0">
              <div className="w-8 h-8 rounded-full bg-primary/10 border-2 border-primary flex items-center justify-center">
                <Clock className="w-4 h-4 text-primary" />
              </div>
            </div>

            {/* Content */}
            <div className="flex-1 pb-6">
              <div className="bg-muted/50 rounded-lg p-4 border">
                {/* Header */}
                <div className="flex items-center gap-2 mb-2">
                  <User className="w-3.5 h-3.5 text-muted-foreground" />
                  <span className="font-medium text-sm">{entry.user_name}</span>
                  <span className="text-xs text-muted-foreground">
                    {formatDistanceToNow(new Date(entry.created_at), { addSuffix: true })}
                  </span>
                </div>

                {/* Status change */}
                <div className="flex items-center gap-2 mb-3">
                  {entry.old_status && (
                    <>
                      <StatusBadge status={entry.old_status} className="text-xs" />
                      <ArrowRight className="w-4 h-4 text-muted-foreground" />
                    </>
                  )}
                  <StatusBadge status={entry.new_status} className="text-xs" />
                </div>

                {/* Notes */}
                {entry.notes && (
                  <div className="mt-3 pt-3 border-t">
                    <div className="flex items-start gap-2">
                      <MessageSquare className="w-4 h-4 text-muted-foreground mt-0.5" />
                      <p className="text-sm text-muted-foreground italic">{entry.notes}</p>
                    </div>
                  </div>
                )}

                {/* Timestamp */}
                <div className="mt-2 text-xs text-muted-foreground">
                  {new Date(entry.created_at).toLocaleString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
