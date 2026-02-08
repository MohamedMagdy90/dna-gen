'use client';

import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Calendar, Clock, Building2, User, MessageCircle, Check, ChevronsUpDown, Languages } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { CompanyWithContacts } from '@/types';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

interface ScheduleMeetingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  companies: CompanyWithContacts[];
  onMeetingCreated: () => void;
  preSelectedCompany?: CompanyWithContacts;
}

export function ScheduleMeetingDialog({
  open,
  onOpenChange,
  companies,
  onMeetingCreated,
  preSelectedCompany
}: ScheduleMeetingDialogProps) {
  const [title, setTitle] = useState('');
  const [selectedCompanyId, setSelectedCompanyId] = useState('');
  const [selectedContactId, setSelectedContactId] = useState('');
  const [scheduledDate, setScheduledDate] = useState('');
  const [scheduledTime, setScheduledTime] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openCompanyCombobox, setOpenCompanyCombobox] = useState(false);
  const [openContactCombobox, setOpenContactCombobox] = useState(false);
  const [transcriptionLanguage, setTranscriptionLanguage] = useState('en-US');

  // Get contacts for selected company
  const selectedCompany = companies.find(c => c.id === selectedCompanyId);
  const contacts = selectedCompany?.contacts || [];

  // Pre-select company if provided
  useEffect(() => {
    if (preSelectedCompany && open) {
      setSelectedCompanyId(preSelectedCompany.id);
      if (preSelectedCompany.contacts && preSelectedCompany.contacts.length > 0) {
        setSelectedContactId(preSelectedCompany.contacts[0].id);
      }
      setTitle(`Meeting with ${preSelectedCompany.name}`);
    }
  }, [preSelectedCompany, open]);

  // Reset form when dialog closes
  useEffect(() => {
    if (!open) {
      setTitle('');
      setSelectedCompanyId('');
      setSelectedContactId('');
      setScheduledDate('');
      setScheduledTime('');
      setNotes('');
      setError(null);
    }
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      // Combine date and time if provided
      let scheduledDateTime = null;
      if (scheduledDate && scheduledTime) {
        scheduledDateTime = new Date(`${scheduledDate}T${scheduledTime}`).toISOString();
      }

      const response = await fetch('/api/meetings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          company_id: selectedCompanyId || null,
          contact_id: selectedContactId || null,
          scheduled_time: scheduledDateTime,
          notes,
          transcription_enabled: true,
          transcription_language: transcriptionLanguage,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to create meeting');
      }

      onMeetingCreated();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create meeting');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Schedule Meeting</DialogTitle>
          <DialogDescription>
            Create a new video meeting with a lead. The meeting link will be generated automatically.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit}>
          <div className="space-y-4 py-4">
            {error && (
              <div className="bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 p-3 rounded-md text-sm">
                {error}
              </div>
            )}

            {/* Title */}
            <div className="space-y-2">
              <Label htmlFor="title">Meeting Title *</Label>
              <Input
                id="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Product Demo with ABC Company"
                required
              />
            </div>

            {/* Company Selection */}
            <div className="space-y-2">
              <Label htmlFor="company">Company (Optional)</Label>
              <Popover open={openCompanyCombobox} onOpenChange={setOpenCompanyCombobox}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    role="combobox"
                    aria-expanded={openCompanyCombobox}
                    className="w-full justify-between"
                  >
                    <div className="flex items-center gap-2">
                      <Building2 className="h-4 w-4 text-gray-400" />
                      {selectedCompanyId
                        ? companies.find((c) => c.id === selectedCompanyId)?.name
                        : "Select a company..."}
                    </div>
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[400px] p-0">
                  <Command>
                    <CommandInput placeholder="Search companies..." />
                    <CommandList>
                      <CommandEmpty>No company found.</CommandEmpty>
                      <CommandGroup>
                        <CommandItem
                          value="none"
                          onSelect={() => {
                            setSelectedCompanyId('');
                            setSelectedContactId('');
                            setOpenCompanyCombobox(false);
                          }}
                        >
                          <Check
                            className={cn(
                              "mr-2 h-4 w-4",
                              !selectedCompanyId ? "opacity-100" : "opacity-0"
                            )}
                          />
                          None
                        </CommandItem>
                        {companies.map((company) => (
                          <CommandItem
                            key={company.id}
                            value={company.name}
                            onSelect={() => {
                              setSelectedCompanyId(company.id);
                              setSelectedContactId('');
                              setOpenCompanyCombobox(false);
                            }}
                          >
                            <Check
                              className={cn(
                                "mr-2 h-4 w-4",
                                selectedCompanyId === company.id ? "opacity-100" : "opacity-0"
                              )}
                            />
                            {company.name}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>

            {/* Contact Selection */}
            {selectedCompanyId && contacts.length > 0 && (
              <div className="space-y-2">
                <Label htmlFor="contact">Contact (Optional)</Label>
                <Popover open={openContactCombobox} onOpenChange={setOpenContactCombobox}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      aria-expanded={openContactCombobox}
                      className="w-full justify-between"
                    >
                      <div className="flex items-center gap-2">
                        <User className="h-4 w-4 text-gray-400" />
                        {selectedContactId
                          ? contacts.find((c) => c.id === selectedContactId)?.full_name
                          : "Select a contact..."}
                      </div>
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[400px] p-0">
                    <Command>
                      <CommandInput placeholder="Search contacts..." />
                      <CommandList>
                        <CommandEmpty>No contact found.</CommandEmpty>
                        <CommandGroup>
                          <CommandItem
                            value="none"
                            onSelect={() => {
                              setSelectedContactId('');
                              setOpenContactCombobox(false);
                            }}
                          >
                            <Check
                              className={cn(
                                "mr-2 h-4 w-4",
                                !selectedContactId ? "opacity-100" : "opacity-0"
                              )}
                            />
                            None
                          </CommandItem>
                          {contacts.map((contact) => (
                            <CommandItem
                              key={contact.id}
                              value={contact.full_name}
                              onSelect={() => {
                                setSelectedContactId(contact.id);
                                setOpenContactCombobox(false);
                              }}
                            >
                              <Check
                                className={cn(
                                  "mr-2 h-4 w-4",
                                  selectedContactId === contact.id ? "opacity-100" : "opacity-0"
                                )}
                              />
                              {contact.full_name} {contact.job_title && `- ${contact.job_title}`}
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>
            )}

            {/* Date and Time */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="date">Date (Optional)</Label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                  <Input
                    id="date"
                    type="date"
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="time">Time (Optional)</Label>
                <div className="relative">
                  <Clock className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                  <Input
                    id="time"
                    type="time"
                    value={scheduledTime}
                    onChange={(e) => setScheduledTime(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>
            </div>

            {/* Transcription Language */}
            <div className="space-y-2">
              <Label htmlFor="language">Transcription Language</Label>
              <div className="relative">
                <Languages className="absolute left-3 top-3 h-4 w-4 text-gray-400 z-10" />
                <Select value={transcriptionLanguage} onValueChange={setTranscriptionLanguage}>
                  <SelectTrigger className="pl-10">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="en-US">English (US)</SelectItem>
                    <SelectItem value="en-GB">English (UK)</SelectItem>
                    <SelectItem value="ar-SA">Arabic (Saudi Arabia)</SelectItem>
                    <SelectItem value="ar-AE">Arabic (UAE)</SelectItem>
                    <SelectItem value="ar-EG">Arabic (Egypt)</SelectItem>
                    <SelectItem value="ar-BH">Arabic (Bahrain)</SelectItem>
                    <SelectItem value="ar-KW">Arabic (Kuwait)</SelectItem>
                    <SelectItem value="ar-QA">Arabic (Qatar)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Notes */}
            <div className="space-y-2">
              <Label htmlFor="notes">Notes (Optional)</Label>
              <Textarea
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add any notes or agenda items for this meeting..."
                rows={3}
              />
            </div>

            <div className="bg-blue-50 dark:bg-blue-900/20 p-3 rounded-md text-sm text-blue-600 dark:text-blue-400">
              <MessageCircle className="inline h-4 w-4 mr-2" />
              After creating the meeting, you can copy the link and send it via WhatsApp to your lead.
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? 'Creating...' : 'Create Meeting'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
