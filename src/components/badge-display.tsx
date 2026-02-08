"use client";

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface Badge {
  type: string;
  name: string;
  icon: string;
  color: string;
  description: string;
  earnedAt: string;
}

interface BadgeDisplayProps {
  badges: Badge[];
  size?: 'sm' | 'md' | 'lg';
}

export function BadgeDisplay({ badges, size = 'md' }: BadgeDisplayProps) {
  const sizeClasses = {
    sm: 'w-6 h-6 text-xs',
    md: 'w-8 h-8 text-sm',
    lg: 'w-10 h-10 text-base'
  };

  const getColorClasses = (color: string) => {
    const colors: Record<string, string> = {
      gold: 'bg-gradient-to-br from-yellow-400 to-yellow-600 shadow-yellow-500/50',
      purple: 'bg-gradient-to-br from-purple-400 to-purple-600 shadow-purple-500/50',
      blue: 'bg-gradient-to-br from-blue-400 to-blue-600 shadow-blue-500/50',
      yellow: 'bg-gradient-to-br from-amber-400 to-amber-600 shadow-amber-500/50',
      green: 'bg-gradient-to-br from-green-400 to-green-600 shadow-green-500/50',
      red: 'bg-gradient-to-br from-red-400 to-red-600 shadow-red-500/50'
    };
    return colors[color] || colors.gold;
  };

  if (!badges || badges.length === 0) {
    return null;
  }

  return (
    <TooltipProvider>
      <div className="flex gap-1.5">
        {badges.map((badge, index) => (
          <Tooltip key={`${badge.type}-${index}`} delayDuration={0}>
            <TooltipTrigger asChild>
              <div
                className={`
                  ${sizeClasses[size]}
                  ${getColorClasses(badge.color)}
                  rounded-full
                  flex items-center justify-center
                  shadow-lg
                  hover:scale-110
                  transition-all
                  duration-300
                  cursor-pointer
                  animate-pulse-slow
                `}
                style={{
                  animationDelay: `${index * 150}ms`
                }}
              >
                <span className="drop-shadow-sm">{badge.icon}</span>
              </div>
            </TooltipTrigger>
            <TooltipContent
              side="top"
              className="bg-gray-900 text-white border-gray-700 max-w-xs"
            >
              <div className="text-sm">
                <div className="font-bold flex items-center gap-2 mb-1">
                  <span className="text-lg">{badge.icon}</span>
                  {badge.name}
                </div>
                <div className="text-gray-300 text-xs">
                  {badge.description}
                </div>
                {badge.earnedAt && (
                  <div className="text-gray-400 text-xs mt-1">
                    Earned: {new Date(badge.earnedAt).toLocaleDateString()}
                  </div>
                )}
              </div>
            </TooltipContent>
          </Tooltip>
        ))}
      </div>
    </TooltipProvider>
  );
}
