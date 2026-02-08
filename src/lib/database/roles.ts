import { supabase } from './supabase';
import type { Role } from '@/types';

export async function getAllRoles(): Promise<Role[]> {
  const { data, error } = await supabase
    .from('roles')
    .select('*')
    .order('name');

  if (error) {
    console.error('Error fetching roles:', error);
    return [];
  }
  return data as Role[];
}

export async function getRoleById(id: string): Promise<Role | null> {
  const { data, error } = await supabase
    .from('roles')
    .select('*')
    .eq('id', id)
    .single();

  if (error) return null;
  return data as Role;
}

export async function createRole(role: Omit<Role, 'id' | 'created_at'>): Promise<Role> {
  const { data, error } = await supabase
    .from('roles')
    .insert(role)
    .select()
    .single();

  if (error) {
    console.error('Error creating role:', error);
    throw new Error(`Failed to create role: ${error.message}`);
  }
  return data as Role;
}

export async function updateRole(id: string, updates: Partial<Role>): Promise<Role> {
  // First check if the role exists
  const existingRole = await getRoleById(id);

  if (!existingRole) {
    throw new Error('Role not found');
  }

  const { data, error } = await supabase
    .from('roles')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating role:', error);
    throw new Error(`Failed to update role: ${error.message}`);
  }

  if (!data) {
    throw new Error('Role not found');
  }

  return data as Role;
}

export async function deleteRole(id: string): Promise<void> {
  // Check if it's a system role
  const role = await getRoleById(id);
  if (role?.is_system_role) {
    throw new Error('Cannot delete system roles');
  }

  // Check if any users are assigned to this role
  const { data: users } = await supabase
    .from('users')
    .select('id')
    .eq('role_id', id)
    .limit(1);

  if (users && users.length > 0) {
    throw new Error('Cannot delete role with assigned users');
  }

  const { error } = await supabase
    .from('roles')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting role:', error);
    throw new Error(`Failed to delete role: ${error.message}`);
  }
}
