'use client';

import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Mail, Send, History } from 'lucide-react';
import type { Contact, EmailTemplate, EmailMessage } from '@/types';

interface EmailMessageDialogProps {
  contact: Contact | null;
  companyId: string;
  companyName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onMessageSent?: () => void;
}

export function EmailMessageDialog({
  contact,
  companyId,
  companyName,
  open,
  onOpenChange,
  onMessageSent,
}: EmailMessageDialogProps) {
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<EmailTemplate | null>(null);
  const [subject, setSubject] = useState('');
  const [htmlBody, setHtmlBody] = useState('');
  const [smtpConfigured, setSmtpConfigured] = useState(false);
  const [sending, setSending] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [messageHistory, setMessageHistory] = useState<EmailMessage[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  useEffect(() => {
    if (open) {
      fetchTemplatesAndUserData();
      if (contact) {
        fetchMessageHistory();
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, contact]);

  async function fetchTemplatesAndUserData() {
    try {
      const [templatesRes, meRes] = await Promise.all([
        fetch('/api/email/templates'),
        fetch('/api/users/me'),
      ]);

      if (templatesRes.ok) {
        const { templates: allTemplates } = await templatesRes.json();
        setTemplates(allTemplates.filter((t: EmailTemplate) => t.is_active));
      }

      if (meRes.ok) {
        const { user } = await meRes.json();
        const hasSmtp = user.smtp_host && user.smtp_user && user.smtp_password;
        setSmtpConfigured(hasSmtp);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    }
  }

  async function fetchMessageHistory() {
    if (!contact) return;

    setLoadingHistory(true);
    try {
      const response = await fetch(`/api/email/messages?contact_id=${contact.id}`);
      if (response.ok) {
        const { messages } = await response.json();
        setMessageHistory(messages || []);
      }
    } catch (error) {
      console.error('Error fetching message history:', error);
    } finally {
      setLoadingHistory(false);
    }
  }

  function handleTemplateSelect(template: EmailTemplate) {
    setSelectedTemplate(template);
    const replacedSubject = template.subject
      .replace(/{name}/g, contact?.full_name || '')
      .replace(/{company}/g, companyName)
      .replace(/{job_title}/g, contact?.job_title || '');
    const replacedBody = template.html_body
      .replace(/{name}/g, contact?.full_name || '')
      .replace(/{company}/g, companyName)
      .replace(/{job_title}/g, contact?.job_title || '');
    setSubject(replacedSubject);
    setHtmlBody(replacedBody);
  }

  async function handleSendEmail() {
    if (!contact || !contact.email) {
      alert('Missing email address. Please ensure contact has an email.');
      return;
    }

    if (!smtpConfigured) {
      alert('SMTP not configured. Please configure your email settings in Settings → Email tab first.');
      return;
    }

    if (!subject.trim() || !htmlBody.trim()) {
      alert('Please enter both subject and email body');
      return;
    }

    setSending(true);
    try {
      const response = await fetch('/api/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contact_id: contact.id,
          company_id: companyId,
          template_id: selectedTemplate?.id || null,
          subject,
          html_body: htmlBody,
          contact_email: contact.email,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        alert('Email sent successfully!');
        // Reset and close
        setSubject('');
        setHtmlBody('');
        setSelectedTemplate(null);
        fetchMessageHistory(); // Refresh history

        // Call the callback to refresh parent data
        if (onMessageSent) {
          onMessageSent();
        }

        onOpenChange(false);
      } else {
        alert(data.error || 'Failed to send email');
      }
    } catch (error) {
      console.error('Error sending email:', error);
      alert('Failed to send email');
    } finally {
      setSending(false);
    }
  }

  if (!contact) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Mail className="w-5 h-5 text-primary" />
            Send Email
          </DialogTitle>
          <DialogDescription>
            {contact.full_name} ({contact.job_title}) at {companyName}
          </DialogDescription>
        </DialogHeader>

        {!smtpConfigured && (
          <div className="p-4 bg-yellow-100 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg">
            <p className="text-sm text-yellow-800 dark:text-yellow-200">
              ⚠️ Please configure your SMTP settings in Settings → Email tab first
            </p>
          </div>
        )}

        {!contact.email && (
          <div className="p-4 bg-yellow-100 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg">
            <p className="text-sm text-yellow-800 dark:text-yellow-200">
              ⚠️ This contact doesn't have an email address. Please enrich the contact first.
            </p>
          </div>
        )}

        <div className="space-y-4">
          {/* Template Selection */}
          {templates.length > 0 && (
            <div className="space-y-2">
              <label className="block text-sm font-medium">Choose a Template (Optional)</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {templates.map((template) => (
                  <button
                    key={template.id}
                    onClick={() => handleTemplateSelect(template)}
                    className={`p-3 text-left border rounded-lg transition-all ${
                      selectedTemplate?.id === template.id
                        ? 'border-primary bg-primary/10'
                        : 'border-input hover:border-primary/50 hover:bg-accent'
                    }`}
                  >
                    <p className="font-medium text-sm">{template.name}</p>
                    <p className="text-xs text-muted-foreground line-clamp-1 mt-1">
                      {template.subject}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Subject Input */}
          <div className="space-y-2">
            <label className="block text-sm font-medium">Subject</label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Email subject..."
              className="w-full px-3 py-2 text-sm rounded-md border border-input bg-background"
            />
          </div>

          {/* HTML Body Input */}
          <div className="space-y-2">
            <label className="block text-sm font-medium">Email Body (HTML)</label>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="space-y-2">
                <textarea
                  value={htmlBody}
                  onChange={(e) => setHtmlBody(e.target.value)}
                  placeholder="<h1>Hello {name},</h1><p>Your message here...</p>"
                  className="w-full min-h-[300px] px-3 py-2 text-sm rounded-md border border-input bg-background resize-y font-mono"
                  rows={12}
                />
                <p className="text-xs text-muted-foreground">
                  You can use HTML tags and variables: {'{name}'}, {'{company}'}, {'{job_title}'}
                </p>
              </div>
              <div className="space-y-2">
                <label className="block text-xs font-medium text-muted-foreground">Live Preview</label>
                <div className="w-full min-h-[300px] p-4 rounded-md border border-input bg-white overflow-auto">
                  {htmlBody ? (
                    <div
                      dangerouslySetInnerHTML={{
                        __html: htmlBody
                          .replace(/{name}/g, `<span class="bg-yellow-200 px-1 rounded">${contact?.full_name || 'John Doe'}</span>`)
                          .replace(/{company}/g, `<span class="bg-yellow-200 px-1 rounded">${companyName}</span>`)
                          .replace(/{job_title}/g, `<span class="bg-yellow-200 px-1 rounded">${contact?.job_title || 'CEO'}</span>`)
                      }}
                    />
                  ) : (
                    <p className="text-sm text-muted-foreground text-center py-8">
                      HTML preview will appear here
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-2">
            <Button
              onClick={handleSendEmail}
              disabled={sending || !smtpConfigured || !contact.email || !subject.trim() || !htmlBody.trim()}
              className="flex-1"
            >
              {sending ? (
                <>
                  <Send className="w-4 h-4 mr-2 animate-pulse" />
                  Sending Email...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4 mr-2" />
                  Send Email
                </>
              )}
            </Button>
            <Button
              onClick={() => setShowHistory(!showHistory)}
              variant="outline"
            >
              <History className="w-4 h-4 mr-2" />
              History ({messageHistory.length})
            </Button>
          </div>

          {/* Message History */}
          {showHistory && (
            <div className="border-t pt-4 mt-4">
              <h3 className="font-semibold mb-3 flex items-center gap-2">
                <History className="w-4 h-4" />
                Email History
              </h3>
              {loadingHistory ? (
                <p className="text-sm text-muted-foreground text-center py-4">Loading...</p>
              ) : messageHistory.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No email history yet
                </p>
              ) : (
                <div className="space-y-3">
                  {messageHistory.map((msg) => (
                    <div
                      key={msg.id}
                      className="p-3 border rounded-lg bg-muted/50"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium">{msg.subject}</p>
                          <p className="text-xs text-muted-foreground mt-1">
                            Sent to: {msg.contact_email}
                          </p>
                          {msg.template && (
                            <Badge variant="secondary" className="mt-2">
                              Template: {msg.template.name}
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground whitespace-nowrap">
                          {msg.sent_at ? new Date(msg.sent_at).toLocaleDateString() : ''}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
