'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DollarSign, Users, Calendar, TrendingUp, Target, CheckCircle2, Zap, Trophy, FileText, Info } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import type { KPIProgress } from '@/types';

export function KPIDashboardCards() {
  const [kpiProgress, setKpiProgress] = useState<KPIProgress[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchKPIProgress();
  }, []);

  async function fetchKPIProgress() {
    try {
      // Get user's timezone
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

      const response = await fetch(`/api/kpis/progress?timezone=${encodeURIComponent(timezone)}`);
      if (response.ok) {
        const data = await response.json();
        setKpiProgress(data || []);
      }
    } catch (error) {
      console.error('Error fetching KPI progress:', error);
    } finally {
      setLoading(false);
    }
  }

  // Get motivational message based on percentage
  function getMotivationalMessage(percentage: number): string {
    if (percentage >= 100) return 'TARGET CRUSHED! 🎉';
    if (percentage >= 90) return 'Almost there!';
    if (percentage >= 75) return 'On fire! 🔥';
    if (percentage >= 50) return 'Keep pushing!';
    if (percentage >= 25) return 'Good start!';
    return "Let's go!";
  }

  // Get color based on percentage
  function getProgressColor(percentage: number): string {
    if (percentage >= 80) return 'bg-green-500';
    if (percentage >= 50) return 'bg-yellow-500';
    return 'bg-red-500';
  }

  // Get border color based on percentage
  function getBorderColor(percentage: number): string {
    if (percentage >= 80) return 'border-l-green-500';
    if (percentage >= 50) return 'border-l-yellow-500';
    return 'border-l-red-500';
  }

  // Get text color based on percentage
  function getTextColor(percentage: number): string {
    if (percentage >= 80) return 'text-green-600 dark:text-green-400';
    if (percentage >= 50) return 'text-yellow-600 dark:text-yellow-400';
    return 'text-red-600 dark:text-red-400';
  }

  // Get icon for KPI type
  function getKPIIcon(kpiType: string) {
    switch (kpiType) {
      case 'sales_target':
        return <DollarSign className="w-5 h-5" />;
      case 'contact_target':
        return <Users className="w-5 h-5" />;
      case 'meeting_target':
        return <Calendar className="w-5 h-5" />;
      case 'proposal_target':
        return <FileText className="w-5 h-5" />;
      case 'win_rate':
        return <TrendingUp className="w-5 h-5" />;
      default:
        return <Target className="w-5 h-5" />;
    }
  }

  // Format KPI label
  function getKPILabel(kpiType: string): string {
    switch (kpiType) {
      case 'sales_target':
        return 'Sales Target';
      case 'contact_target':
        return 'Contact Target';
      case 'meeting_target':
        return 'Meeting Target';
      case 'proposal_target':
        return 'Proposal Target';
      case 'win_rate':
        return 'Win Rate';
      default:
        return 'KPI';
    }
  }

  // Format value based on KPI type
  function formatValue(kpiType: string, value: number): string {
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

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6 mb-6 sm:mb-8">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i} className="animate-pulse">
            <CardHeader className="pb-3">
              <div className="h-4 bg-muted rounded w-1/2"></div>
            </CardHeader>
            <CardContent>
              <div className="h-8 bg-muted rounded w-3/4 mb-2"></div>
              <div className="h-3 bg-muted rounded w-full"></div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (kpiProgress.length === 0) {
    return (
      <div className="grid grid-cols-1 mb-6 sm:mb-8">
        <Card className="border-dashed">
          <CardContent className="py-12">
            <div className="text-center">
              <Target className="w-12 h-12 mx-auto mb-4 text-muted-foreground opacity-50" />
              <h3 className="text-lg font-semibold mb-2">No KPIs Assigned</h3>
              <p className="text-muted-foreground text-sm">
                Contact your admin to set up your performance targets
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6 mb-6 sm:mb-8">
      {kpiProgress.map((kpi) => {
        const remaining = kpi.target_value - kpi.current_value;
        const motivationalMsg = getMotivationalMessage(kpi.percentage);
        const progressColor = getProgressColor(kpi.percentage);
        const borderColor = getBorderColor(kpi.percentage);
        const textColor = getTextColor(kpi.percentage);

        return (
          <Card
            key={kpi.kpi_type}
            className={`hover:shadow-2xl transition-all duration-300 border-l-4 ${borderColor} relative overflow-hidden`}
          >
            {/* Celebration overlay for 100%+ */}
            {kpi.percentage >= 100 && (
              <div className="absolute top-0 right-0 p-2">
                <Trophy className="w-6 h-6 text-yellow-500 animate-bounce" />
              </div>
            )}

            {/* Off Day Indicator */}
            {kpi.is_today_off_day && (
              <div className="absolute top-2 left-2 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 px-2 py-1 rounded-md text-[10px] font-semibold flex items-center gap-1">
                🏖️ Off Day
              </div>
            )}

            <CardHeader className="pb-3">
              <CardTitle className="text-xs sm:text-sm font-medium text-muted-foreground flex items-center gap-2">
                {getKPIIcon(kpi.kpi_type)}
                <span className="hidden sm:inline">{getKPILabel(kpi.kpi_type)}</span>
                <span className="sm:hidden">{getKPILabel(kpi.kpi_type).split(' ')[0]}</span>
              </CardTitle>
            </CardHeader>

            <CardContent>
              {/* Current Value */}
              <div className={`text-2xl sm:text-3xl font-bold ${textColor} mb-1`}>
                {formatValue(kpi.kpi_type, kpi.current_value)}
              </div>

              {/* Target */}
              <div className="text-xs text-muted-foreground mb-3">
                of {formatValue(kpi.kpi_type, kpi.target_value)} target
              </div>

              {/* Progress Bar */}
              <div className="w-full bg-muted rounded-full h-2.5 mb-3 overflow-hidden">
                <div
                  className={`h-2.5 ${progressColor} transition-all duration-500 rounded-full relative`}
                  style={{ width: `${Math.min(kpi.percentage, 100)}%` }}
                >
                  {kpi.percentage >= 50 && (
                    <div className="absolute inset-0 bg-white/20 animate-pulse"></div>
                  )}
                </div>
              </div>

              {/* Stats Row with Working Days */}
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-1">
                  <Zap className="w-3 h-3" />
                  <span className="font-bold">{kpi.percentage.toFixed(0)}%</span>
                </div>
                <div className="text-muted-foreground flex items-center gap-1">
                  {kpi.working_days_remaining > 0 ? (
                    <>
                      <span>{kpi.working_days_remaining} working day{kpi.working_days_remaining !== 1 ? 's' : ''} left</span>
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Info className="w-3 h-3 cursor-help" />
                          </TooltipTrigger>
                          <TooltipContent side="top" className="max-w-xs">
                            <div className="space-y-1 text-xs">
                              <p className="font-semibold">Period Breakdown:</p>
                              <p>Total days: {kpi.total_days_in_period}</p>
                              <p>Off days: {kpi.total_off_days_in_period}</p>
                              <p>Working days: {kpi.working_days_in_period}</p>
                              <p className="pt-1 border-t border-border mt-1">
                                Total days left: {kpi.days_remaining}
                              </p>
                              {kpi.working_days_in_period > 0 && (
                                <p className="text-muted-foreground italic">
                                  Daily target: {formatValue(kpi.kpi_type, kpi.target_value / kpi.working_days_in_period)}
                                </p>
                              )}
                            </div>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </>
                  ) : (
                    <span>Last working day!</span>
                  )}
                </div>
              </div>

              {/* Remaining to target */}
              {remaining > 0 && (
                <div className="mt-2 text-xs text-muted-foreground">
                  <span className="font-medium">{formatValue(kpi.kpi_type, remaining)}</span> to go
                </div>
              )}

              {/* Motivational Message */}
              <div className={`mt-3 text-xs font-bold ${textColor} text-center py-1 px-2 rounded-md bg-muted/50`}>
                {motivationalMsg}
              </div>

              {/* Period indicator */}
              <div className="mt-2 text-[10px] text-muted-foreground text-center">
                {kpi.period_type.charAt(0).toUpperCase() + kpi.period_type.slice(1)} Period
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
