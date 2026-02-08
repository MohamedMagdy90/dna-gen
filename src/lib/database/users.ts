import { supabase } from './supabase';
import type { User, UserWithRole } from '@/types';

export async function getUserByEmail(email: string): Promise<UserWithRole | null> {
  const { data, error } = await supabase
    .from('users')
    .select(`
      *,
      role_data:roles!role_id (*)
    `)
    .eq('email', email)
    .eq('is_active', true)
    .single();

  if (error) return null;
  return data as UserWithRole;
}

export async function getUserById(id: string): Promise<UserWithRole | null> {
  const { data, error } = await supabase
    .from('users')
    .select(`
      *,
      role_data:roles!role_id (*)
    `)
    .eq('id', id)
    .eq('is_active', true)
    .single();

  if (error) return null;
  return data as UserWithRole;
}

export async function getAllUsers(): Promise<UserWithRole[]> {
  const { data, error } = await supabase
    .from('users')
    .select(`
      *,
      role_data:roles!role_id (*)
    `)
    .order('full_name');

  if (error) {
    console.error('Error fetching users:', error);
    return [];
  }
  return data as UserWithRole[];
}

export async function getActiveUsers(): Promise<User[]> {
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('is_active', true)
    .order('full_name');

  if (error) {
    console.error('Error fetching active users:', error);
    return [];
  }
  return data as User[];
}

export async function createUser(user: Omit<User, 'id' | 'created_at' | 'last_login'>): Promise<User> {
  const { data, error } = await supabase
    .from('users')
    .insert(user)
    .select()
    .single();

  if (error) {
    console.error('Error creating user:', error);
    throw new Error(`Failed to create user: ${error.message}`);
  }
  return data as User;
}

export async function updateUser(id: string, updates: Partial<User>): Promise<UserWithRole> {
  // Remove fields that don't exist in the database table
  const { updated_at, ...cleanUpdates } = updates as Partial<User> & { updated_at?: string };

  // First, perform the update
  const { error: updateError } = await supabase
    .from('users')
    .update(cleanUpdates)
    .eq('id', id);

  if (updateError) {
    console.error('Error updating user:', updateError);
    throw new Error(`Failed to update user: ${updateError.message}`);
  }

  // Then fetch the updated user with role data
  const { data, error: fetchError } = await supabase
    .from('users')
    .select(`
      *,
      role_data:roles!role_id (*)
    `)
    .eq('id', id)
    .single();

  if (fetchError || !data) {
    console.error('Error fetching updated user:', fetchError);
    throw new Error(`Failed to fetch updated user: ${fetchError?.message}`);
  }

  return data as UserWithRole;
}

export async function updateLastLogin(userId: string): Promise<void> {
  await supabase
    .from('users')
    .update({ last_login: new Date().toISOString() })
    .eq('id', userId);
}

export async function deleteUser(id: string): Promise<void> {
  const { error } = await supabase
    .from('users')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting user:', error);
    throw new Error(`Failed to delete user: ${error.message}`);
  }
}
