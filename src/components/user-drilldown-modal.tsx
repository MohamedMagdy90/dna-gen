"use client";

import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BadgeDisplay } from "./badge-display";
import { TrendIndicator } from "./trend-indicator";
import { PerformanceChart } from "./performance-chart";
import { HeatMapCalendar } from "./heat-map-calendar";
import { Calendar, TrendingUp, Activity, Award, BarChart3, Target } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";

interface UserDrillDownModalProps {
  userId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface Badge {
  type: string;
  name: string;
  icon: string;
  color: string;
  description: string;
  earnedAt: string;
}

interface UserData {
  user: {
    id: string;
    full_name: string;
    email: string;
    role: string;
  };
  kpis: Array<{
    id: string;
    kpi_type: string;
    target_value: number;
    period_type: string;
    progress: {
      current_value: number;
      achievement_percentage: number;
      remaining_value: number;
    };
  }>;
  recentActivity: Array<{
    id: string;
    created_at: string;
    new_status: string;
    company: {
      company_name: string;
      deal_value?: number;
    };
    company_id: string;
  }>;
  activitySummary: {
    totalChanges: number;
    contacted: number;
    qualified: number;
    proposal: number;
    won: number;
    lost: number;
  };
  heatMap: Array<{
    date: string;
    count: number;
    intensity: number;
  }>;
  teamComparison: {
    userAverage: number;
    teamAverage: number;
  };
}

interface HistoricalData {
  dataPoints: Array<{
    date: string;
    value: number;
    target: number;
  }>;
  granularity: 'daily' | 'weekly' | 'monthly' | 'quarterly';
  dateRange: {
    from: string;
    to: string;
  };
}

export function UserDrillDownModal({ userId, open, onOpenChange }: UserDrillDownModalProps) {
  const [userData, setUserData] = useState<UserData | null>(null);
  const [badges, setBadges] = useState<Badge[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingChart, setLoadingChart] = useState(false);
  const [teamBadgeAverage, setTeamBadgeAverage] = useState<number>(0);
  const [historicalData, setHistoricalData] = useState<HistoricalData | null>(null);
  const [selectedKpiType, setSelectedKpiType] = useState<string>('sales_target');
  const [datePreset, setDatePreset] = useState<string>('last30days');

  useEffect(() => {
    if (open && userId) {
      // Reset data when opening modal with new user
      setUserData(null);
      setHistoricalData(null);
      fetchUserData();
      fetchBadges();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, userId]);

  useEffect(() => {
    if (userId && selectedKpiType) {
      fetchHistoricalData();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, selectedKpiType, datePreset]);

  const fetchUserData = async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const response = await fetch(`/api/leaderboard/user/${userId}?timezone=${encodeURIComponent(timezone)}`);
      const data = await response.json();
      setUserData(data);
    } catch (error) {
      console.error('Error fetching user data:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchBadges = async () => {
    try {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const response = await fetch(`/api/leaderboard/badges?timezone=${encodeURIComponent(timezone)}`);
      const data = await response.json();
      console.log('🏅 Badges API response:', data);

      if (data.badges) {
        // Set current user's badges
        if (userId) {
          console.log(`🏅 Badges for user ${userId}:`, data.badges[userId]);
          setBadges(data.badges[userId] || []);
        }

        // Calculate team average badge count
        const allBadgeCounts = Object.values(data.badges).map((userBadges: Badge[]) => userBadges.length);
        const totalUsers = allBadgeCounts.length;
        const totalBadges = allBadgeCounts.reduce((sum: number, count: number) => sum + count, 0);
        const average = totalUsers > 0 ? totalBadges / totalUsers : 0;
        setTeamBadgeAverage(average);

        console.log(`🏅 Team average: ${average.toFixed(1)} badges (${totalBadges} badges across ${totalUsers} users)`);
      }
    } catch (error) {
      console.error('Error fetching badges:', error);
    }
  };

  const fetchHistoricalData = async () => {
    if (!userId || !selectedKpiType) return;
    setLoadingChart(true);
    try {
      const response = await fetch(
        `/api/leaderboard/historical?userId=${userId}&kpiType=${selectedKpiType}&preset=${datePreset}`
      );
      const data = await response.json();
      setHistoricalData(data);
    } catch (error) {
      console.error('Error fetching historical data:', error);
    } finally {
      setLoadingChart(false);
    }
  };

  const getKpiTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      sales_target: 'Sales Target',
      contact_target: 'Contact Target',
      meeting_target: 'Meeting Target',
      proposal_target: 'Proposal Target',
      win_rate: 'Win Rate'
    };
    return labels[type] || type;
  };

  const getPeriodLabel = (period: string) => {
    const labels: Record<string, string> = {
      daily: 'Daily',
      weekly: 'Weekly',
      monthly: 'Monthly',
      quarterly: 'Quarterly',
      yearly: 'Yearly'
    };
    return labels[period] || period;
  };

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      contacted: 'bg-blue-100 text-blue-800 border-blue-200',
      qualified: 'bg-purple-100 text-purple-800 border-purple-200',
      proposal: 'bg-yellow-100 text-yellow-800 border-yellow-200',
      won: 'bg-green-100 text-green-800 border-green-200',
      lost: 'bg-red-100 text-red-800 border-red-200'
    };
    return colors[status] || 'bg-gray-100 text-gray-800 border-gray-200';
  };

  if (!userData && loading) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
          <div className="flex items-center justify-center h-96">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
              <p className="text-gray-500">Loading performance data...</p>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  if (!userData) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <DialogTitle className="text-2xl flex items-center gap-3">
                {userData.user.full_name}
                <BadgeDisplay badges={badges} size="md" />
                {badges.length === 0 && (
                  <span className="text-xs text-gray-400 font-normal">(no badges yet)</span>
                )}
              </DialogTitle>
              <p className="text-sm text-gray-500 mt-1">{userData.user.email}</p>
            </div>
            <div className="text-right">
              <div className="text-sm text-gray-500">Average Achievement</div>
              <div className="text-2xl font-bold text-blue-600">
                {userData.teamComparison?.userAverage.toFixed(1)}%
              </div>
            </div>
          </div>
        </DialogHeader>

        <Tabs defaultValue="overview" className="w-full">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="overview" className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4" />
              Overview
            </TabsTrigger>
            <TabsTrigger value="trends" className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4" />
              Trends
            </TabsTrigger>
            <TabsTrigger value="activity" className="flex items-center gap-2">
              <Activity className="w-4 h-4" />
              Activity
            </TabsTrigger>
            <TabsTrigger value="heatmap" className="flex items-center gap-2">
              <Calendar className="w-4 h-4" />
              Heat Map
            </TabsTrigger>
            <TabsTrigger value="badges" className="flex items-center gap-2">
              <Award className="w-4 h-4" />
              Badges
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6 mt-6">
            {/* KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {userData.kpis.map((kpi) => (
                <div
                  key={kpi.id}
                  className="bg-gradient-to-br from-white to-gray-50 dark:from-gray-800 dark:to-gray-900 rounded-lg p-4 border border-gray-200 dark:border-gray-700 shadow-sm"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="text-xs text-gray-600 dark:text-gray-400 font-medium">
                      {getKpiTypeLabel(kpi.kpi_type)}
                    </div>
                    <div className="text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-500 text-white shadow-sm">
                      {getPeriodLabel(kpi.period_type)}
                    </div>
                  </div>
                  <div className="flex items-baseline gap-2 mb-2">
                    <span className="text-2xl font-bold">
                      {kpi.progress.current_value.toLocaleString()}
                    </span>
                    <span className="text-sm text-gray-500">
                      / {kpi.target_value.toLocaleString()}
                    </span>
                  </div>
                  <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2 mb-2">
                    <div
                      className={`h-2 rounded-full transition-all duration-500 ${
                        kpi.progress.achievement_percentage >= 100
                          ? 'bg-green-500'
                          : kpi.progress.achievement_percentage >= 75
                          ? 'bg-blue-500'
                          : kpi.progress.achievement_percentage >= 50
                          ? 'bg-yellow-500'
                          : 'bg-red-500'
                      }`}
                      style={{ width: `${Math.min(kpi.progress.achievement_percentage, 100)}%` }}
                    />
                  </div>
                  <div className="text-sm font-semibold">
                    {kpi.progress.achievement_percentage.toFixed(1)}%
                  </div>
                </div>
              ))}
            </div>

            {/* Activity Summary */}
            <div className="bg-white dark:bg-gray-800 rounded-lg p-6 border border-gray-200 dark:border-gray-700">
              <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <Activity className="w-5 h-5" />
                Recent Activity (Last 30 Days)
              </h3>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-gray-900 dark:text-white">
                    {userData.activitySummary.totalChanges}
                  </div>
                  <div className="text-xs text-gray-500">Total Changes</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-blue-600">
                    {userData.activitySummary.contacted}
                  </div>
                  <div className="text-xs text-gray-500">Contacted</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-purple-600">
                    {userData.activitySummary.qualified}
                  </div>
                  <div className="text-xs text-gray-500">Qualified</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-yellow-600">
                    {userData.activitySummary.proposal}
                  </div>
                  <div className="text-xs text-gray-500">Proposal</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-600">
                    {userData.activitySummary.won}
                  </div>
                  <div className="text-xs text-gray-500">Won</div>
                </div>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="trends" className="space-y-6 mt-6">
            <div className="flex items-center gap-4 mb-4">
              <Select value={selectedKpiType} onValueChange={setSelectedKpiType}>
                <SelectTrigger className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="sales_target">Sales Target</SelectItem>
                  <SelectItem value="contact_target">Contact Target</SelectItem>
                  <SelectItem value="meeting_target">Meeting Target</SelectItem>
                  <SelectItem value="proposal_target">Proposal Target</SelectItem>
                  <SelectItem value="win_rate">Win Rate</SelectItem>
                </SelectContent>
              </Select>

              <Select value={datePreset} onValueChange={setDatePreset}>
                <SelectTrigger className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="last7days">Last 7 Days</SelectItem>
                  <SelectItem value="last30days">Last 30 Days</SelectItem>
                  <SelectItem value="last3months">Last 3 Months</SelectItem>
                  <SelectItem value="last6months">Last 6 Months</SelectItem>
                  <SelectItem value="lastyear">Last Year</SelectItem>
                  <SelectItem value="ytd">Year to Date</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-lg p-6 border border-gray-200 dark:border-gray-700">
              <h3 className="text-lg font-semibold mb-4">
                {getKpiTypeLabel(selectedKpiType)} Performance
              </h3>
              {loadingChart ? (
                <div className="h-96 flex flex-col items-center justify-center">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mb-4"></div>
                  <p className="text-gray-500 text-sm">Loading chart data...</p>
                </div>
              ) : historicalData?.dataPoints && historicalData.dataPoints.length > 0 ? (
                <PerformanceChart
                  data={historicalData.dataPoints}
                  type="area"
                  showTarget={true}
                  height={400}
                />
              ) : (
                <div className="h-96 flex items-center justify-center text-gray-500">
                  No data available for selected period
                </div>
              )}
              {historicalData && (
                <div className="mt-4 text-xs text-gray-500">
                  Showing {historicalData.granularity} data from{' '}
                  {format(new Date(historicalData.dateRange.from), 'MMM d, yyyy')} to{' '}
                  {format(new Date(historicalData.dateRange.to), 'MMM d, yyyy')}
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="activity" className="space-y-4 mt-6">
            <div className="bg-white dark:bg-gray-800 rounded-lg p-6 border border-gray-200 dark:border-gray-700 max-h-[600px] overflow-y-auto">
              <h3 className="text-lg font-semibold mb-4">Activity Timeline</h3>
              <div className="space-y-3">
                {userData.recentActivity.map((activity, index: number) => (
                  <div
                    key={index}
                    className="flex items-start gap-3 p-3 rounded-lg bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700"
                  >
                    <div className="flex-shrink-0 w-2 h-2 rounded-full bg-blue-500 mt-2" />
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-medium">{activity.company?.company_name}</span>
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium border ${getStatusColor(activity.new_status)}`}>
                          {activity.new_status}
                        </span>
                      </div>
                      <div className="text-xs text-gray-500">
                        {format(new Date(activity.created_at), 'MMM d, yyyy h:mm a')}
                      </div>
                      {activity.company?.deal_value && (
                        <div className="text-xs text-gray-600 dark:text-gray-400 mt-1">
                          Deal Value: {activity.company.deal_value.toLocaleString()} SAR
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="heatmap" className="space-y-6 mt-6">
            <div className="bg-white dark:bg-gray-800 rounded-lg p-6 border border-gray-200 dark:border-gray-700">
              <h3 className="text-lg font-semibold mb-4">Annual Activity Heat Map</h3>
              <HeatMapCalendar
                data={userData.heatMap || []}
                year={new Date().getFullYear()}
              />
            </div>
          </TabsContent>

          <TabsContent value="badges" className="space-y-6 mt-6">
            {/* Badge Collection Progress */}
            <div className="bg-gradient-to-br from-yellow-50 to-orange-50 dark:from-yellow-950/20 dark:to-orange-950/20 rounded-lg p-6 border-2 border-yellow-500/30">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-bold flex items-center gap-2">
                  <Award className="w-6 h-6 text-yellow-600" />
                  Badge Collection
                </h3>
                <div className="text-right">
                  <div className="text-3xl font-bold text-yellow-600">
                    {badges.length}/9
                  </div>
                  <div className="text-xs text-muted-foreground">Badges Earned</div>
                </div>
              </div>
              <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-4 mb-2">
                <div
                  className="h-4 rounded-full bg-gradient-to-r from-yellow-400 to-orange-500 transition-all duration-500"
                  style={{ width: `${(badges.length / 9) * 100}%` }}
                />
              </div>
              <div className="text-sm text-muted-foreground">
                {badges.length === 9 ? (
                  <span className="text-yellow-600 dark:text-yellow-400 font-bold">
                    🎉 Complete Collection! You're a legend!
                  </span>
                ) : (
                  <span>
                    {9 - badges.length} more badge{9 - badges.length !== 1 ? 's' : ''} to unlock the full collection!
                  </span>
                )}
              </div>
            </div>

            {/* Earned Badges Timeline */}
            {badges.length > 0 && (
              <div className="bg-white dark:bg-gray-800 rounded-lg p-6 border border-gray-200 dark:border-gray-700">
                <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-green-500" />
                  Achievement Timeline
                </h3>
                <div className="space-y-3">
                  {badges
                    .sort((a, b) => new Date(b.earnedAt).getTime() - new Date(a.earnedAt).getTime())
                    .map((badge, index) => {
                      const isRecent = new Date(badge.earnedAt) > new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
                      return (
                        <div
                          key={`${badge.type}-${index}`}
                          className={`flex items-start gap-4 p-4 rounded-lg border transition-all ${
                            isRecent
                              ? 'bg-green-50 dark:bg-green-950/20 border-green-500/30'
                              : 'bg-gray-50 dark:bg-gray-900 border-gray-200 dark:border-gray-700'
                          }`}
                        >
                          <div className={`text-4xl ${isRecent ? 'animate-bounce' : ''}`}>
                            {badge.icon}
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="font-bold text-lg">{badge.name}</span>
                              {isRecent && (
                                <span className="px-2 py-0.5 text-xs font-bold bg-green-500 text-white rounded-full">
                                  NEW!
                                </span>
                              )}
                            </div>
                            <p className="text-sm text-muted-foreground mb-1">{badge.description}</p>
                            <p className="text-xs text-muted-foreground">
                              Earned on {format(new Date(badge.earnedAt), 'MMMM d, yyyy \'at\' h:mm a')}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

            {/* Next Badge to Unlock */}
            {badges.length < 9 && userData.kpis && userData.kpis.length > 0 && (
              <div className="bg-gradient-to-br from-blue-50 to-purple-50 dark:from-blue-950/20 dark:to-purple-950/20 rounded-lg p-6 border-2 border-blue-500/30">
                <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                  <Target className="w-5 h-5 text-blue-500" />
                  Next Milestone
                </h3>

                {(() => {
                  const earnedBadgeTypes = new Set(badges.map(b => b.type));
                  const maxAchievement = Math.max(...userData.kpis.map(kpi => kpi.progress.achievement_percentage));

                  // Determine next badge to unlock
                  let nextBadge = null;
                  let progress = 0;

                  if (maxAchievement < 80 && !earnedBadgeTypes.has('consistent')) {
                    nextBadge = { icon: '💎', name: 'Consistent Performer', requirement: 80, description: 'Reach 80% on any KPI' };
                    progress = (maxAchievement / 80) * 100;
                  } else if (maxAchievement < 90 && !earnedBadgeTypes.has('sharpshooter')) {
                    nextBadge = { icon: '🎯', name: 'Sharpshooter', requirement: 90, description: 'Reach 90% on any KPI' };
                    progress = (maxAchievement / 90) * 100;
                  } else if (maxAchievement < 100 && !earnedBadgeTypes.has('champion')) {
                    nextBadge = { icon: '🥇', name: 'Champion', requirement: 100, description: 'Hit 100% on any KPI' };
                    progress = maxAchievement;
                  } else if (maxAchievement < 150 && !earnedBadgeTypes.has('overachiever')) {
                    nextBadge = { icon: '🚀', name: 'Overachiever', requirement: 150, description: 'Reach 150% on any KPI' };
                    progress = (maxAchievement / 150) * 100;
                  }

                  if (nextBadge) {
                    const needMore = nextBadge.requirement - maxAchievement;
                    return (
                      <div className="space-y-3">
                        <div className="flex items-center gap-4">
                          <div className="text-5xl">{nextBadge.icon}</div>
                          <div className="flex-1">
                            <div className="font-bold text-xl mb-1">{nextBadge.name}</div>
                            <p className="text-sm text-muted-foreground">{nextBadge.description}</p>
                          </div>
                        </div>
                        <div>
                          <div className="flex items-center justify-between mb-2 text-sm">
                            <span>Your best: {maxAchievement.toFixed(1)}%</span>
                            <span className="font-bold text-blue-600">
                              {needMore > 0 ? `${needMore.toFixed(1)}% to go!` : 'Almost there!'}
                            </span>
                          </div>
                          <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-3">
                            <div
                              className="h-3 rounded-full bg-gradient-to-r from-blue-500 to-purple-500 transition-all duration-500"
                              style={{ width: `${Math.min(progress, 100)}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <p className="text-muted-foreground">
                      Great job! Keep up your performance to unlock more exclusive badges.
                    </p>
                  );
                })()}
              </div>
            )}

            {/* Team Comparison */}
            <div className="bg-white dark:bg-gray-800 rounded-lg p-6 border border-gray-200 dark:border-gray-700">
              <h3 className="text-lg font-semibold mb-4">Team Comparison</h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="text-center p-4 bg-blue-50 dark:bg-blue-950/20 rounded-lg border border-blue-200 dark:border-blue-800">
                  <div className="text-3xl font-bold text-blue-600">{badges.length}</div>
                  <div className="text-sm text-muted-foreground">Your Badges</div>
                </div>
                <div className="text-center p-4 bg-gray-50 dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700">
                  <div className="text-3xl font-bold text-gray-600">{teamBadgeAverage.toFixed(1)}</div>
                  <div className="text-sm text-muted-foreground">Team Average</div>
                </div>
              </div>
              <div className="mt-4 text-center">
                {badges.length > teamBadgeAverage ? (
                  <p className="text-sm text-green-600 dark:text-green-400 font-medium">
                    🏆 Above team average! You're a top performer!
                  </p>
                ) : badges.length === 0 && teamBadgeAverage === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Be the first to earn a badge on the team!
                  </p>
                ) : badges.length < teamBadgeAverage ? (
                  <p className="text-sm text-yellow-600 dark:text-yellow-400 font-medium">
                    💪 {(teamBadgeAverage - badges.length).toFixed(1)} badges away from team average!
                  </p>
                ) : (
                  <p className="text-sm text-blue-600 dark:text-blue-400 font-medium">
                    👏 On par with the team! Keep it up!
                  </p>
                )}
              </div>
            </div>

            {/* Empty State */}
            {badges.length === 0 && (
              <div className="bg-white dark:bg-gray-800 rounded-lg p-12 border-2 border-dashed border-gray-300 dark:border-gray-700 text-center">
                <div className="text-6xl mb-4">🎯</div>
                <h3 className="text-xl font-bold mb-2">No Badges Yet</h3>
                <p className="text-muted-foreground mb-4">
                  Start achieving your KPI targets to unlock exclusive achievement badges!
                </p>
                <div className="text-sm text-muted-foreground">
                  Earn badges by reaching 80%, 90%, 100%, or even 150% of your targets.
                </div>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
