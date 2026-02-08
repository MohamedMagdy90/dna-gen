import { createServerClient } from './supabase';

export type ReminderPriority = 'low' | 'medium' | 'high' | 'urgent';
export type ReminderStatus = 'pending' | 'completed' | 'dismissed' | 'snoozed';

export interface Reminder {
  id: string;
  company_id: string;
  user_id: string;
  created_by_id: string;
  created_by_name: string;
  title: string;
  description: string | null;
  reminder_date: string;
  reminder_time: string;
  priority: ReminderPriority;
  status: ReminderStatus;
  snoozed_until: string | null;
  completed_at: string | null;
  completed_by_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateReminderParams {
  companyId: string;
  userId: string;
  createdById: string;
  createdByName: string;
  title: string;
  description?: string;
  reminderDate: string;
  reminderTime: string;
  reminderDatetime?: string; // ISO string in user's timezone, will be stored as UTC
  priority?: ReminderPriority;
}

export async function createReminder(params: CreateReminderParams): Promise<Reminder | null> {
  const supabase = createServerClient();

  const { data, error} = await supabase
    .from('reminders')
    .insert({
      company_id: params.companyId,
      user_id: params.userId,
      created_by_id: params.createdById,
      created_by_name: params.createdByName,
      title: params.title,
      description: params.description || null,
      reminder_date: params.reminderDate,
      reminder_time: params.reminderTime,
      reminder_datetime: params.reminderDatetime || `${params.reminderDate}T${params.reminderTime}Z`,
      priority: params.priority || 'medium',
      status: 'pending',
    })
    .select()
    .single();

  if (error) {
    console.error('Error creating reminder:', error);
    return null;
  }

  return data;
}

export async function getReminders(userId: string, status?: ReminderStatus) {
  const supabase = createServerClient();

  let query = supabase
    .from('reminders')
    .select('*, companies(name)')
    .eq('user_id', userId);

  if (status) {
    query = query.eq('status', status);
  }

  const { data, error } = await query.order('reminder_date', { ascending: true });

  if (error) {
    console.error('Error fetching reminders:', error);
    return [];
  }

  return data || [];
}

export async function getCompanyReminders(companyId: string) {
  const supabase = createServerClient();

  const { data, error } = await supabase
    .from('reminders')
    .select('*')
    .eq('company_id', companyId)
    .order('reminder_date', { ascending: true });

  if (error) {
    console.error('Error fetching company reminders:', error);
    return [];
  }

  return data || [];
}

export async function updateReminder(
  id: string,
  updates: Partial<Omit<Reminder, 'id' | 'created_at' | 'updated_at'>>
) {
  const supabase = createServerClient();

  const { data, error } = await supabase
    .from('reminders')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating reminder:', error);
    return null;
  }

  return data;
}

export async function deleteReminder(id: string) {
  const supabase = createServerClient();

  const { error } = await supabase.from('reminders').delete().eq('id', id);

  if (error) {
    console.error('Error deleting reminder:', error);
    return false;
  }

  return true;
}

export async function getDueReminders() {
  const supabase = createServerClient();
  const now = new Date();
  const currentDate = now.toISOString().split('T')[0];
  const currentTime = now.toTimeString().split(' ')[0];

  const { data, error } = await supabase
    .from('reminders')
    .select('*')
    .eq('status', 'pending')
    .or(`reminder_date.lt.${currentDate},and(reminder_date.eq.${currentDate},reminder_time.lte.${currentTime})`);

  if (error) {
    console.error('Error fetching due reminders:', error);
    return [];
  }

  return data || [];
}
