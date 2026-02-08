"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Trophy, Sparkles, Lock, TrendingUp, Award } from "lucide-react";
import { format } from "date-fns";

interface BadgeItem {
  type: string;
  name: string;
  icon: string;
  color: string;
  description: string;
  earnedAt: string;
}

interface BadgeTrophyCaseProps {
  userId: string;
}

const ALL_BADGES = [
  { type: 'overachiever', name: 'Overachiever', icon: '🚀', color: 'purple', description: '150%+ of target', requirement: '150%+ achievement' },
  { type: 'champion', name: 'Champion', icon: '🥇', color: 'gold', description: '100%+ achievement', requirement: '100%+ achievement' },
  { type: 'perfect', name: 'Perfect Score', icon: '⚡', color: 'yellow', description: 'Hit target exactly', requirement: '99.5-100.5% achievement' },
  { type: 'sharpshooter', name: 'Sharpshooter', icon: '🎯', color: 'blue', description: 'So close to target!', requirement: '90-99% achievement' },
  { type: 'consistent', name: 'Consistent Performer', icon: '💎', color: 'green', description: 'Steady performance', requirement: '80-89% achievement' },
  { type: 'on_fire', name: 'On Fire', icon: '🔥', color: 'red', description: 'Multiple KPIs above 100%', requirement: '3+ KPIs above 100%' },
  { type: 'rising_star', name: 'Rising Star', icon: '🌟', color: 'blue', description: 'Strong upward trajectory', requirement: '70%+ average' },
  { type: 'all_rounder', name: 'All-Rounder', icon: '⭐', color: 'green', description: 'Excellent across all KPIs', requirement: '80%+ on all KPIs' },
  { type: 'team_leader', name: 'Team Leader', icon: '👑', color: 'gold', description: 'Top overall performer', requirement: 'Be #1 performer' },
];

