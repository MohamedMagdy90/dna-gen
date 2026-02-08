'use client';

import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Mail, Phone, Linkedin, Globe, Building2, MapPin, DollarSign, Users, Briefcase, Code, Sparkles, Loader2, MessageCircle, Send, Facebook, Twitter, Instagram, UserCog, Bell, Clock, CheckCircle, XCircle } from 'lucide-react';
import { formatDistanceToNow, format } from 'date-fns';
import { WhatsAppMessageDialog } from '@/components/whatsapp-message-dialog';
import { EmailMessageDialog } from '@/components/email-message-dialog';
import { AssignLeadDialog } from '@/components/assign-lead-dialog';
import { StatusBadge } from '@/components/status-badge';
import { UpdateStatusDialog } from '@/components/update-status-dialog';
import { ActivityTimeline } from '@/components/activity-timeline';
import { CreateReminderDialog } from '@/components/create-reminder-dialog';
import type { CompanyWithContacts, Contact, AIResearch, UserSession } from '@/types';
import type { Reminder } from '@/lib/database/reminders';

interface CompanyDetailModalProps {
  company: CompanyWithContacts | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onContactEnriched?: () => void;
}

export function CompanyDetailModal({ company, open, onOpenChange, onContactEnriched }: CompanyDetailModalProps) {
  const [enrichingContactId, setEnrichingContactId] = useState<string | null>(null);
  const [enrichedContacts, setEnrichedContacts] = useState<Record<string, { email: string; phone: string; emailVerified: boolean; linkedin_url: string }>>({});
  const [phonePendingContacts, setPhonePendingContacts] = useState<Record<string, number>>({});
  const [recentlyEnrichedContacts, setRecentlyEnrichedContacts] = useState<Record<string, number>>({});
  const [whatsappContact, setWhatsappContact] = useState<Contact | null>(null);
  const [whatsappDialogOpen, setWhatsappDialogOpen] = useState(false);
  const [emailContact, setEmailContact] = useState<Contact | null>(null);
  const [emailDialogOpen, setEmailDialogOpen] = useState(false);

  // AI Research state
  const [aiResearch, setAiResearch] = useState<AIResearch | null>(null);
  const [aiResearching, setAiResearching] = useState(false);
  const [aiResearchError, setAiResearchError] = useState<string | null>(null);

  // Assignment state
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [userSession, setUserSession] = useState<UserSession | null>(null);

  // Status update state
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [timelineRefreshTrigger, setTimelineRefreshTrigger] = useState(0);

  // Reminder state
  const [reminderDialogOpen, setReminderDialogOpen] = useState(false);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [loadingReminders, setLoadingReminders] = useState(false);

  // Lead sources state
  const [leadSources, setLeadSources] = useState<Array<{ id: string; name: string }>>([]);

  // Fetch user session for permissions
  useEffect(() => {
    fetch('/api/auth/me')
      .then(res => res.json())
      .then(data => {
        if (data.user) {
          setUserSession(data.user);
        }
      })
      .catch(err => console.error('Error fetching user session:', err));
  }, []);

  // Fetch lead sources
  useEffect(() => {
    fetch('/api/lead-sources')
      .then(res => res.json())
      .then(data => {
        const mappedSources = (data || []).map((source: { id: string; name: string }) => ({
          id: source.id,
          name: source.name
        }));
        setLeadSources(mappedSources);
      })
      .catch(err => console.error('Error fetching lead sources:', err));
  }, []);

  // Auto-load existing AI research when modal opens
  useEffect(() => {
    // Reset research when modal closes or company changes
    if (!open) {
      setAiResearch(null);
      setAiResearchError(null);
      return;
    }

    if (open && company?.id) {
      // Reset state for new company
      setAiResearch(null);
      setAiResearchError(null);

      fetch(`/api/ai-research?companyId=${company.id}`)
        .then(res => res.json())
        .then(data => {
          if (data.research) {
            setAiResearch(data.research);
          }
        })
        .catch(err => console.error('Error loading AI research:', err));
    }
  }, [open, company?.id]);

  // Load reminders when modal opens
  useEffect(() => {
    if (!open || !company?.id) {
      setReminders([]);
      return;
    }

    setLoadingReminders(true);
    fetch(`/api/reminders?companyId=${company.id}`)
      .then(res => res.json())
      .then(data => {
        setReminders(data.reminders || []);
      })
      .catch(err => console.error('Error loading reminders:', err))
      .finally(() => setLoadingReminders(false));
  }, [open, company?.id]);

  if (!company) return null;

  const handleAiResearch = async () => {
    setAiResearching(true);
    setAiResearchError(null);

    try {
      // First check if research already exists
      const checkResponse = await fetch(`/api/ai-research?companyId=${company.id}`);
      const checkData = await checkResponse.json();

      if (checkData.research) {
        setAiResearch(checkData.research);
        setAiResearching(false);
        return;
      }

      // Perform new research
      const response = await fetch('/api/ai-research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyId: company.id,
          companyName: company.name,
          country: company.country,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to perform AI research');
      }

      setAiResearch(data.research);
    } catch (error) {
      console.error('AI Research error:', error);
      setAiResearchError(error instanceof Error ? error.message : 'Failed to perform AI research');
    } finally {
      setAiResearching(false);
    }
  };

  const handleEnrichContact = async (contactId: string) => {
    // Prevent double-enrichment: Check if this contact was enriched in the last 5 minutes
    const lastEnriched = recentlyEnrichedContacts[contactId];
    if (lastEnriched && Date.now() - lastEnriched < 300000) { // 5 minutes
      const minutesLeft = Math.ceil((300000 - (Date.now() - lastEnriched)) / 60000);
      alert(`This contact was recently enriched. Please wait ${minutesLeft} minute(s) before enriching again to avoid duplicate charges.`);
      return;
    }

    // Prevent double-click: If already enriching, ignore
    if (enrichingContactId === contactId) {
      return;
    }

    setEnrichingContactId(contactId);

    // Mark this contact as recently enriched immediately
    setRecentlyEnrichedContacts(prev => ({
      ...prev,
      [contactId]: Date.now()
    }));

    try {
      const response = await fetch('/api/enrich-contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contactId }),
      });

      const result = await response.json();

      if (result.success && result.contact) {
        // Store enriched data locally (immediate update for email & LinkedIn)
        setEnrichedContacts(prev => ({
          ...prev,
          [contactId]: {
            email: result.contact.email,
            phone: result.contact.phone,
            emailVerified: result.contact.email_verified,
            linkedin_url: result.contact.linkedin_url,
          }
        }));

        // If phone numbers are pending via webhook, start countdown
        if (result.phoneNumbersPending) {
          // Set timestamp for when enrichment was requested
          setPhonePendingContacts(prev => ({
            ...prev,
            [contactId]: Date.now()
          }));

          // Auto-refresh after 3 minutes to check for phone numbers
          setTimeout(() => {
            if (onContactEnriched) {
              onContactEnriched();
            }
          }, 180000); // 3 minutes
        }

        // Call callback to refresh parent data
        if (onContactEnriched) {
          onContactEnriched();
        }
      } else {
        alert(result.message || result.warning || 'Failed to enrich contact');
      }
    } catch (error) {
      console.error('Error enriching contact:', error);
      alert('Error enriching contact. Please try again.');
    } finally {
      setEnrichingContactId(null);
    }
  };

  const getScoreBadge = () => {
    if (company.lead_score >= 100) return <Badge variant="error">HOT</Badge>;
    if (company.lead_score >= 70) return <Badge variant="warning">WARM</Badge>;
    if (company.lead_score >= 40) return <Badge variant="info">POTENTIAL</Badge>;
    return <Badge variant="secondary">MONITOR</Badge>;
  };

  const getLeadSourceName = () => {
    if (!company.lead_source) return null;
    // First check if it's an ID
    const sourceById = leadSources.find(s => s.id === company.lead_source);
    if (sourceById) return sourceById.name;
    // Otherwise assume it's already a name (for backward compatibility)
    return company.lead_source;
  };

  const primaryContact = company.contacts?.find(c => c.is_decision_maker) || company.contacts?.[0];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto scrollable-content">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-2">
            <Building2 className="w-8 h-8 text-primary" />
            <DialogTitle className="text-2xl sm:text-3xl font-bold">{company.name}</DialogTitle>
          </div>
          <DialogDescription className="sr-only">
            View detailed information about {company.name} including contacts, company details, and lead score
          </DialogDescription>

          {/* Lead Score */}
          <div className="flex flex-wrap items-center gap-3 sm:gap-4 mt-4">
            {getScoreBadge()}
            <span className="text-xl sm:text-2xl font-bold">{company.lead_score}</span>
            <span className="text-sm text-muted-foreground">Lead Score</span>
            <div className="ml-auto flex items-center gap-2">
              <Badge variant="outline" className="text-xs">
                {company.source}
              </Badge>
              {getLeadSourceName() && (
                <Badge variant="destructive" className="text-xs">
                  {getLeadSourceName()}
                </Badge>
              )}
            </div>
          </div>

          {/* Info Cards Grid - Consistent Design */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-4">
            {/* Owner/Assignment Card */}
            <Card className="border-muted">
              <CardContent className="p-3">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5">
                    <UserCog className="w-3.5 h-3.5 text-muted-foreground" />
                    <span className="text-xs font-medium text-muted-foreground">Owner</span>
                  </div>
                  {userSession?.permissions.canAssignLeads && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setAssignDialogOpen(true)}
                      className="h-6 px-2 text-xs"
                    >
                      Transfer
                    </Button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {company.assigned_to_user_name ? (
                    <Badge variant="secondary" className="text-xs">
                      {company.assigned_to_user_name}
                    </Badge>
                  ) : (
                    <span className="text-xs text-muted-foreground italic">Unassigned</span>
                  )}
                </div>
                {company.created_by_user_name && (
                  <p className="text-xs text-muted-foreground mt-2">
                    Created by {company.created_by_user_name}
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Status Card */}
            <Card className="border-muted">
              <CardContent className="p-3">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-muted-foreground" />
                    <span className="text-xs font-medium text-muted-foreground">Status</span>
                  </div>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setStatusDialogOpen(true)}
                            disabled={!company.assigned_to_user_id || company.assigned_to_user_id !== userSession?.userId}
                            className="h-6 px-2 text-xs"
                          >
                            Update
                          </Button>
                        </span>
                      </TooltipTrigger>
                      {(!company.assigned_to_user_id || company.assigned_to_user_id !== userSession?.userId) && (
                        <TooltipContent>
                          <p>{!company.assigned_to_user_id ? "Lead must be assigned to you first" : "Only the assigned user can update status"}</p>
                        </TooltipContent>
                      )}
                    </Tooltip>
                  </TooltipProvider>
                </div>
                <div>
                  <StatusBadge status={company.status} />
                </div>
              </CardContent>
            </Card>

            {/* Reminders Card */}
            <Card className="border-muted">
              <CardContent className="p-3">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5">
                    <Bell className="w-3.5 h-3.5 text-muted-foreground" />
                    <span className="text-xs font-medium text-muted-foreground">Reminders</span>
                    {reminders.filter(r => r.status === 'pending').length > 0 && (
                      <Badge variant="default" className="h-4 px-1.5 text-xs">
                        {reminders.filter(r => r.status === 'pending').length}
                      </Badge>
                    )}
                  </div>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setReminderDialogOpen(true)}
                            disabled={!company.assigned_to_user_id || company.assigned_to_user_id !== userSession?.userId}
                            className="h-6 px-2 text-xs"
                          >
                            Add
                          </Button>
                        </span>
                      </TooltipTrigger>
                      {(!company.assigned_to_user_id || company.assigned_to_user_id !== userSession?.userId) && (
                        <TooltipContent>
                          <p>{!company.assigned_to_user_id ? "Lead must be assigned to you first" : "Only the assigned user can add reminders"}</p>
                        </TooltipContent>
                      )}
                    </Tooltip>
                  </TooltipProvider>
                </div>
                {loadingReminders ? (
                  <div className="text-xs text-muted-foreground">Loading...</div>
                ) : reminders.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No reminders set</p>
                ) : (
                  <div className="space-y-1">
                    {reminders.slice(0, 1).map((reminder) => {
                      const isPending = reminder.status === 'pending';
                      const isOverdue = isPending && new Date(`${reminder.reminder_date}T${reminder.reminder_time}`) < new Date();

                      return (
                        <div key={reminder.id} className="text-xs">
                          <div className="flex items-center gap-1 mb-0.5">
                            {isPending ? (
                              <Clock className={`w-3 h-3 flex-shrink-0 ${isOverdue ? 'text-red-600 dark:text-red-400' : 'text-blue-600 dark:text-blue-400'}`} />
                            ) : reminder.status === 'completed' ? (
                              <CheckCircle className="w-3 h-3 flex-shrink-0 text-green-600 dark:text-green-400" />
                            ) : (
                              <XCircle className="w-3 h-3 flex-shrink-0 text-gray-400" />
                            )}
                            <span className="font-medium truncate flex-1">{reminder.title}</span>
                          </div>
                          <p className="text-muted-foreground ml-4">
                            {format(new Date(`${reminder.reminder_date}T${reminder.reminder_time}`), 'MMM d, h:mm a')}
                          </p>
                        </div>
                      );
                    })}
                    {reminders.length > 1 && (
                      <p className="text-xs text-muted-foreground mt-1">
                        +{reminders.length - 1} more
                      </p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </DialogHeader>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
          {/* Contacts Section */}
          <div>
            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Users className="w-5 h-5" />
              Contacts ({company.contacts?.length || 0})
            </h3>

            {company.contacts && company.contacts.length > 0 ? (
              <div className="space-y-3">
                {company.contacts.map((contact) => {
                  const enrichedData = enrichedContacts[contact.id];
                  const hasEmail = contact.email || enrichedData?.email;
                  const hasPhone = contact.phone || enrichedData?.phone;
                  const linkedinUrl = enrichedData?.linkedin_url || contact.linkedin_url;
                  const phonePendingTimestamp = phonePendingContacts[contact.id];
                  const isPhonePending = phonePendingTimestamp && !hasPhone;

                  return (
                    <Card key={contact.id} className={contact.is_decision_maker ? 'border-primary/50 bg-accent/30' : ''}>
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between mb-2 gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold truncate">{contact.full_name}</p>
                            <p className="text-sm text-muted-foreground truncate">{contact.job_title}</p>
                          </div>
                          {contact.is_decision_maker && (
                            <Badge variant="info" className="text-xs flex-shrink-0">
                              Decision Maker
                            </Badge>
                          )}
                        </div>

                        <div className="space-y-2 mt-3">
                          {hasEmail ? (
                            <div className="flex items-center gap-2 text-sm">
                              <Mail className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                              <a href={`mailto:${enrichedData?.email || contact.email}`} className="text-primary hover:underline truncate">
                                {enrichedData?.email || contact.email}
                              </a>
                              {(enrichedData?.emailVerified || contact.email_verified) && (
                                <Badge variant="success" className="text-xs flex-shrink-0">✓ Verified</Badge>
                              )}
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 text-sm">
                              <Mail className="w-4 h-4 text-muted-foreground" />
                              <span className="text-muted-foreground">No email</span>
                            </div>
                          )}

                          {hasPhone ? (
                            <div className="flex items-center gap-2 text-sm">
                              <Phone className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                              <a href={`tel:${enrichedData?.phone || contact.phone}`} className="text-primary hover:underline">
                                {enrichedData?.phone || contact.phone}
                              </a>
                            </div>
                          ) : isPhonePending ? (
                            <div className="flex flex-col gap-1">
                              <div className="flex items-center gap-2 text-sm">
                                <Phone className="w-4 h-4 text-yellow-600 dark:text-yellow-400 flex-shrink-0" />
                                <span className="text-yellow-600 dark:text-yellow-400 font-medium">Phone arriving soon...</span>
                              </div>
                              <div className="ml-6 text-xs text-muted-foreground bg-yellow-100 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded px-2 py-1">
                                Apollo is processing phone data (2-5 min). Refresh this page in a few minutes.
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 text-sm">
                              <Phone className="w-4 h-4 text-muted-foreground" />
                              <span className="text-muted-foreground">No phone</span>
                            </div>
                          )}

                          {linkedinUrl && (
                            <div className="flex items-center gap-2 text-sm">
                              <Linkedin className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                              <a href={linkedinUrl} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline truncate">
                                View LinkedIn
                              </a>
                            </div>
                          )}

                          {/* Reveal Contact Button */}
                          {!hasEmail && (() => {
                            const lastEnriched = recentlyEnrichedContacts[contact.id];
                            const isInCooldown = !!(lastEnriched && Date.now() - lastEnriched < 300000);
                            const minutesLeft = isInCooldown ? Math.ceil((300000 - (Date.now() - lastEnriched!)) / 60000) : 0;

                            return (
                              <Button
                                onClick={() => handleEnrichContact(contact.id)}
                                disabled={enrichingContactId === contact.id || isInCooldown}
                                size="sm"
                                className="w-full mt-2"
                              >
                                {enrichingContactId === contact.id ? (
                                  <>
                                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                    Revealing...
                                  </>
                                ) : isInCooldown ? (
                                  <>
                                    <Sparkles className="w-4 h-4 mr-2" />
                                    Cooldown ({minutesLeft}m)
                                  </>
                                ) : (
                                  <>
                                    <Sparkles className="w-4 h-4 mr-2" />
                                    Reveal Contact (1 credit)
                                  </>
                                )}
                              </Button>
                            );
                          })()}

                          {/* WhatsApp Button */}
                          {hasPhone && (
                            <Button
                              onClick={() => {
                                setWhatsappContact(contact);
                                setWhatsappDialogOpen(true);
                              }}
                              size="sm"
                              variant="outline"
                              className="w-full mt-2"
                            >
                              <MessageCircle className="w-4 h-4 mr-2" />
                              Send WhatsApp
                            </Button>
                          )}

                          {/* Email Button */}
                          {hasEmail && (
                            <Button
                              onClick={() => {
                                setEmailContact(contact);
                                setEmailDialogOpen(true);
                              }}
                              size="sm"
                              variant="outline"
                              className="w-full mt-2"
                            >
                              <Send className="w-4 h-4 mr-2" />
                              Send Email
                            </Button>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            ) : (
              <p className="text-muted-foreground text-sm">No contacts available</p>
            )}
          </div>

          {/* Company Details Section */}
          <div className="space-y-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">Company Details</h3>
              <Button
                onClick={handleAiResearch}
                size="sm"
                variant="outline"
                disabled={aiResearching}
                className="gap-2"
              >
                {aiResearching ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Researching...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    AI Research
                  </>
                )}
              </Button>
            </div>

            {/* AI Research Results */}
            {aiResearch && (
              <Card className="bg-gradient-to-br from-primary/5 to-primary/10 border-primary/20">
                <CardContent className="pt-4">
                  <div className="flex items-start gap-2 mb-3">
                    <Sparkles className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                    <div className="flex-1">
                      <h4 className="font-semibold text-sm mb-2">AI Research Summary</h4>

                      {aiResearch.website_url && (
                        <div className="mb-2">
                          <a
                            href={aiResearch.website_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-primary hover:underline flex items-center gap-1"
                          >
                            <Globe className="w-3 h-3" />
                            {aiResearch.website_url}
                          </a>
                        </div>
                      )}

                      {aiResearch.additional_info?.social_media && Object.keys(aiResearch.additional_info.social_media).length > 0 && (
                        <div className="mb-3">
                          <p className="text-xs font-medium mb-1">Social Media:</p>
                          <div className="flex flex-wrap gap-2">
                            {aiResearch.additional_info.social_media.linkedin && (
                              <a
                                href={aiResearch.additional_info.social_media.linkedin}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-1 text-xs text-primary hover:underline bg-primary/10 px-2 py-1 rounded"
                              >
                                <Linkedin className="w-3 h-3" />
                                LinkedIn
                              </a>
                            )}
                            {aiResearch.additional_info.social_media.facebook && (
                              <a
                                href={aiResearch.additional_info.social_media.facebook}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-1 text-xs text-primary hover:underline bg-primary/10 px-2 py-1 rounded"
                              >
                                <Facebook className="w-3 h-3" />
                                Facebook
                              </a>
                            )}
                            {aiResearch.additional_info.social_media.twitter && (
                              <a
                                href={aiResearch.additional_info.social_media.twitter}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-1 text-xs text-primary hover:underline bg-primary/10 px-2 py-1 rounded"
                              >
                                <Twitter className="w-3 h-3" />
                                Twitter/X
                              </a>
                            )}
                            {aiResearch.additional_info.social_media.instagram && (
                              <a
                                href={aiResearch.additional_info.social_media.instagram}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-1 text-xs text-primary hover:underline bg-primary/10 px-2 py-1 rounded"
                              >
                                <Instagram className="w-3 h-3" />
                                Instagram
                              </a>
                            )}
                          </div>
                        </div>
                      )}

                      <div className="space-y-2 text-xs">
                        {aiResearch.business_type && (
                          <div>
                            <span className="font-medium">Business Type:</span>{' '}
                            <span className="text-muted-foreground">{aiResearch.business_type}</span>
                          </div>
                        )}
                        {aiResearch.products_services && (
                          <div>
                            <span className="font-medium">Products/Services:</span>{' '}
                            <span className="text-muted-foreground">{aiResearch.products_services}</span>
                          </div>
                        )}
                        {aiResearch.employee_count_estimate && (
                          <div>
                            <span className="font-medium">Size Estimate:</span>{' '}
                            <span className="text-muted-foreground">{aiResearch.employee_count_estimate}</span>
                          </div>
                        )}

                        <details className="mt-3">
                          <summary className="cursor-pointer font-medium text-primary">
                            View Full Summary
                          </summary>
                          <div className="mt-2 p-3 bg-background/50 rounded text-xs whitespace-pre-wrap">
                            {aiResearch.research_summary}
                          </div>
                        </details>
                      </div>

                      <p className="text-xs text-muted-foreground mt-3 italic">
                        Researched {formatDistanceToNow(new Date(aiResearch.created_at), { addSuffix: true })}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {aiResearchError && (
              <Card className="bg-destructive/10 border-destructive/20">
                <CardContent className="pt-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-destructive mb-1">AI Research Failed</p>
                      <p className="text-xs text-destructive/80">{aiResearchError}</p>
                      {aiResearchError.includes('API key') && (
                        <p className="text-xs text-muted-foreground mt-2">
                          💡 Go to Settings → AI Research to configure your Gemini API key
                        </p>
                      )}
                      {aiResearchError.includes('too short or empty') && (
                        <p className="text-xs text-muted-foreground mt-2">
                          💡 The AI couldn't find enough information. Try again or search manually.
                        </p>
                      )}
                    </div>
                    <Button
                      onClick={handleAiResearch}
                      size="sm"
                      variant="outline"
                      className="flex-shrink-0"
                    >
                      Retry
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            <div className="space-y-3">
              {company.industry && (
                <div className="flex items-start gap-3">
                  <Briefcase className="w-5 h-5 text-muted-foreground mt-0.5 flex-shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-muted-foreground uppercase">Industry</p>
                    <p className="text-sm font-medium">{company.industry}</p>
                  </div>
                </div>
              )}

              {company.country && (
                <div className="flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-muted-foreground mt-0.5 flex-shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-muted-foreground uppercase">Location</p>
                    <p className="text-sm font-medium">{company.country}</p>
                  </div>
                </div>
              )}

              {company.employee_count && (
                <div className="flex items-start gap-3">
                  <Users className="w-5 h-5 text-muted-foreground mt-0.5 flex-shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-muted-foreground uppercase">Employees (Estimated)</p>
                    <p className="text-sm font-medium">~{company.employee_count.toLocaleString()}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">Based on company size filter</p>
                  </div>
                </div>
              )}

              {company.revenue && (
                <div className="flex items-start gap-3">
                  <DollarSign className="w-5 h-5 text-muted-foreground mt-0.5 flex-shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-muted-foreground uppercase">Annual Revenue</p>
                    <p className="text-sm font-medium">${company.revenue.toLocaleString()}</p>
                  </div>
                </div>
              )}

              {company.technologies && (
                <div className="flex items-start gap-3">
                  <Code className="w-5 h-5 text-muted-foreground mt-0.5 flex-shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-muted-foreground uppercase">Technologies</p>
                    <p className="text-sm font-medium">{company.technologies}</p>
                  </div>
                </div>
              )}

              {company.website && (
                <div className="flex items-start gap-3">
                  <Globe className="w-5 h-5 text-muted-foreground mt-0.5 flex-shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-muted-foreground uppercase">Website</p>
                    <a
                      href={company.website.startsWith('http') ? company.website : `https://${company.website}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-medium text-primary hover:underline break-all"
                    >
                      {company.website}
                    </a>
                  </div>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="mt-6 pt-6 border-t space-y-2">
              {primaryContact?.email && (
                <Button className="w-full" asChild>
                  <a href={`mailto:${primaryContact.email}?subject=ERP Solution for ${company.name}`}>
                    <Mail className="w-4 h-4 mr-2" />
                    Send Email
                  </a>
                </Button>
              )}
              {primaryContact?.phone && (
                <Button variant="outline" className="w-full" asChild>
                  <a href={`tel:${primaryContact.phone}`}>
                    <Phone className="w-4 h-4 mr-2" />
                    Call {primaryContact.phone}
                  </a>
                </Button>
              )}
            </div>

            <div className="mt-4 text-xs text-muted-foreground">
              Added {formatDistanceToNow(new Date(company.discovered_at || new Date().toISOString()), { addSuffix: true })}
            </div>
          </div>
        </div>

        {/* Activity Timeline */}
        <div className="mt-6 pt-6 border-t">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <MessageCircle className="w-5 h-5" />
            Activity Timeline
          </h3>
          <p className="text-sm text-muted-foreground mb-4">
            Complete history of all interactions with this lead
          </p>
          <ActivityTimeline companyId={company.id} refreshTrigger={timelineRefreshTrigger} />
        </div>
      </DialogContent>

      {/* WhatsApp Message Dialog */}
      <WhatsAppMessageDialog
        contact={whatsappContact}
        companyId={company.id}
        companyName={company.name}
        open={whatsappDialogOpen}
        onOpenChange={setWhatsappDialogOpen}
        onMessageSent={onContactEnriched}
      />
      {/* Email Message Dialog */}
      <EmailMessageDialog
        contact={emailContact}
        companyId={company.id}
        companyName={company.name}
        open={emailDialogOpen}
        onOpenChange={setEmailDialogOpen}
        onMessageSent={onContactEnriched}
      />

      {/* Assign Lead Dialog */}
      <AssignLeadDialog
        open={assignDialogOpen}
        onOpenChange={setAssignDialogOpen}
        company={company}
        onAssignSuccess={() => {
          // Refresh the company data
          if (onContactEnriched) {
            onContactEnriched();
          }
        }}
      />
      {/* Update Status Dialog */}
      <UpdateStatusDialog
        open={statusDialogOpen}
        onOpenChange={setStatusDialogOpen}
        companyId={company.id}
        companyName={company.name}
        currentStatus={company.status}
        onStatusUpdated={() => {
          // Refresh the company data and timeline
          if (onContactEnriched) {
            onContactEnriched();
          }
          setTimelineRefreshTrigger(prev => prev + 1);
        }}
      />

      {/* Create Reminder Dialog */}
      <CreateReminderDialog
        open={reminderDialogOpen}
        onOpenChange={setReminderDialogOpen}
        companyId={company.id}
        companyName={company.name}
        userId={userSession?.userId || ''}
        onReminderCreated={() => {
          // Refresh reminders
          fetch(`/api/reminders?companyId=${company.id}`)
            .then(res => res.json())
            .then(data => setReminders(data.reminders || []))
            .catch(err => console.error('Error refreshing reminders:', err));

          // Refresh timeline
          setTimelineRefreshTrigger(prev => prev + 1);
        }}
      />
    </Dialog>
  );
}
