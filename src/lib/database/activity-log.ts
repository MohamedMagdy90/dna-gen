import { createServerClient } from './supabase';

export type ActivityType =
  | 'lead_created'
  | 'lead_edited'
  | 'lead_assigned'
  | 'lead_transferred'
  | 'status_changed'
  | 'email_sent'
  | 'whatsapp_sent'
  | 'meeting_scheduled'
  | 'meeting_completed'
  | 'note_added'
  | 'contact_enriched'
  | 'reminder_created'
  | 'reminder_completed'
  | 'reminder_snoozed'
  | 'reminder_dismissed';

interface LogActivityParams {
  companyId: string;
  userId: string;
  userName: string;
  activityType: ActivityType;
  title: string;
  description?: string;
  metadata?: Record<string, unknown>;
}

export async function logActivity({
  companyId,
  userId,
  userName,
  activityType,
  title,
  description,
  metadata,
}: LogActivityParams) {
  const supabase = createServerClient();

  const { error } = await supabase.from('activity_log').insert({
    company_id: companyId,
    user_id: userId,
    user_name: userName,
    activity_type: activityType,
    title,
    description: description || null,
    metadata: metadata || null,
  });

  if (error) {
    console.error('Error logging activity:', error);
  }
}

export async function getActivityLog(companyId: string) {
  const supabase = createServerClient();

  const { data, error } = await supabase
    .from('activity_log')
    .select('*')
    .eq('company_id', companyId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching activity log:', error);
    return [];
  }

  return data || [];
}
