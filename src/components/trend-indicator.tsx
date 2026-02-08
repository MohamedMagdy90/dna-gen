"use client";

import { TrendingUp, TrendingDown, Minus } from "lucide-react";

interface TrendIndicatorProps {
  current: number;
  previous: number;
  showPercentage?: boolean;
  showIcon?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function TrendIndicator({
  current,
  previous,
  showPercentage = true,
  showIcon = true,
  size = 'md'
}: TrendIndicatorProps) {
  const diff = current - previous;
  const percentChange = previous !== 0 ? (diff / previous) * 100 : 0;

  const isPositive = diff > 0;
  const isNegative = diff < 0;
  const isNeutral = diff === 0;

  const sizeClasses = {
    sm: 'text-xs',
    md: 'text-sm',
    lg: 'text-base'
  };

  const iconSizeClasses = {
    sm: 'w-3 h-3',
    md: 'w-4 h-4',
    lg: 'w-5 h-5'
  };

  const getColorClasses = () => {
    if (isPositive) return 'text-green-600 bg-green-50 border-green-200';
    if (isNegative) return 'text-red-600 bg-red-50 border-red-200';
    return 'text-gray-600 bg-gray-50 border-gray-200';
  };

  const formatPercentage = (value: number) => {
    const abs = Math.abs(value);
    if (abs >= 100) return abs.toFixed(0);
    if (abs >= 10) return abs.toFixed(1);
    return abs.toFixed(1);
  };

  return (
    <div
      className={`
        inline-flex items-center gap-1 px-2 py-1 rounded-md border
        ${getColorClasses()}
        ${sizeClasses[size]}
        font-medium
        transition-all duration-300
      `}
    >
      {showIcon && (
        <>
          {isPositive && <TrendingUp className={iconSizeClasses[size]} />}
          {isNegative && <TrendingDown className={iconSizeClasses[size]} />}
          {isNeutral && <Minus className={iconSizeClasses[size]} />}
        </>
      )}
      {showPercentage && (
        <span>
          {isPositive && '+'}
          {formatPercentage(percentChange)}%
        </span>
      )}
    </div>
  );
}
