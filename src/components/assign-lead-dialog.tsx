'use client';

import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Users, Loader2 } from 'lucide-react';
import type { CompanyWithContacts } from '@/types';

interface User {
  id: string;
  full_name: string;
  email: string;
  role: string;
  is_active: boolean;
}

interface AssignLeadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  company: CompanyWithContacts | null;
  onAssignSuccess: () => void;
}

export function AssignLeadDialog({ open, onOpenChange, company, onAssignSuccess }: AssignLeadDialogProps) {
  const [users, setUsers] = useState<User[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [fetchingUsers, setFetchingUsers] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch users when dialog opens
  useEffect(() => {
    if (open) {
      setFetchingUsers(true);
      setError(null);
      setNotes('');
      setSelectedUserId('');

      fetch('/api/users')
        .then(res => {
          if (!res.ok) {
            throw new Error('Failed to fetch users');
          }
          return res.json();
        })
        .then(data => {
          if (data.error) {
            setError(data.error);
            return;
          }

          if (data.users && Array.isArray(data.users)) {
            // Filter only active users
            const activeUsers = data.users.filter((u: User) => u.is_active);
            setUsers(activeUsers);
          }
        })
        .catch(err => {
          console.error('Error fetching users:', err);
          setError('Failed to load users. Please check your permissions.');
        })
        .finally(() => setFetchingUsers(false));
    }
  }, [open]);

  const handleAssign = async () => {
    if (!company || !selectedUserId) return;

    setLoading(true);
    setError(null);

    try {
      let userId = selectedUserId;
      let userName = 'Unassigned';

      // If not unassigning, get the user's name
      if (selectedUserId !== 'unassigned') {
        const selectedUser = users.find(u => u.id === selectedUserId);
        if (selectedUser) {
          userName = selectedUser.full_name;
        }
      } else {
        // Set to null for unassignment
        userId = '';
      }

      const response = await fetch(`/api/companies/${company.id}/assign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: userId || null,
          userName: userName,
          notes: notes || undefined,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to assign lead');
      }

      onAssignSuccess();
      onOpenChange(false);
    } catch (err) {
      console.error('Assignment error:', err);
      setError(err instanceof Error ? err.message : 'Failed to assign lead');
    } finally {
      setLoading(false);
    }
  };

  if (!company) return null;

  const currentOwner = company.assigned_to_user_name || 'Unassigned';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="w-5 h-5" />
            Transfer Lead Ownership
          </DialogTitle>
          <DialogDescription>
            Assign this lead to a team member or mark as unassigned
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Company Info */}
          <div className="p-3 bg-muted rounded-lg">
            <p className="text-sm font-medium">{company.name}</p>
            <p className="text-xs text-muted-foreground mt-1">
              Current Owner: <span className="font-medium">{currentOwner}</span>
            </p>
          </div>

          {/* Error Message */}
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* User Selection */}
          <div className="space-y-2">
            <Label htmlFor="user-select">Assign to User</Label>
            {fetchingUsers ? (
              <div className="flex items-center gap-2 p-3 border rounded-md">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span className="text-sm text-muted-foreground">Loading users...</span>
              </div>
            ) : (
              <Select value={selectedUserId} onValueChange={setSelectedUserId}>
                <SelectTrigger id="user-select">
                  <SelectValue placeholder="Select a user or unassign" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="unassigned">
                    <span className="text-muted-foreground">Unassigned (No Owner)</span>
                  </SelectItem>
                  {users.map(user => (
                    <SelectItem key={user.id} value={user.id}>
                      {user.full_name} ({user.email})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          {/* Notes (Optional) */}
          <div className="space-y-2">
            <Label htmlFor="notes">Transfer Notes (Optional)</Label>
            <Textarea
              id="notes"
              placeholder="Add a reason for this transfer..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
            />
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-2 justify-end">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button
            onClick={handleAssign}
            disabled={loading || !selectedUserId || fetchingUsers}
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Assigning...
              </>
            ) : (
              <>
                {selectedUserId === 'unassigned' ? 'Unassign Lead' : 'Assign Lead'}
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
