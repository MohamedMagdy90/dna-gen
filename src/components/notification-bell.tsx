'use client';

import { useState, useEffect } from 'react';
import { Bell, Check, Clock, AlertCircle, X, Video, Users, Calendar, ArrowRightLeft, CheckCircle2, XCircle, CalendarClock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { formatDistanceToNow, format, isPast, isBefore, addHours, parseISO } from 'date-fns';
import { cn } from '@/lib/utils';

interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
  reminder_id?: string;
  metadata?: {
    company_id?: string;
    company_name?: string;
    from_user?: string;
    transferred_by?: string;
    [key: string]: unknown;
  } | null;
}

interface Reminder {
  id: string;
  title: string;
  description: string | null;
  reminder_date: string;
  reminder_time: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'pending' | 'completed' | 'dismissed' | 'snoozed';
  created_at: string;
  company_id: string;
  companies?: {
    name: string;
  };
}

export function NotificationBell() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [upcomingCount, setUpcomingCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('notifications');

  const fetchNotifications = async () => {
    try {
      const response = await fetch('/api/notifications');
      if (response.ok) {
        const data = await response.json();
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      }
    } catch (error) {
      console.error('Error fetching notifications:', error);
    }
  };

  const fetchUpcomingReminders = async () => {
    try {
      const response = await fetch('/api/reminders?status=pending');
      if (response.ok) {
        const data = await response.json();
        const upcoming = (data.reminders || [])
          .filter((r: Reminder) => {
            const reminderDateTime = parseISO(`${r.reminder_date}T${r.reminder_time}`);
            const now = new Date();
            const next48Hours = addHours(now, 48);
            return isBefore(reminderDateTime, next48Hours);
          })
          .sort((a: Reminder, b: Reminder) => {
            const dateA = parseISO(`${a.reminder_date}T${a.reminder_time}`);
            const dateB = parseISO(`${b.reminder_date}T${b.reminder_time}`);
            return dateA.getTime() - dateB.getTime();
          });
        setReminders(upcoming);
        setUpcomingCount(upcoming.length);
      }
    } catch (error) {
      console.error('Error fetching reminders:', error);
    }
  };

  const checkDueReminders = async () => {
    try {
      await fetch('/api/reminders/check-due');
    } catch (error) {
      console.error('Error checking due reminders:', error);
    }
  };

  useEffect(() => {
    fetchNotifications();
    fetchUpcomingReminders();
    checkDueReminders();

    const notificationsInterval = setInterval(() => {
      fetchNotifications();
      fetchUpcomingReminders();
    }, 30000);

    const remindersInterval = setInterval(checkDueReminders, 60000);

    return () => {
      clearInterval(notificationsInterval);
      clearInterval(remindersInterval);
    };
  }, []);

  const markAsRead = async (id: string) => {
    try {
      const response = await fetch(`/api/notifications/${id}/read`, {
        method: 'POST',
      });

      if (response.ok) {
        setNotifications((prev) =>
          prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  const markAllAsRead = async () => {
    try {
      const response = await fetch('/api/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'mark_all_read' }),
      });

      if (response.ok) {
        setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
        setUnreadCount(0);
      }
    } catch (error) {
      console.error('Error marking all as read:', error);
    }
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'reminder_overdue':
        return <AlertCircle className="h-5 w-5 text-red-500" />;
      case 'reminder_due':
        return <Clock className="h-5 w-5 text-orange-500" />;
      case 'lead_assigned':
        return <Users className="h-5 w-5 text-green-500" />;
      case 'lead_transferred':
        return <ArrowRightLeft className="h-5 w-5 text-blue-500" />;
      case 'meeting_reminder':
        return <Video className="h-5 w-5 text-purple-500" />;
      case 'status_changed':
        return <CheckCircle2 className="h-5 w-5 text-cyan-500" />;
      default:
        return <Bell className="h-5 w-5 text-gray-500" />;
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'urgent':
        return 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400';
      case 'high':
        return 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400';
      case 'medium':
        return 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400';
      case 'low':
        return 'bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-400';
      default:
        return 'bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-400';
    }
  };

  const getReminderStatus = (reminder: Reminder) => {
    const reminderDateTime = parseISO(`${reminder.reminder_date}T${reminder.reminder_time}`);
    const now = new Date();
    const oneHour = addHours(now, 1);

    if (isPast(reminderDateTime)) {
      return { label: 'Overdue', color: 'text-red-600 dark:text-red-400', icon: AlertCircle };
    } else if (isBefore(reminderDateTime, oneHour)) {
      return { label: 'Due soon', color: 'text-orange-600 dark:text-orange-400', icon: Clock };
    } else {
      return { label: 'Upcoming', color: 'text-blue-600 dark:text-blue-400', icon: Calendar };
    }
  };

  const completeReminder = async (reminderId: string) => {
    try {
      const response = await fetch(`/api/reminders/${reminderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'completed' }),
      });

      if (response.ok) {
        // Remove from list
        setReminders((prev) => prev.filter((r) => r.id !== reminderId));
        setUpcomingCount((prev) => Math.max(0, prev - 1));
      }
    } catch (error) {
      console.error('Error completing reminder:', error);
    }
  };

  const dismissReminder = async (reminderId: string) => {
    try {
      const response = await fetch(`/api/reminders/${reminderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'dismissed' }),
      });

      if (response.ok) {
        // Remove from list
        setReminders((prev) => prev.filter((r) => r.id !== reminderId));
        setUpcomingCount((prev) => Math.max(0, prev - 1));
      }
    } catch (error) {
      console.error('Error dismissing reminder:', error);
    }
  };

  const totalBadgeCount = unreadCount + upcomingCount;

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative">
          <Bell className="h-5 w-5" />
          {totalBadgeCount > 0 && (
            <Badge
              className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center p-0 text-xs animate-pulse"
              variant="destructive"
            >
              {totalBadgeCount > 9 ? '9+' : totalBadgeCount}
            </Badge>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[420px] p-0">
        <div className="flex items-center justify-between px-4 py-3 border-b bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-950/20 dark:to-purple-950/20">
          <h3 className="font-semibold text-lg flex items-center gap-2">
            <Bell className="h-5 w-5" />
            Updates
          </h3>
          {unreadCount > 0 && activeTab === 'notifications' && (
            <Button
              variant="ghost"
              size="sm"
              className="h-auto p-2 text-xs hover:bg-white/50"
              onClick={markAllAsRead}
            >
              <Check className="h-3 w-3 mr-1" />
              Mark all read
            </Button>
          )}
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="w-full grid grid-cols-2 rounded-none border-b">
            <TabsTrigger value="notifications" className="relative">
              Notifications
              {unreadCount > 0 && (
                <Badge className="ml-2 h-5 w-5 flex items-center justify-center p-0 text-xs" variant="destructive">
                  {unreadCount}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="reminders" className="relative">
              Reminders
              {upcomingCount > 0 && (
                <Badge className="ml-2 h-5 w-5 flex items-center justify-center p-0 text-xs" variant="secondary">
                  {upcomingCount}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="notifications" className="mt-0">
            <ScrollArea className="h-[400px]">
              {notifications.length === 0 ? (
                <div className="px-4 py-12 text-center text-sm text-muted-foreground">
                  <Bell className="h-12 w-12 mx-auto mb-3 opacity-30" />
                  <p className="font-medium">No notifications</p>
                  <p className="text-xs mt-1">You're all caught up!</p>
                </div>
              ) : (
                <div className="divide-y">
                  {notifications.map((notification) => (
                    <div
                      key={notification.id}
                      className={cn(
                        'px-4 py-3 cursor-pointer transition-colors hover:bg-gray-50 dark:hover:bg-gray-900/50',
                        !notification.is_read && 'bg-blue-50/50 dark:bg-blue-950/20 border-l-4 border-l-blue-500'
                      )}
                      onClick={() => {
                        if (!notification.is_read) {
                          markAsRead(notification.id);
                        }
                        if (notification.metadata?.company_id) {
                          // Navigate to company details (implement as needed)
                          setOpen(false);
                        }
                      }}
                    >
                      <div className="flex gap-3 w-full">
                        <div className="mt-0.5 flex-shrink-0">
                          {getNotificationIcon(notification.type)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-semibold">
                              {notification.title}
                            </p>
                            {!notification.is_read && (
                              <div className="h-2 w-2 rounded-full bg-blue-500 flex-shrink-0 mt-1 animate-pulse" />
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground mt-0.5 line-clamp-2">
                            {notification.message}
                          </p>
                          <div className="flex items-center gap-2 mt-2">
                            <p className="text-xs text-muted-foreground flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {formatDistanceToNow(new Date(notification.created_at), {
                                addSuffix: true,
                              })}
                            </p>
                            {notification.metadata?.company_name && (
                              <>
                                <span className="text-xs text-muted-foreground">•</span>
                                <p className="text-xs text-muted-foreground truncate">
                                  {notification.metadata.company_name}
                                </p>
                              </>
                            )}
                          </div>
                          {notification.type === 'meeting_reminder' && (
                            <Button
                              size="sm"
                              className="mt-2 h-7 text-xs"
                              onClick={(e) => {
                                e.stopPropagation();
                                markAsRead(notification.id);
                                window.location.href = '/#meetings';
                              }}
                            >
                              <Video className="w-3 h-3 mr-1" />
                              Join Meeting
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>
          </TabsContent>

          <TabsContent value="reminders" className="mt-0">
            <ScrollArea className="h-[400px]">
              {reminders.length === 0 ? (
                <div className="px-4 py-12 text-center text-sm text-muted-foreground">
                  <CalendarClock className="h-12 w-12 mx-auto mb-3 opacity-30" />
                  <p className="font-medium">No upcoming reminders</p>
                  <p className="text-xs mt-1">You have no reminders in the next 48 hours</p>
                </div>
              ) : (
                <div className="divide-y">
                  {reminders.map((reminder) => {
                    const status = getReminderStatus(reminder);
                    const StatusIcon = status.icon;
                    const reminderDateTime = parseISO(`${reminder.reminder_date}T${reminder.reminder_time}`);

                    return (
                      <div
                        key={reminder.id}
                        className="px-4 py-3 transition-colors hover:bg-gray-50 dark:hover:bg-gray-900/50"
                      >
                        <div className="flex gap-3 w-full">
                          <div className="mt-0.5 flex-shrink-0">
                            <StatusIcon className={cn('h-5 w-5', status.color)} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2 mb-1">
                              <p className="text-sm font-semibold line-clamp-1">
                                {reminder.title}
                              </p>
                              <Badge className={cn('text-xs flex-shrink-0', getPriorityColor(reminder.priority))}>
                                {reminder.priority}
                              </Badge>
                            </div>
                            {reminder.description && (
                              <p className="text-xs text-muted-foreground line-clamp-2 mb-2">
                                {reminder.description}
                              </p>
                            )}
                            <div className="flex items-center gap-2 flex-wrap">
                              <div className="flex items-center gap-1 text-xs font-medium">
                                <Calendar className="h-3 w-3" />
                                {format(reminderDateTime, 'MMM d, yyyy')}
                              </div>
                              <div className="flex items-center gap-1 text-xs font-medium">
                                <Clock className="h-3 w-3" />
                                {format(reminderDateTime, 'h:mm a')}
                              </div>
                              <span className="text-xs text-muted-foreground">•</span>
                              <span className={cn('text-xs font-medium', status.color)}>
                                {status.label}
                              </span>
                            </div>
                            {reminder.companies?.name && (
                              <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                                <Users className="h-3 w-3" />
                                {reminder.companies.name}
                              </p>
                            )}
                            <div className="flex gap-2 mt-3">
                              <Button
                                size="sm"
                                variant="default"
                                className="h-7 text-xs flex-1"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  completeReminder(reminder.id);
                                }}
                              >
                                <CheckCircle2 className="w-3 h-3 mr-1" />
                                Complete
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 text-xs flex-1"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  dismissReminder(reminder.id);
                                }}
                              >
                                <XCircle className="w-3 h-3 mr-1" />
                                Dismiss
                              </Button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </ScrollArea>
          </TabsContent>
        </Tabs>

        {(notifications.length > 0 || reminders.length > 0) && (
          <>
            <Separator />
            <div className="px-4 py-2 text-center bg-gray-50 dark:bg-gray-900/50">
              <Button
                variant="ghost"
                size="sm"
                className="text-xs w-full"
                onClick={() => setOpen(false)}
              >
                Close
              </Button>
            </div>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
