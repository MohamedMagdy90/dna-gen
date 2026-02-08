'use client';

import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Calendar, Trash2, Plus, Loader2 } from 'lucide-react';
import type { UserOffDay } from '@/types';

interface ManageOffDaysDialogProps {
  userId: string;
  userName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const WEEKDAYS = [
  { value: 0, label: 'Sunday', short: 'Sun' },
  { value: 1, label: 'Monday', short: 'Mon' },
  { value: 2, label: 'Tuesday', short: 'Tue' },
  { value: 3, label: 'Wednesday', short: 'Wed' },
  { value: 4, label: 'Thursday', short: 'Thu' },
  { value: 5, label: 'Friday', short: 'Fri' },
  { value: 6, label: 'Saturday', short: 'Sat' },
];

export function ManageOffDaysDialog({ userId, userName, open, onOpenChange }: ManageOffDaysDialogProps) {
  const [offDays, setOffDays] = useState<UserOffDay[]>([]);
  const [loading, setLoading] = useState(false);
  const [adding, setAdding] = useState(false);

  // Weekly off state
  const [selectedWeekdays, setSelectedWeekdays] = useState<number[]>([]);
  const [weeklyReason, setWeeklyReason] = useState('');

  // Public holiday / Custom state
  const [newOffDate, setNewOffDate] = useState('');
  const [newOffReason, setNewOffReason] = useState('');
  const [activeTab, setActiveTab] = useState<'weekly' | 'public' | 'custom'>('weekly');

  useEffect(() => {
    if (open && userId) {
      fetchOffDays();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, userId]);

  async function fetchOffDays() {
    try {
      setLoading(true);
      const response = await fetch(`/api/users/${userId}/off-days`);
      if (response.ok) {
        const data = await response.json();
        setOffDays(data || []);
      }
    } catch (error) {
      console.error('Error fetching off days:', error);
    } finally {
      setLoading(false);
    }
  }

  async function handleAddWeeklyOff() {
    if (selectedWeekdays.length === 0) {
      alert('Please select at least one day');
      return;
    }

    try {
      setAdding(true);
      const response = await fetch(`/api/users/${userId}/off-days`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'weekly_off',
          days_of_week: selectedWeekdays,
          reason: weeklyReason || null,
        }),
      });

      if (response.ok) {
        setSelectedWeekdays([]);
        setWeeklyReason('');
        await fetchOffDays();
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to add weekly off days');
      }
    } catch (error) {
      console.error('Error adding weekly off:', error);
      alert('Failed to add weekly off days');
    } finally {
      setAdding(false);
    }
  }

  async function handleAddSpecificDate(type: 'public_holiday' | 'custom') {
    if (!newOffDate) {
      alert('Please select a date');
      return;
    }

    try {
      setAdding(true);
      const response = await fetch(`/api/users/${userId}/off-days`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type,
          specific_dates: [newOffDate],
          reason: newOffReason || null,
        }),
      });

      if (response.ok) {
        setNewOffDate('');
        setNewOffReason('');
        await fetchOffDays();
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to add off day');
      }
    } catch (error) {
      console.error('Error adding off day:', error);
      alert('Failed to add off day');
    } finally {
      setAdding(false);
    }
  }

  async function handleDeleteOffDay(offDayId: string) {
    if (!confirm('Are you sure you want to remove this off day?')) {
      return;
    }

    try {
      const response = await fetch(`/api/users/${userId}/off-days/${offDayId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        await fetchOffDays();
      } else {
        alert('Failed to delete off day');
      }
    } catch (error) {
      console.error('Error deleting off day:', error);
      alert('Failed to delete off day');
    }
  }

  const weeklyOffDays = offDays.filter(d => d.type === 'weekly_off');
  const publicHolidays = offDays.filter(d => d.type === 'public_holiday');
  const customOffDays = offDays.filter(d => d.type === 'custom');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Calendar className="w-5 h-5" />
            Manage Off Days - {userName}
          </DialogTitle>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'weekly' | 'public' | 'custom')} className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="weekly">Weekly Off</TabsTrigger>
            <TabsTrigger value="public">Public Holidays</TabsTrigger>
            <TabsTrigger value="custom">Custom Days</TabsTrigger>
          </TabsList>

          {/* Weekly Off Tab */}
          <TabsContent value="weekly" className="space-y-4">
            <div className="border rounded-lg p-4 space-y-3">
              <h3 className="font-semibold text-sm">Add Weekly Off Days</h3>
              <p className="text-xs text-muted-foreground">Select recurring days (e.g., every Friday)</p>

              <div className="grid grid-cols-7 gap-2">
                {WEEKDAYS.map((day) => {
                  const isSelected = selectedWeekdays.includes(day.value);
                  return (
                    <Button
                      key={day.value}
                      variant={isSelected ? "default" : "outline"}
                      size="sm"
                      onClick={() => {
                        if (isSelected) {
                          setSelectedWeekdays(selectedWeekdays.filter(d => d !== day.value));
                        } else {
                          setSelectedWeekdays([...selectedWeekdays, day.value]);
                        }
                      }}
                      className="flex-col h-16"
                    >
                      <span className="text-xs">{day.short}</span>
                    </Button>
                  );
                })}
              </div>

              <div>
                <label className="text-sm font-medium mb-1 block">Reason (Optional)</label>
                <Input
                  type="text"
                  value={weeklyReason}
                  onChange={(e) => setWeeklyReason(e.target.value)}
                  placeholder="e.g., Weekend"
                />
              </div>

              <Button
                onClick={handleAddWeeklyOff}
                disabled={adding || selectedWeekdays.length === 0}
                size="sm"
                className="w-full"
              >
                {adding ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Adding...
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4 mr-2" />
                    Add Weekly Off Days
                  </>
                )}
              </Button>
            </div>

            {/* List of Weekly Off Days */}
            <div>
              <h3 className="font-semibold text-sm mb-3">Current Weekly Off Days ({weeklyOffDays.length})</h3>
              {loading ? (
                <div className="text-center py-4">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto" />
                </div>
              ) : weeklyOffDays.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground border rounded-lg">
                  <p>No weekly off days set</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {weeklyOffDays.map((offDay) => {
                    const weekday = WEEKDAYS.find(w => w.value === offDay.day_of_week);
                    return (
                      <div
                        key={offDay.id}
                        className="flex items-center justify-between p-3 bg-muted rounded-md"
                      >
                        <div className="flex items-center gap-2">
                          <Badge variant="default">{weekday?.label || 'Unknown'}</Badge>
                          {offDay.reason && (
                            <span className="text-sm text-muted-foreground">{offDay.reason}</span>
                          )}
                        </div>
                        <Button
                          onClick={() => handleDeleteOffDay(offDay.id)}
                          size="sm"
                          variant="ghost"
                          className="text-destructive"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </TabsContent>

          {/* Public Holidays Tab */}
          <TabsContent value="public" className="space-y-4">
            <div className="border rounded-lg p-4 space-y-3">
              <h3 className="font-semibold text-sm">Add Public Holiday</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium mb-1 block">Date</label>
                  <Input
                    type="date"
                    value={newOffDate}
                    onChange={(e) => setNewOffDate(e.target.value)}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium mb-1 block">Holiday Name</label>
                  <Input
                    type="text"
                    value={newOffReason}
                    onChange={(e) => setNewOffReason(e.target.value)}
                    placeholder="e.g., New Year, National Day"
                  />
                </div>
              </div>
              <Button
                onClick={() => handleAddSpecificDate('public_holiday')}
                disabled={adding || !newOffDate}
                size="sm"
                className="w-full"
              >
                {adding ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Adding...
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4 mr-2" />
                    Add Public Holiday
                  </>
                )}
              </Button>
            </div>

            <div>
              <h3 className="font-semibold text-sm mb-3">Public Holidays ({publicHolidays.length})</h3>
              {loading ? (
                <div className="text-center py-4">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto" />
                </div>
              ) : publicHolidays.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground border rounded-lg">
                  <p>No public holidays added</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {publicHolidays
                    .sort((a, b) => new Date(b.specific_date!).getTime() - new Date(a.specific_date!).getTime())
                    .map((offDay) => (
                      <div
                        key={offDay.id}
                        className="flex items-center justify-between p-3 bg-muted rounded-md"
                      >
                        <div className="flex items-center gap-2">
                          <Badge variant="destructive">
                            {new Date(offDay.specific_date!).toLocaleDateString('en-US', {
                              weekday: 'short', month: 'short', day: 'numeric', year: 'numeric'
                            })}
                          </Badge>
                          {offDay.reason && (
                            <span className="text-sm font-medium">{offDay.reason}</span>
                          )}
                        </div>
                        <Button
                          onClick={() => handleDeleteOffDay(offDay.id)}
                          size="sm"
                          variant="ghost"
                          className="text-destructive"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </TabsContent>

          {/* Custom Off Days Tab */}
          <TabsContent value="custom" className="space-y-4">
            <div className="border rounded-lg p-4 space-y-3">
              <h3 className="font-semibold text-sm">Add Custom Off Day</h3>
              <p className="text-xs text-muted-foreground">One-time off days (vacation, sick leave, etc.)</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium mb-1 block">Date</label>
                  <Input
                    type="date"
                    value={newOffDate}
                    onChange={(e) => setNewOffDate(e.target.value)}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium mb-1 block">Reason</label>
                  <Input
                    type="text"
                    value={newOffReason}
                    onChange={(e) => setNewOffReason(e.target.value)}
                    placeholder="e.g., Vacation, Sick leave"
                  />
                </div>
              </div>
              <Button
                onClick={() => handleAddSpecificDate('custom')}
                disabled={adding || !newOffDate}
                size="sm"
                className="w-full"
              >
                {adding ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Adding...
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4 mr-2" />
                    Add Custom Off Day
                  </>
                )}
              </Button>
            </div>

            <div>
              <h3 className="font-semibold text-sm mb-3">Custom Off Days ({customOffDays.length})</h3>
              {loading ? (
                <div className="text-center py-4">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto" />
                </div>
              ) : customOffDays.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground border rounded-lg">
                  <p>No custom off days added</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {customOffDays
                    .sort((a, b) => new Date(b.specific_date!).getTime() - new Date(a.specific_date!).getTime())
                    .map((offDay) => (
                      <div
                        key={offDay.id}
                        className="flex items-center justify-between p-3 bg-muted rounded-md"
                      >
                        <div className="flex items-center gap-2">
                          <Badge variant="outline">
                            {new Date(offDay.specific_date!).toLocaleDateString('en-US', {
                              weekday: 'short', month: 'short', day: 'numeric', year: 'numeric'
                            })}
                          </Badge>
                          {offDay.reason && (
                            <span className="text-sm text-muted-foreground">{offDay.reason}</span>
                          )}
                        </div>
                        <Button
                          onClick={() => handleDeleteOffDay(offDay.id)}
                          size="sm"
                          variant="ghost"
                          className="text-destructive"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
