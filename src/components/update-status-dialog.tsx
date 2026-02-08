'use client';

import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { LeadStatus } from '@/types';
import { StatusBadge } from './status-badge';
import { Loader2, DollarSign, AlertTriangle, CheckCircle2 } from 'lucide-react';

interface UpdateStatusDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  companyId: string;
  companyName: string;
  currentStatus?: LeadStatus;
  onStatusUpdated: () => void;
}

const statusOptions: LeadStatus[] = ['new', 'contacted', 'qualified', 'proposal', 'won', 'lost'];

export function UpdateStatusDialog({
  open,
  onOpenChange,
  companyId,
  companyName,
  currentStatus,
  onStatusUpdated,
}: UpdateStatusDialogProps) {
  const [selectedStatus, setSelectedStatus] = useState<LeadStatus>(currentStatus || 'new');
  const [notes, setNotes] = useState('');
  const [dealValue, setDealValue] = useState('');
  const [proposalValue, setProposalValue] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const handleUpdateStatus = async () => {
    if (selectedStatus === currentStatus && !notes && !dealValue && !proposalValue) {
      setError('Please select a different status or add notes');
      return;
    }

    // Validate deal value if status is "won"
    if (selectedStatus === 'won') {
      if (!dealValue || dealValue.trim() === '') {
        setError('Deal Value is required when marking a lead as Won');
        return;
      }
      const numericValue = parseFloat(dealValue);
      if (isNaN(numericValue) || numericValue <= 0) {
        setError('Please enter a valid deal value greater than 0');
        return;
      }
    }

    // Validate proposal value if status is "proposal"
    if (selectedStatus === 'proposal') {
      if (!proposalValue || proposalValue.trim() === '') {
        setError('Proposal Value is required when marking a lead as Proposal');
        return;
      }
      const numericValue = parseFloat(proposalValue);
      if (isNaN(numericValue) || numericValue <= 0) {
        setError('Please enter a valid proposal value greater than 0');
        return;
      }
    }

    setIsUpdating(true);
    setError('');

    try {
      const requestBody: {
        status: LeadStatus;
        notes: string;
        deal_value?: number;
        proposal_value?: number;
      } = {
        status: selectedStatus,
        notes,
      };

      // Include deal_value if status is "won"
      if (selectedStatus === 'won' && dealValue) {
        requestBody.deal_value = parseFloat(dealValue);
      }

      // Include proposal_value if status is "proposal"
      if (selectedStatus === 'proposal' && proposalValue) {
        requestBody.proposal_value = parseFloat(proposalValue);
      }

      const response = await fetch(`/api/companies/${companyId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to update status');
      }

      // Show success message if deal value or proposal value was cleared
      if ((data.deal_value_cleared || data.proposal_value_cleared) && data.message) {
        setSuccessMessage(data.message);
        setTimeout(() => {
          setSuccessMessage('');
          onStatusUpdated();
          onOpenChange(false);
          setNotes('');
          setDealValue('');
          setProposalValue('');
        }, 3000); // Show message for 3 seconds
      } else {
        onStatusUpdated();
        onOpenChange(false);
        setNotes('');
        setDealValue('');
        setProposalValue('');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status');
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Update Lead Status</DialogTitle>
          <DialogDescription>
            Update the status for <strong>{companyName}</strong>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label>Current Status</Label>
            <div>
              <StatusBadge status={currentStatus} />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="status">New Status</Label>
            <Select value={selectedStatus} onValueChange={(value) => setSelectedStatus(value as LeadStatus)}>
              <SelectTrigger id="status">
                <SelectValue placeholder="Select status" />
              </SelectTrigger>
              <SelectContent>
                {statusOptions.map((status) => (
                  <SelectItem key={status} value={status}>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={status} />
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Warning when changing FROM "won" to another status */}
          {currentStatus === 'won' && selectedStatus !== 'won' && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                <strong>Warning:</strong> Changing status from Won will permanently delete the deal value from the database.
              </AlertDescription>
            </Alert>
          )}

          {/* Warning when changing FROM "proposal" to another status */}
          {currentStatus === 'proposal' && selectedStatus !== 'proposal' && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                <strong>Warning:</strong> Changing status from Proposal will permanently delete the proposal value from the database.
              </AlertDescription>
            </Alert>
          )}

          {selectedStatus === 'proposal' && (
            <div className="space-y-2">
              <Label htmlFor="proposalValue" className="text-red-600 dark:text-red-400">
                Proposal Value (Required) *
              </Label>
              <div className="relative">
                <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="proposalValue"
                  type="number"
                  placeholder="Enter proposal value (e.g., 50000)"
                  value={proposalValue}
                  onChange={(e) => setProposalValue(e.target.value)}
                  className="pl-9"
                  min="0"
                  step="0.01"
                  required
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Enter the total value of this proposal in your local currency
              </p>
            </div>
          )}

          {selectedStatus === 'won' && (
            <div className="space-y-2">
              <Label htmlFor="dealValue" className="text-red-600 dark:text-red-400">
                Deal Value (Required) *
              </Label>
              <div className="relative">
                <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="dealValue"
                  type="number"
                  placeholder="Enter deal value (e.g., 50000)"
                  value={dealValue}
                  onChange={(e) => setDealValue(e.target.value)}
                  className="pl-9"
                  min="0"
                  step="0.01"
                  required
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Enter the total value of this won deal in your local currency
              </p>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="notes">Notes (Optional)</Label>
            <Textarea
              id="notes"
              placeholder="Add any notes about this status change..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={4}
            />
          </div>

          {error && (
            <div className="text-sm text-red-500 bg-red-50 dark:bg-red-950 p-3 rounded-md">
              {error}
            </div>
          )}

          {successMessage && (
            <Alert>
              <CheckCircle2 className="h-4 w-4 text-green-600" />
              <AlertDescription className="text-green-600 dark:text-green-400">
                {successMessage}
              </AlertDescription>
            </Alert>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isUpdating}>
            Cancel
          </Button>
          <Button onClick={handleUpdateStatus} disabled={isUpdating}>
            {isUpdating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Update Status
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
