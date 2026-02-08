'use client';

import { useState, useEffect, useCallback } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { MessageCircle, Send, History, X } from 'lucide-react';
import type { Contact, WhatsAppTemplate, WhatsAppMessage } from '@/types';

interface WhatsAppMessageDialogProps {
  contact: Contact | null;
  companyId: string;
  companyName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onMessageSent?: () => void;
}

export function WhatsAppMessageDialog({
  contact,
  companyId,
  companyName,
  open,
  onOpenChange,
  onMessageSent,
}: WhatsAppMessageDialogProps) {
  const [templates, setTemplates] = useState<WhatsAppTemplate[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<WhatsAppTemplate | null>(null);
  const [message, setMessage] = useState('');
  const [userWhatsApp, setUserWhatsApp] = useState('');
  const [sending, setSending] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [messageHistory, setMessageHistory] = useState<WhatsAppMessage[]>([]);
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
        fetch('/api/whatsapp/templates'),
        fetch('/api/users/me'),
      ]);

      if (templatesRes.ok) {
        const { templates: allTemplates } = await templatesRes.json();
        setTemplates(allTemplates.filter((t: WhatsAppTemplate) => t.is_active));
      }

      if (meRes.ok) {
        const { user } = await meRes.json();
        setUserWhatsApp(user.whatsapp_number || '');
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    }
  }

  async function fetchMessageHistory() {
    if (!contact) return;

    setLoadingHistory(true);
    try {
      const response = await fetch(`/api/whatsapp/messages?contact_id=${contact.id}`);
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

  function handleTemplateSelect(template: WhatsAppTemplate) {
    setSelectedTemplate(template);
    const replacedMessage = template.message
      .replace(/{name}/g, contact?.full_name || '')
      .replace(/{company}/g, companyName)
      .replace(/{job_title}/g, contact?.job_title || '');
    setMessage(replacedMessage);
  }

  async function handleSendWhatsApp() {
    if (!contact || !contact.phone || !userWhatsApp) {
      alert('Missing phone number. Please ensure both contact phone and your WhatsApp number are set.');
      return;
    }

    if (!message.trim()) {
      alert('Please enter a message');
      return;
    }

    setSending(true);
    try {
      // Record the message in database
      const response = await fetch('/api/whatsapp/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contact_id: contact.id,
          company_id: companyId,
          template_id: selectedTemplate?.id || null,
          message_sent: message,
          contact_phone: contact.phone,
          user_whatsapp: userWhatsApp,
        }),
      });

      if (response.ok) {
        // Open WhatsApp with the message
        const whatsappUrl = `https://wa.me/${contact.phone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(message)}`;
        window.open(whatsappUrl, '_blank');

        // Reset and close
        setMessage('');
        setSelectedTemplate(null);
        fetchMessageHistory(); // Refresh history

        // Call the callback to refresh parent data
        if (onMessageSent) {
          onMessageSent();
        }

        onOpenChange(false);
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to record message');
      }
    } catch (error) {
      console.error('Error sending WhatsApp:', error);
      alert('Failed to send WhatsApp message');
    } finally {
      setSending(false);
    }
  }

  if (!contact) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageCircle className="w-5 h-5 text-primary" />
            Send WhatsApp Message
          </DialogTitle>
          <DialogDescription>
            {contact.full_name} ({contact.job_title}) at {companyName}
          </DialogDescription>
        </DialogHeader>

        {!userWhatsApp && (
          <div className="p-4 bg-yellow-100 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg">
            <p className="text-sm text-yellow-800 dark:text-yellow-200">
              ⚠️ Please set your WhatsApp number in Settings → WhatsApp tab first
            </p>
          </div>
        )}

        {!contact.phone && (
          <div className="p-4 bg-yellow-100 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg">
            <p className="text-sm text-yellow-800 dark:text-yellow-200">
              ⚠️ This contact doesn't have a phone number. Please enrich the contact first.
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
                    <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                      {template.message}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Message Input */}
          <div className="space-y-2">
            <label className="block text-sm font-medium">Message</label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Type your message here..."
              className="w-full min-h-[150px] px-3 py-2 text-sm rounded-md border border-input bg-background resize-y"
              rows={6}
            />
            <p className="text-xs text-muted-foreground">
              This message will be pre-filled in WhatsApp. You can edit it before sending.
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-2">
            <Button
              onClick={handleSendWhatsApp}
              disabled={sending || !userWhatsApp || !contact.phone || !message.trim()}
              className="flex-1"
            >
              {sending ? (
                <>
                  <Send className="w-4 h-4 mr-2 animate-pulse" />
                  Opening WhatsApp...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4 mr-2" />
                  Send via WhatsApp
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
                Message History
              </h3>
              {loadingHistory ? (
                <p className="text-sm text-muted-foreground text-center py-4">Loading...</p>
              ) : messageHistory.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No messages sent to this contact yet
                </p>
              ) : (
                <div className="space-y-3 max-h-[300px] overflow-y-auto">
                  {messageHistory.map((msg) => (
                    <div key={msg.id} className="p-3 bg-muted/50 rounded-lg text-sm">
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <span className="text-xs text-muted-foreground">
                          {new Date(msg.sent_at || '').toLocaleString()}
                        </span>
                        {msg.template && 'name' in msg.template && (
                          <Badge variant="outline" className="text-xs">
                            {msg.template.name}
                          </Badge>
                        )}
                      </div>
                      <p className="whitespace-pre-wrap">{msg.message_sent}</p>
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
