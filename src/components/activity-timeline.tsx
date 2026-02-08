'use client';

import { useEffect, useState, useCallback } from 'react';
import { StatusBadge } from './status-badge';
import { formatDistanceToNow } from 'date-fns';
import {
  Clock, User, MessageSquare, Mail, MessageCircle,
  UserCog, Target, Calendar, Edit, FileText, CheckCircle
} from 'lucide-react';
import type { LeadStatus } from '@/types';

interface ActivityEntry {
  id: string;
  company_id: string;
  user_id: string | null;
  user_name: string;
  activity_type: string;
  title: string;
  description: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

interface ActivityTimelineProps {
  companyId: string;
  refreshTrigger?: number;
}

const activityConfig = {
  lead_created: {
    icon: FileText,
    color: 'text-blue-500',
    bgColor: 'bg-blue-100 dark:bg-blue-900',
  },
  lead_edited: {
    icon: Edit,
    color: 'text-orange-500',
    bgColor: 'bg-orange-100 dark:bg-orange-900',
  },
  lead_assigned: {
    icon: UserCog,
    color: 'text-green-500',
    bgColor: 'bg-green-100 dark:bg-green-900',
  },
  lead_transferred: {
    icon: UserCog,
    color: 'text-purple-500',
    bgColor: 'bg-purple-100 dark:bg-purple-900',
  },
  status_changed: {
    icon: Target,
    color: 'text-indigo-500',
    bgColor: 'bg-indigo-100 dark:bg-indigo-900',
  },
  email_sent: {
    icon: Mail,
    color: 'text-blue-600',
    bgColor: 'bg-blue-100 dark:bg-blue-900',
  },
  whatsapp_sent: {
    icon: MessageCircle,
    color: 'text-green-600',
    bgColor: 'bg-green-100 dark:bg-green-900',
  },
  meeting_scheduled: {
    icon: Calendar,
    color: 'text-pink-500',
    bgColor: 'bg-pink-100 dark:bg-pink-900',
  },
  meeting_completed: {
    icon: CheckCircle,
    color: 'text-teal-500',
    bgColor: 'bg-teal-100 dark:bg-teal-900',
  },
  note_added: {
    icon: MessageSquare,
    color: 'text-gray-500',
    bgColor: 'bg-gray-100 dark:bg-gray-900',
  },
  contact_enriched: {
    icon: User,
    color: 'text-cyan-500',
    bgColor: 'bg-cyan-100 dark:bg-cyan-900',
  },
};

export function ActivityTimeline({ companyId, refreshTrigger }: ActivityTimelineProps) {
  const [activities, setActivities] = useState<ActivityEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchActivities = useCallback(async () => {
    try {
      const response = await fetch(`/api/companies/${companyId}/activities`);
      if (response.ok) {
        const data = await response.json();
        setActivities(data.activities || []);
      }
    } catch (error) {
      console.error('Error fetching activities:', error);
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  useEffect(() => {
    fetchActivities();
  }, [fetchActivities, refreshTrigger]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (activities.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <Clock className="w-12 h-12 mx-auto mb-3 opacity-50" />
        <p className="text-sm">No activity yet</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {activities.map((activity, index) => {
        const config = activityConfig[activity.activity_type as keyof typeof activityConfig] || activityConfig.note_added;
        const Icon = config.icon;

        return (
          <div key={activity.id} className="relative">
            {/* Timeline line */}
            {index < activities.length - 1 && (
              <div className="absolute left-4 top-10 bottom-0 w-0.5 bg-border" />
            )}

            {/* Timeline entry */}
            <div className="flex gap-4">
              {/* Timeline dot */}
              <div className="relative flex-shrink-0">
                <div className={`w-8 h-8 rounded-full ${config.bgColor} border-2 border-primary flex items-center justify-center`}>
                  <Icon className={`w-4 h-4 ${config.color}`} />
                </div>
              </div>

              {/* Content */}
              <div className="flex-1 pb-6">
                <div className="bg-muted/50 rounded-lg p-4 border hover:border-primary/50 transition-colors">
                  {/* Header */}
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex-1">
                      <h4 className="font-semibold text-sm">{activity.title}</h4>
                      <div className="flex items-center gap-2 mt-1">
                        <User className="w-3 h-3 text-muted-foreground" />
                        <span className="text-xs text-muted-foreground">{activity.user_name}</span>
                        <span className="text-xs text-muted-foreground">•</span>
                        <span className="text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(activity.created_at), { addSuffix: true })}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Description */}
                  {activity.description && (
                    <p className="text-sm text-muted-foreground mt-2">{activity.description}</p>
                  )}

                  {/* Status change metadata */}
                  {activity.activity_type === 'status_changed' && activity.metadata && (
                    <div className="flex items-center gap-2 mt-3">
                      {activity.metadata.old_status && (
                        <>
                          <StatusBadge status={activity.metadata.old_status as LeadStatus} className="text-xs" />
                          <span className="text-muted-foreground">→</span>
                        </>
                      )}
                      <StatusBadge status={activity.metadata.new_status as LeadStatus} className="text-xs" />
                    </div>
                  )}

                  {/* Email metadata */}
                  {activity.activity_type === 'email_sent' && activity.metadata && (
                    <div className="mt-3 pt-3 border-t">
                      <div className="flex items-start gap-2">
                        <Mail className="w-4 h-4 text-muted-foreground mt-0.5" />
                        <div className="text-xs text-muted-foreground">
                          <div><strong>To:</strong> {String(activity.metadata.contact_email || '')}</div>
                          <div><strong>Subject:</strong> {String(activity.metadata.subject || '')}</div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* WhatsApp metadata */}
                  {activity.activity_type === 'whatsapp_sent' && activity.metadata && (
                    <div className="mt-3 pt-3 border-t">
                      <div className="flex items-start gap-2">
                        <MessageCircle className="w-4 h-4 text-muted-foreground mt-0.5" />
                        <div className="text-xs text-muted-foreground">
                          <div><strong>To:</strong> {String(activity.metadata.contact_phone || '')}</div>
                          {activity.metadata.message_preview && (
                            <div className="mt-1 italic">"{String(activity.metadata.message_preview)}..."</div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Timestamp */}
                  <div className="mt-2 text-xs text-muted-foreground">
                    {new Date(activity.created_at).toLocaleString('en-US', {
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
        );
      })}
    </div>
  );
}