export function BadgeTrophyCase({ userId }: BadgeTrophyCaseProps) {
  const [earnedBadges, setEarnedBadges] = useState<BadgeItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchBadges();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  async function fetchBadges() {
    try {
      setLoading(true);
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const response = await fetch(`/api/leaderboard/badges?timezone=${encodeURIComponent(timezone)}`);
      const data = await response.json();

      if (data.badges && data.badges[userId]) {
        // Sort by earned date, newest first
        const sorted = [...data.badges[userId]].sort((a, b) =>
          new Date(b.earnedAt).getTime() - new Date(a.earnedAt).getTime()
        );
        setEarnedBadges(sorted);
      }
    } catch (error) {
      console.error('Error fetching badges:', error);
    } finally {
      setLoading(false);
    }
  }

  const earnedBadgeTypes = new Set(earnedBadges.map(b => b.type));
  const collectionProgress = (earnedBadges.length / ALL_BADGES.length) * 100;
  const recentlyEarned = earnedBadges.filter(b => {
    const earnedDate = new Date(b.earnedAt);
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    return earnedDate > sevenDaysAgo;
  });

  const getColorClasses = (color: string) => {
    const colors: Record<string, string> = {
      gold: 'from-yellow-400 to-yellow-600 shadow-yellow-500/50',
      purple: 'from-purple-400 to-purple-600 shadow-purple-500/50',
      blue: 'from-blue-400 to-blue-600 shadow-blue-500/50',
      yellow: 'from-amber-400 to-amber-600 shadow-amber-500/50',
      green: 'from-green-400 to-green-600 shadow-green-500/50',
      red: 'from-red-400 to-red-600 shadow-red-500/50'
    };
    return colors[color] || colors.gold;
  };

  if (loading) {
    return (
      <Card className="border border-border">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Trophy className="w-6 h-6 text-yellow-500" />
            Achievement Trophy Case
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-48">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <TooltipProvider>
      <Card className="border border-border bg-gradient-to-br from-background to-muted/20">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-2xl">
              <Trophy className="w-7 h-7 text-yellow-500" />
              Achievement Trophy Case
            </CardTitle>
            <div className="text-right">
              <div className="text-3xl font-bold text-primary">{earnedBadges.length}/{ALL_BADGES.length}</div>
              <div className="text-xs text-muted-foreground">Badges Earned</div>
            </div>
          </div>

          {/* Collection Progress Bar */}
          <div className="mt-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium">Collection Progress</span>
              <span className="text-sm font-bold text-primary">{collectionProgress.toFixed(0)}%</span>
            </div>
            <Progress value={collectionProgress} className="h-3" />
            {collectionProgress === 100 && (
              <div className="mt-2 flex items-center gap-2 text-yellow-600 dark:text-yellow-400 font-bold animate-pulse">
                <Sparkles className="w-4 h-4" />
                Complete Collection! You're a legend!
              </div>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Recently Earned Badges */}
          {recentlyEarned.length > 0 && (
            <div className="border-2 border-green-500/30 rounded-lg p-4 bg-green-500/5">
              <div className="flex items-center gap-2 mb-3">
                <Sparkles className="w-5 h-5 text-green-500 animate-pulse" />
                <h3 className="text-lg font-bold text-green-600 dark:text-green-400">Recently Unlocked!</h3>
              </div>
              <div className="flex flex-wrap gap-3">
                {recentlyEarned.map((badge, index) => (
                  <Tooltip key={`${badge.type}-${index}`}>
                    <TooltipTrigger>
                      <div className="relative">
                        <div className={`
                          w-16 h-16 rounded-full flex items-center justify-center text-3xl
                          bg-gradient-to-br ${getColorClasses(badge.color)}
                          shadow-lg hover:scale-110 transition-all duration-300
                          animate-bounce cursor-pointer
                        `}>
                          {badge.icon}
                        </div>
                        <Badge className="absolute -top-2 -right-2 bg-green-500 text-white text-xs px-1.5 py-0.5 animate-pulse">
                          NEW
                        </Badge>
                      </div>
                    </TooltipTrigger>
                    <TooltipContent side="top" className="bg-gray-900 text-white">
                      <div className="text-center">
                        <div className="font-bold">{badge.name}</div>
                        <div className="text-xs text-gray-300">{badge.description}</div>
                        <div className="text-xs text-gray-400 mt-1">
                          Earned {format(new Date(badge.earnedAt), 'MMM d, yyyy')}
                        </div>
                      </div>
                    </TooltipContent>
                  </Tooltip>
                ))}
              </div>
            </div>
          )}

          {/* All Badges Grid */}
          <div>
            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
              <Award className="w-5 h-5" />
              Badge Collection ({earnedBadges.length}/{ALL_BADGES.length})
            </h3>
            <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-9 gap-4">
              {ALL_BADGES.map((badge) => {
                const isEarned = earnedBadgeTypes.has(badge.type);
                const earnedBadge = earnedBadges.find(b => b.type === badge.type);

                return (
                  <Tooltip key={badge.type}>
                    <TooltipTrigger>
                      <div className="flex flex-col items-center">
                        <div className={`
                          w-16 h-16 rounded-full flex items-center justify-center text-3xl
                          ${isEarned
                            ? `bg-gradient-to-br ${getColorClasses(badge.color)} shadow-lg hover:scale-110 cursor-pointer`
                            : 'bg-gray-200 dark:bg-gray-800 opacity-30 grayscale'
                          }
                          transition-all duration-300 relative
                        `}>
                          {isEarned ? badge.icon : '🔒'}
                        </div>
                        <div className={`text-xs mt-2 text-center font-medium ${isEarned ? 'text-foreground' : 'text-muted-foreground'}`}>
                          {badge.name}
                        </div>
                      </div>
                    </TooltipTrigger>
                    <TooltipContent side="top" className={isEarned ? "bg-gray-900 text-white" : "bg-gray-700 text-gray-200"}>
                      <div className="text-center max-w-xs">
                        <div className="font-bold flex items-center gap-2 justify-center">
                          {isEarned ? badge.icon : <Lock className="w-4 h-4" />}
                          {badge.name}
                        </div>
                        <div className="text-xs mt-1">{badge.description}</div>
                        {isEarned ? (
                          <div className="text-xs text-green-400 mt-1 flex items-center gap-1 justify-center">
                            <Sparkles className="w-3 h-3" />
                            Earned {earnedBadge && format(new Date(earnedBadge.earnedAt), 'MMM d, yyyy')}
                          </div>
                        ) : (
                          <div className="text-xs text-gray-400 mt-2">
                            <Lock className="w-3 h-3 inline mr-1" />
                            Unlock: {badge.requirement}
                          </div>
                        )}
                      </div>
                    </TooltipContent>
                  </Tooltip>
                );
              })}
            </div>
          </div>

          {/* Motivational Message */}
          {earnedBadges.length === 0 && (
            <div className="text-center py-8 border-2 border-dashed border-muted-foreground/30 rounded-lg bg-muted/10">
              <TrendingUp className="w-12 h-12 mx-auto mb-3 text-primary opacity-50" />
              <h3 className="text-lg font-bold mb-2">Start Your Journey!</h3>
              <p className="text-sm text-muted-foreground">
                Complete your KPI targets to unlock amazing achievement badges!
              </p>
            </div>
          )}

          {earnedBadges.length > 0 && earnedBadges.length < ALL_BADGES.length && (
            <div className="text-center py-4 border border-primary/20 rounded-lg bg-primary/5">
              <p className="text-sm font-medium">
                🎯 Keep going! {ALL_BADGES.length - earnedBadges.length} more badges to unlock!
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </TooltipProvider>
  );
}
