'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Trophy, Medal, TrendingUp, TrendingDown, Minus, DollarSign, Users, Calendar, Target, ChevronLeft, Award, Zap, Crown, Star, Flame, FileText, RefreshCw, Pause, Play } from 'lucide-react';
import type { UserLeaderboardData, TeamAggregate, KPIPeriodType, KPIType } from '@/types';
import { Logo } from '@/components/Logo';
import { ThemeToggle } from '@/components/ThemeToggle';
import { BadgeDisplay } from '@/components/badge-display';
import { UserDrillDownModal } from '@/components/user-drilldown-modal';

export default function LeaderboardPage() {
  const router = useRouter();
  const [leaderboard, setLeaderboard] = useState<UserLeaderboardData[]>([]);
  const [teamAggregate, setTeamAggregate] = useState<TeamAggregate | null>(null);
  const [loading, setLoading] = useState(true);
  const [periodType, setPeriodType] = useState<KPIPeriodType | 'all'>('all');
  const [selectedKPI, setSelectedKPI] = useState<KPIType | 'all'>('all');
  const [error, setError] = useState<string | null>(null);

  // Auto-refresh states
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [secondsUntilRefresh, setSecondsUntilRefresh] = useState(300); // 5 minutes = 300 seconds
  const REFRESH_INTERVAL = 300; // 5 minutes in seconds
  const [scrollPosition, setScrollPosition] = useState(0);

  interface Badge {
    type: string;
    name: string;
    icon: string;
    color: string;
    description: string;
    earnedAt: string;
  }

  const [badges, setBadges] = useState<Record<string, Badge[]>>({});
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [drillDownOpen, setDrillDownOpen] = useState(false);

  // Auto-refresh countdown timer and trigger
  useEffect(() => {
    if (isPaused) return;

    const countdownInterval = setInterval(() => {
      setSecondsUntilRefresh((prev) => {
        if (prev <= 1) {
          // Trigger refresh when countdown reaches 0
          handleRefresh();
          return REFRESH_INTERVAL;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(countdownInterval);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPaused]);

  // Initial fetch
  useEffect(() => {
    fetchLeaderboard();
    fetchBadges();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [periodType]);

  async function fetchLeaderboard() {
    try {
      setLoading(true);
      setError(null);

      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const response = await fetch(`/api/leaderboard?timezone=${encodeURIComponent(timezone)}&period=${periodType}`);

      if (response.status === 403) {
        setError('You do not have permission to view the team performance leaderboard');
        setLoading(false);
        return;
      }

      if (!response.ok) {
        throw new Error('Failed to fetch leaderboard data');
      }

      const data = await response.json();
      setLeaderboard(data.leaderboard || []);
      setTeamAggregate(data.team_aggregate || null);
      setLastUpdated(new Date());
    } catch (error) {
      console.error('Error fetching leaderboard:', error);
      setError('Failed to load leaderboard data');
    } finally {
      setLoading(false);
    }
  }

  async function fetchBadges() {
    try {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const response = await fetch(`/api/leaderboard/badges?timezone=${encodeURIComponent(timezone)}`);
      const data = await response.json();
      console.log('🏅 Leaderboard badges response:', data);
      setBadges(data.badges || {});
    } catch (error) {
      console.error('Error fetching badges:', error);
    }
  }

  async function handleRefresh() {
    // Save current scroll position
    const currentScroll = window.scrollY;
    setScrollPosition(currentScroll);

    setIsRefreshing(true);
    await Promise.all([fetchLeaderboard(), fetchBadges()]);
    setSecondsUntilRefresh(REFRESH_INTERVAL);
    setIsRefreshing(false);

    // Restore scroll position after a brief delay to ensure content is rendered
    setTimeout(() => {
      window.scrollTo({
        top: currentScroll,
        behavior: 'instant'
      });
    }, 100);
  }

  function togglePause() {
    setIsPaused(!isPaused);
  }

  function formatCountdown(seconds: number): string {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }

  function formatLastUpdated(date: Date | null): string {
    if (!date) return 'Never';

    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffSecs = Math.floor(diffMs / 1000);

    if (diffSecs < 60) return 'Just now';
    if (diffSecs < 3600) return `${Math.floor(diffSecs / 60)}m ago`;

    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function handleRowClick(userId: string) {
    setSelectedUserId(userId);
    setDrillDownOpen(true);
  }

  // Get color based on percentage
  function getProgressColor(percentage: number): string {
    if (percentage >= 80) return 'bg-green-500';
    if (percentage >= 50) return 'bg-yellow-500';
    return 'bg-red-500';
  }

  function getTextColor(percentage: number): string {
    if (percentage >= 80) return 'text-green-600 dark:text-green-400';
    if (percentage >= 50) return 'text-yellow-600 dark:text-yellow-400';
    return 'text-red-600 dark:text-red-400';
  }

  function getBorderColor(percentage: number): string {
    if (percentage >= 80) return 'border-l-green-500';
    if (percentage >= 50) return 'border-l-yellow-500';
    return 'border-l-red-500';
  }

  function getRowColor(percentage: number): string {
    if (percentage >= 80) return 'bg-green-50 dark:bg-green-950/20 hover:bg-green-100 dark:hover:bg-green-950/30';
    if (percentage >= 50) return 'bg-yellow-50 dark:bg-yellow-950/20 hover:bg-yellow-100 dark:hover:bg-yellow-950/30';
    return 'bg-red-50 dark:bg-red-950/20 hover:bg-red-100 dark:hover:bg-red-950/30';
  }

  function getKPIIcon(kpiType: KPIType) {
    switch (kpiType) {
      case 'sales_target':
        return <DollarSign className="w-4 h-4" />;
      case 'contact_target':
        return <Users className="w-4 h-4" />;
      case 'meeting_target':
        return <Calendar className="w-4 h-4" />;
      case 'proposal_target':
        return <FileText className="w-4 h-4" />;
      case 'win_rate':
        return <TrendingUp className="w-4 h-4" />;
    }
  }

  function formatKPIValue(kpiType: KPIType, value: number): string {
    switch (kpiType) {
      case 'sales_target':
      case 'proposal_target':
        return `${value.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
      case 'win_rate':
        return `${value.toFixed(1)}%`;
      default:
        return value.toFixed(0);
    }
  }

  function getKPILabel(kpiType: KPIType): string {
    switch (kpiType) {
      case 'sales_target':
        return 'Sales';
      case 'contact_target':
        return 'Contacts';
      case 'meeting_target':
        return 'Meetings';
      case 'proposal_target':
        return 'Proposals';
      case 'win_rate':
        return 'Win Rate';
    }
  }

  // Filter leaderboard based on selected KPI
  const filteredLeaderboard = selectedKPI === 'all'
    ? leaderboard
    : leaderboard
        .map(user => ({
          ...user,
          overall_score: user.kpis[selectedKPI]?.percentage || 0
        }))
        .sort((a, b) => b.overall_score - a.overall_score)
        .map((user, index) => ({
          ...user,
          rank: index + 1
        }));

  // Calculate totals for Sales and Proposals
  const totals = filteredLeaderboard.reduce(
    (acc, user) => {
      if (user.kpis.sales_target) {
        acc.salesCurrent += user.kpis.sales_target.current_value;
        acc.salesTarget += user.kpis.sales_target.target_value;
      }
      if (user.kpis.proposal_target) {
        acc.proposalsCurrent += user.kpis.proposal_target.current_value;
        acc.proposalsTarget += user.kpis.proposal_target.target_value;
      }
      return acc;
    },
    { salesCurrent: 0, salesTarget: 0, proposalsCurrent: 0, proposalsTarget: 0 }
  );

  if (error) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-red-600">
              <Award className="w-6 h-6" />
              Access Denied
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground mb-4">{error}</p>
            <Button onClick={() => router.push('/')} variant="outline" className="w-full">
              <ChevronLeft className="w-4 h-4 mr-2" />
              Back to Dashboard
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => router.push('/')}
                className="gap-2"
              >
                <ChevronLeft className="w-4 h-4" />
                Back
              </Button>
              <Logo width={140} height={40} className="hidden sm:block" />
              <div className="flex items-center gap-2">
                <Trophy className="w-5 h-5 sm:w-6 sm:h-6 text-yellow-500" />
                <h1 className="text-lg sm:text-2xl font-bold">Performance Leaderboard</h1>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {/* Auto-refresh controls */}
              <div className="hidden md:flex items-center gap-2 text-xs text-muted-foreground bg-muted/50 px-3 py-2 rounded-lg">
                <div className="flex flex-col items-end">
                  <div className="flex items-center gap-1.5">
                    <span className="font-medium">Next update:</span>
                    <span className={`font-mono font-bold ${isPaused ? 'text-muted-foreground' : 'text-foreground'}`}>
                      {isPaused ? 'Paused' : formatCountdown(secondsUntilRefresh)}
                    </span>
                  </div>
                  <div className="text-[10px]">
                    Last: {formatLastUpdated(lastUpdated)}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleRefresh}
                  disabled={isRefreshing}
                  className="gap-2"
                >
                  <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                  <span className="hidden sm:inline">Refresh</span>
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={togglePause}
                  className="gap-2"
                >
                  {isPaused ? (
                    <>
                      <Play className="w-4 h-4" />
                      <span className="hidden sm:inline">Resume</span>
                    </>
                  ) : (
                    <>
                      <Pause className="w-4 h-4" />
                      <span className="hidden sm:inline">Pause</span>
                    </>
                  )}
                </Button>
              </div>

              <ThemeToggle />
            </div>
          </div>

          {/* Mobile auto-refresh info */}
          <div className="md:hidden mt-3 flex items-center justify-between text-xs text-muted-foreground bg-muted/50 px-3 py-2 rounded-lg">
            <div>
              <span className="font-medium">Next update: </span>
              <span className={`font-mono font-bold ${isPaused ? 'text-muted-foreground' : 'text-foreground'}`}>
                {isPaused ? 'Paused' : formatCountdown(secondsUntilRefresh)}
              </span>
            </div>
            <div className="text-[10px]">
              Last: {formatLastUpdated(lastUpdated)}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Controls */}
        <div className="flex flex-col sm:flex-row gap-4 mb-8">
          <div className="flex-1">
            <label className="text-sm font-medium mb-2 block">Period</label>
            <Select value={periodType} onValueChange={(value) => setPeriodType(value as KPIPeriodType | 'all')}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Periods</SelectItem>
                <SelectItem value="daily">Daily</SelectItem>
                <SelectItem value="weekly">Weekly</SelectItem>
                <SelectItem value="monthly">Monthly</SelectItem>
                <SelectItem value="quarterly">Quarterly</SelectItem>
                <SelectItem value="yearly">Yearly</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex-1">
            <label className="text-sm font-medium mb-2 block">KPI Type</label>
            <Select value={selectedKPI} onValueChange={(value) => setSelectedKPI(value as KPIType | 'all')}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All KPIs</SelectItem>
                <SelectItem value="sales_target">Sales Target</SelectItem>
                <SelectItem value="contact_target">Contact Target</SelectItem>
                <SelectItem value="meeting_target">Meeting Target</SelectItem>
                <SelectItem value="proposal_target">Proposal Target</SelectItem>
                <SelectItem value="win_rate">Win Rate</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {loading ? (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[1, 2, 3].map(i => (
                <Card key={i} className="animate-pulse">
                  <CardHeader>
                    <div className="h-4 bg-muted rounded w-1/2 mb-2"></div>
                    <div className="h-8 bg-muted rounded w-3/4"></div>
                  </CardHeader>
                </Card>
              ))}
            </div>
          </div>
        ) : (
          <>
            {/* Team Aggregate Cards */}
            {teamAggregate && (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 mb-6 sm:mb-8">
                <Card className="border-l-4 border-l-blue-500">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Team Average</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-bold text-blue-600 dark:text-blue-400">
                      {teamAggregate.average_percentage.toFixed(1)}%
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      {periodType === 'all' ? 'Across all KPIs & periods' : 'Across all KPIs'}
                    </p>
                  </CardContent>
                </Card>

                <Card className="border-l-4 border-l-green-500">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Achievement Rate</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-bold text-green-600 dark:text-green-400">
                      {teamAggregate.achievement_rate.toFixed(0)}%
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      {teamAggregate.users_hitting_target} of {teamAggregate.total_users} users
                    </p>
                  </CardContent>
                </Card>

                <Card className="border-l-4 border-l-purple-500">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Total Progress</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-bold text-purple-600 dark:text-purple-400">
                      {teamAggregate.total_target > 0
                        ? ((teamAggregate.total_current / teamAggregate.total_target) * 100).toFixed(0)
                        : 0}%
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">Team combined targets</p>
                  </CardContent>
                </Card>

                <Card className="border-l-4 border-l-orange-500">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Active Users</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-bold text-orange-600 dark:text-orange-400">
                      {teamAggregate.total_users}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">With active KPIs</p>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* Podium Display for Top 3 */}
            {filteredLeaderboard.length >= 3 && (
              <div className="mb-6 sm:mb-8">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 max-w-4xl mx-auto">
                  {/* 2nd Place */}
                  <Card
                    className="mt-8 border-2 border-gray-400 relative overflow-hidden cursor-pointer hover:shadow-lg transition-all"
                    onClick={() => handleRowClick(filteredLeaderboard[1].user_id)}
                  >
                    <div className="absolute top-0 left-0 right-0 h-1 bg-gray-400"></div>
                    <CardHeader className="text-center pb-3 pt-6">
                      <div className="flex justify-center mb-2">
                        <Medal className="w-12 h-12 text-gray-400" />
                      </div>
                      <CardTitle className="text-lg">{filteredLeaderboard[1].user_name}</CardTitle>
                      <CardDescription className="text-xs">#2</CardDescription>
                      <div className="flex justify-center mt-2">
                        <BadgeDisplay badges={badges[filteredLeaderboard[1].user_id] || []} size="sm" />
                      </div>
                    </CardHeader>
                    <CardContent className="text-center">
                      <div className="text-3xl font-bold text-gray-600 dark:text-gray-400 mb-2">
                        {filteredLeaderboard[1].overall_score.toFixed(1)}%
                      </div>
                      {selectedKPI === 'all' && (
                        <div className="flex justify-center gap-1 flex-wrap">
                          {Object.entries(filteredLeaderboard[1].kpis).map(([type, kpi]) => (
                            <Badge key={type} variant="outline" className="text-xs">
                              {kpi!.percentage.toFixed(0)}%
                            </Badge>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {/* 1st Place */}
                  <Card
                    className="border-4 border-yellow-500 relative overflow-hidden transform scale-105 cursor-pointer hover:shadow-2xl transition-all"
                    onClick={() => handleRowClick(filteredLeaderboard[0].user_id)}
                  >
                    <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-yellow-400 via-yellow-500 to-yellow-400"></div>
                    {filteredLeaderboard[0].overall_score >= 100 && (
                      <div className="absolute top-2 right-2">
                        <Trophy className="w-6 h-6 text-yellow-500 animate-bounce" />
                      </div>
                    )}
                    <CardHeader className="text-center pb-3 pt-6">
                      <div className="flex justify-center mb-2">
                        <Crown className="w-16 h-16 text-yellow-500" />
                      </div>
                      <CardTitle className="text-xl">{filteredLeaderboard[0].user_name}</CardTitle>
                      <CardDescription className="text-xs font-bold">#1 CHAMPION</CardDescription>
                      <div className="flex justify-center mt-2">
                        <BadgeDisplay badges={badges[filteredLeaderboard[0].user_id] || []} size="md" />
                      </div>
                    </CardHeader>
                    <CardContent className="text-center">
                      <div className="text-4xl font-bold text-yellow-600 dark:text-yellow-400 mb-2">
                        {filteredLeaderboard[0].overall_score.toFixed(1)}%
                      </div>
                      {selectedKPI === 'all' && (
                        <div className="flex justify-center gap-1 flex-wrap">
                          {Object.entries(filteredLeaderboard[0].kpis).map(([type, kpi]) => (
                            <Badge key={type} variant="outline" className="text-xs border-yellow-500">
                              {kpi!.percentage.toFixed(0)}%
                            </Badge>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {/* 3rd Place */}
                  <Card
                    className="mt-8 border-2 border-orange-600 relative overflow-hidden cursor-pointer hover:shadow-lg transition-all"
                    onClick={() => handleRowClick(filteredLeaderboard[2].user_id)}
                  >
                    <div className="absolute top-0 left-0 right-0 h-1 bg-orange-600"></div>
                    <CardHeader className="text-center pb-3 pt-6">
                      <div className="flex justify-center mb-2">
                        <Medal className="w-12 h-12 text-orange-600" />
                      </div>
                      <CardTitle className="text-lg">{filteredLeaderboard[2].user_name}</CardTitle>
                      <CardDescription className="text-xs">#3</CardDescription>
                      <div className="flex justify-center mt-2">
                        <BadgeDisplay badges={badges[filteredLeaderboard[2].user_id] || []} size="sm" />
                      </div>
                    </CardHeader>
                    <CardContent className="text-center">
                      <div className="text-3xl font-bold text-orange-600 dark:text-orange-400 mb-2">
                        {filteredLeaderboard[2].overall_score.toFixed(1)}%
                      </div>
                      {selectedKPI === 'all' && (
                        <div className="flex justify-center gap-1 flex-wrap">
                          {Object.entries(filteredLeaderboard[2].kpis).map(([type, kpi]) => (
                            <Badge key={type} variant="outline" className="text-xs">
                              {kpi!.percentage.toFixed(0)}%
                            </Badge>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              </div>
            )}

            {/* Rankings Table */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Target className="w-5 h-5" />
                  {selectedKPI === 'all' ? 'Complete Performance Rankings' : `${getKPILabel(selectedKPI as KPIType)} Rankings`}
                </CardTitle>
                <CardDescription>
                  {selectedKPI === 'all'
                    ? periodType === 'all'
                      ? 'Overall score is the average performance across all active KPIs (all periods)'
                      : 'Overall score is the average performance across all active KPIs'
                    : 'Rankings based on selected KPI performance'}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm sm:text-base">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left p-2 sm:p-3 font-semibold text-xs sm:text-sm">Rank</th>
                        <th className="text-left p-2 sm:p-3 font-semibold text-xs sm:text-sm">User</th>
                        <th className="text-center p-2 sm:p-3 font-semibold text-xs sm:text-sm">Overall</th>
                        {selectedKPI === 'all' && (
                          <>
                            <th className="text-center p-2 sm:p-3 font-semibold text-xs sm:text-sm">
                              <div className="flex items-center justify-center gap-1">
                                <DollarSign className="w-3 h-3 sm:w-4 sm:h-4" />
                                <span className="hidden sm:inline">Sales</span>
                                <span className="sm:hidden">$</span>
                              </div>
                            </th>
                            <th className="text-center p-2 sm:p-3 font-semibold text-xs sm:text-sm">
                              <div className="flex items-center justify-center gap-1">
                                <Users className="w-3 h-3 sm:w-4 sm:h-4" />
                                <span className="hidden sm:inline">Contacts</span>
                                <span className="sm:hidden">C</span>
                              </div>
                            </th>
                            <th className="text-center p-2 sm:p-3 font-semibold text-xs sm:text-sm">
                              <div className="flex items-center justify-center gap-1">
                                <Calendar className="w-3 h-3 sm:w-4 sm:h-4" />
                                <span className="hidden sm:inline">Meetings</span>
                                <span className="sm:hidden">M</span>
                              </div>
                            </th>
                            <th className="text-center p-2 sm:p-3 font-semibold text-xs sm:text-sm">
                              <div className="flex items-center justify-center gap-1">
                                <FileText className="w-3 h-3 sm:w-4 sm:h-4" />
                                <span className="hidden sm:inline">Proposals</span>
                                <span className="sm:hidden">P</span>
                              </div>
                            </th>
                            <th className="text-center p-2 sm:p-3 font-semibold text-xs sm:text-sm">
                              <div className="flex items-center justify-center gap-1">
                                <TrendingUp className="w-3 h-3 sm:w-4 sm:h-4" />
                                <span className="hidden sm:inline">Win Rate</span>
                                <span className="sm:hidden">W</span>
                              </div>
                            </th>
                          </>
                        )}
                        <th className="text-center p-2 sm:p-3 font-semibold text-xs sm:text-sm hidden sm:table-cell">Progress</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredLeaderboard.map((user) => (
                        <tr
                          key={user.user_id}
                          className={`border-b transition-colors cursor-pointer ${getRowColor(user.overall_score)}`}
                          onClick={() => handleRowClick(user.user_id)}
                        >
                          <td className="p-2 sm:p-3">
                            <div className="flex items-center gap-1 sm:gap-2">
                              {user.rank === 1 && <Crown className="w-4 h-4 sm:w-5 sm:h-5 text-yellow-500" />}
                              {user.rank === 2 && <Medal className="w-4 h-4 sm:w-5 sm:h-5 text-gray-400" />}
                              {user.rank === 3 && <Medal className="w-4 h-4 sm:w-5 sm:h-5 text-orange-600" />}
                              <span className="font-bold text-sm sm:text-lg">#{user.rank}</span>
                            </div>
                          </td>
                          <td className="p-2 sm:p-3">
                            <div className="flex items-center gap-2 sm:gap-3">
                              <div className="flex-1 min-w-0">
                                <div className="font-semibold text-sm sm:text-base truncate">{user.user_name}</div>
                                <div className="text-xs text-muted-foreground truncate hidden sm:block">{user.user_email}</div>
                              </div>
                              <BadgeDisplay badges={badges[user.user_id] || []} size="sm" />
                            </div>
                          </td>
                          <td className="p-2 sm:p-3 text-center">
                            <div className={`text-lg sm:text-2xl font-bold ${getTextColor(user.overall_score)}`}>
                              {user.overall_score.toFixed(1)}%
                            </div>
                          </td>
                          {selectedKPI === 'all' && (
                            <>
                              <td className="p-2 sm:p-3 text-center">
                                {user.kpis.sales_target ? (
                                  <div>
                                    <div className={`font-bold text-sm sm:text-base ${getTextColor(user.kpis.sales_target.percentage)}`}>
                                      {user.kpis.sales_target.percentage.toFixed(0)}%
                                    </div>
                                    <div className="text-xs text-muted-foreground hidden sm:block">
                                      {formatKPIValue('sales_target', user.kpis.sales_target.current_value)} / {formatKPIValue('sales_target', user.kpis.sales_target.target_value)}
                                    </div>
                                  </div>
                                ) : (
                                  <span className="text-muted-foreground">-</span>
                                )}
                              </td>
                              <td className="p-3 text-center">
                                {user.kpis.contact_target ? (
                                  <div>
                                    <div className={`font-bold ${getTextColor(user.kpis.contact_target.percentage)}`}>
                                      {user.kpis.contact_target.percentage.toFixed(0)}%
                                    </div>
                                    <div className="text-xs text-muted-foreground">
                                      {user.kpis.contact_target.current_value} / {user.kpis.contact_target.target_value}
                                    </div>
                                  </div>
                                ) : (
                                  <span className="text-muted-foreground">-</span>
                                )}
                              </td>
                              <td className="p-3 text-center">
                                {user.kpis.meeting_target ? (
                                  <div>
                                    <div className={`font-bold ${getTextColor(user.kpis.meeting_target.percentage)}`}>
                                      {user.kpis.meeting_target.percentage.toFixed(0)}%
                                    </div>
                                    <div className="text-xs text-muted-foreground">
                                      {user.kpis.meeting_target.current_value} / {user.kpis.meeting_target.target_value}
                                    </div>
                                  </div>
                                ) : (
                                  <span className="text-muted-foreground">-</span>
                                )}
                              </td>
                              <td className="p-3 text-center">
                                {user.kpis.proposal_target ? (
                                  <div>
                                    <div className={`font-bold ${getTextColor(user.kpis.proposal_target.percentage)}`}>
                                      {user.kpis.proposal_target.percentage.toFixed(0)}%
                                    </div>
                                    <div className="text-xs text-muted-foreground">
                                      {formatKPIValue('proposal_target', user.kpis.proposal_target.current_value)} / {formatKPIValue('proposal_target', user.kpis.proposal_target.target_value)}
                                    </div>
                                  </div>
                                ) : (
                                  <span className="text-muted-foreground">-</span>
                                )}
                              </td>
                              <td className="p-3 text-center">
                                {user.kpis.win_rate ? (
                                  <div>
                                    <div className={`font-bold ${getTextColor(user.kpis.win_rate.percentage)}`}>
                                      {user.kpis.win_rate.percentage.toFixed(0)}%
                                    </div>
                                    <div className="text-xs text-muted-foreground">
                                      {user.kpis.win_rate.current_value.toFixed(1)}% / {user.kpis.win_rate.target_value}%
                                    </div>
                                  </div>
                                ) : (
                                  <span className="text-muted-foreground">-</span>
                                )}
                              </td>
                            </>
                          )}
                          <td className="p-2 sm:p-3 hidden sm:table-cell">
                            <div className="w-full bg-muted rounded-full h-3 overflow-hidden">
                              <div
                                className={`h-3 ${getProgressColor(user.overall_score)} transition-all duration-500`}
                                style={{ width: `${Math.min(user.overall_score, 100)}%` }}
                              ></div>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {/* Totals Row */}
                      {filteredLeaderboard.length > 0 && selectedKPI === 'all' && (
                        <tr className="border-t-2 border-primary bg-muted/50 font-bold">
                          <td className="p-2 sm:p-3" colSpan={3}>
                            <div className="text-sm sm:text-base">TOTAL</div>
                          </td>
                          <td className="p-2 sm:p-3 text-center">
                            <div>
                              <div className="text-sm sm:text-base">
                                {totals.salesTarget > 0
                                  ? ((totals.salesCurrent / totals.salesTarget) * 100).toFixed(0)
                                  : 0}%
                              </div>
                              <div className="text-xs text-muted-foreground hidden sm:block">
                                {totals.salesCurrent.toLocaleString('en-US', { maximumFractionDigits: 0 })} / {totals.salesTarget.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                              </div>
                            </div>
                          </td>
                          <td className="p-2 sm:p-3 text-center">
                            <span className="text-muted-foreground">-</span>
                          </td>
                          <td className="p-2 sm:p-3 text-center">
                            <span className="text-muted-foreground">-</span>
                          </td>
                          <td className="p-2 sm:p-3 text-center">
                            <div>
                              <div className="text-sm sm:text-base">
                                {totals.proposalsTarget > 0
                                  ? ((totals.proposalsCurrent / totals.proposalsTarget) * 100).toFixed(0)
                                  : 0}%
                              </div>
                              <div className="text-xs text-muted-foreground hidden sm:block">
                                {totals.proposalsCurrent.toLocaleString('en-US', { maximumFractionDigits: 0 })} / {totals.proposalsTarget.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                              </div>
                            </div>
                          </td>
                          <td className="p-2 sm:p-3 text-center">
                            <span className="text-muted-foreground">-</span>
                          </td>
                          <td className="p-2 sm:p-3 hidden sm:table-cell">
                            <span className="text-muted-foreground">-</span>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>

                  {filteredLeaderboard.length === 0 && (
                    <div className="text-center py-12">
                      <Target className="w-12 h-12 mx-auto mb-4 text-muted-foreground opacity-50" />
                      <h3 className="text-lg font-semibold mb-2">No Performance Data</h3>
                      <p className="text-muted-foreground text-sm">
                        No users have active KPIs for the selected period
                      </p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </main>

      {/* User Drill-Down Modal */}
      <UserDrillDownModal
        userId={selectedUserId}
        open={drillDownOpen}
        onOpenChange={setDrillDownOpen}
      />
    </div>
  );
}
