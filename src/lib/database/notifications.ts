import { createServerClient } from './supabase';

export type NotificationType = 'reminder_due' | 'reminder_overdue' | 'lead_assigned' | 'lead_transferred' | 'status_changed' | 'meeting_reminder';

export interface Notification {
  id: string;
  user_id: string;
  reminder_id: string | null;
  type: NotificationType;
  title: string;
  message: string;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
  metadata?: {
    company_id?: string;
    company_name?: string;
    [key: string]: unknown;
  } | null;
}

export interface CreateNotificationParams {
  userId: string;
  reminderId?: string;
  type: NotificationType;
  title: string;
  message: string;
  metadata?: Record<string, unknown>;
}

export async function createNotification(params: CreateNotificationParams): Promise<Notification | null> {
  const supabase = createServerClient();

  const { data, error } = await supabase
    .from('notifications')
    .insert({
      user_id: params.userId,
      reminder_id: params.reminderId || null,
      type: params.type,
      title: params.title,
      message: params.message,
      metadata: params.metadata || null,
      is_read: false,
    })
    .select()
    .single();

  if (error) {
    console.error('Error creating notification:', error);
    return null;
  }

  return data;
}

export async function getUserNotifications(userId: string, unreadOnly = false) {
  const supabase = createServerClient();

  let query = supabase
    .from('notifications')
    .select('*')
    .eq('user_id', userId);

  if (unreadOnly) {
    query = query.eq('is_read', false);
  }

  const { data, error } = await query.order('created_at', { ascending: false }).limit(50);

  if (error) {
    console.error('Error fetching notifications:', error);
    return [];
  }

  return data || [];
}

export async function markNotificationAsRead(id: string) {
  const supabase = createServerClient();

  const { data, error } = await supabase
    .from('notifications')
    .update({
      is_read: true,
      read_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error marking notification as read:', error);
    return null;
  }

  return data;
}

export async function markAllNotificationsAsRead(userId: string) {
  const supabase = createServerClient();

  const { error } = await supabase
    .from('notifications')
    .update({
      is_read: true,
      read_at: new Date().toISOString(),
    })
    .eq('user_id', userId)
    .eq('is_read', false);

  if (error) {
    console.error('Error marking all notifications as read:', error);
    return false;
  }

  return true;
}

export async function getUnreadCount(userId: string): Promise<number> {
  const supabase = createServerClient();

  const { count, error } = await supabase
    .from('notifications')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('is_read', false);

  if (error) {
    console.error('Error fetching unread count:', error);
    return 0;
  }

  return count || 0;
}
