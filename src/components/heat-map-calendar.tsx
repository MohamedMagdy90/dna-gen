"use client";

import { useState } from "react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { format, eachDayOfInterval, startOfYear, endOfYear, getDay, startOfWeek, addDays } from "date-fns";

interface HeatMapData {
  date: string;
  count: number;
  intensity: number;
}

interface HeatMapCalendarProps {
  data: HeatMapData[];
  year?: number;
}

export function HeatMapCalendar({ data, year = new Date().getFullYear() }: HeatMapCalendarProps) {
  const [hoveredCell, setHoveredCell] = useState<string | null>(null);

  // Create a map for quick lookup
  const dataMap = new Map(data.map(d => [d.date, d]));

  // Get all days in the year
  const startDate = startOfYear(new Date(year, 0, 1));
  const endDate = endOfYear(new Date(year, 11, 31));
  const allDays = eachDayOfInterval({ start: startDate, end: endDate });

  // Group days by week
  const weeks: Date[][] = [];
  let currentWeek: Date[] = [];

  // Pad the beginning to start on Sunday
  const firstDayOfWeek = getDay(allDays[0]);
  for (let i = 0; i < firstDayOfWeek; i++) {
    currentWeek.push(addDays(allDays[0], -(firstDayOfWeek - i)));
  }

  allDays.forEach((day, index) => {
    currentWeek.push(day);
    if (getDay(day) === 6 || index === allDays.length - 1) {
      weeks.push([...currentWeek]);
      currentWeek = [];
    }
  });

  const getIntensityColor = (intensity: number) => {
    if (intensity === 0) return 'bg-gray-100 dark:bg-gray-800 border-gray-200 dark:border-gray-700';
    if (intensity <= 0.25) return 'bg-green-100 dark:bg-green-900/30 border-green-200 dark:border-green-800';
    if (intensity <= 0.5) return 'bg-green-300 dark:bg-green-700/50 border-green-400 dark:border-green-600';
    if (intensity <= 0.75) return 'bg-green-500 dark:bg-green-600/70 border-green-600 dark:border-green-500';
    return 'bg-green-700 dark:bg-green-500 border-green-800 dark:border-green-400';
  };

  const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  return (
    <TooltipProvider>
      <div className="w-full overflow-x-auto">
        <div className="inline-block min-w-full">
          {/* Month labels */}
          <div className="flex gap-1 mb-3 pl-12">
            {monthLabels.map((month, index) => (
              <div
                key={month}
                className="text-xs font-medium text-gray-700 dark:text-gray-300"
                style={{ minWidth: '60px', textAlign: 'left' }}
              >
                {month}
              </div>
            ))}
          </div>

          {/* Calendar grid */}
          <div className="flex gap-1">
            {/* Day labels */}
            <div className="flex flex-col gap-1 pr-3">
              {dayLabels.map((day, index) => (
                <div
                  key={day}
                  className="text-xs text-gray-600 dark:text-gray-400 h-3 flex items-center w-8"
                >
                  {index % 2 === 1 ? day.slice(0, 3) : ''}
                </div>
              ))}
            </div>

            {/* Weeks */}
            {weeks.map((week, weekIndex) => (
              <div key={weekIndex} className="flex flex-col gap-1">
                {week.map((day, dayIndex) => {
                  const dateStr = format(day, 'yyyy-MM-dd');
                  const cellData = dataMap.get(dateStr);
                  const intensity = cellData?.intensity || 0;
                  const count = cellData?.count || 0;
                  const isInYear = day >= startDate && day <= endDate;

                  if (!isInYear) {
                    return <div key={dayIndex} className="w-3 h-3" />;
                  }

                  return (
                    <Tooltip key={dateStr} delayDuration={0}>
                      <TooltipTrigger asChild>
                        <div
                          className={`
                            w-3 h-3 rounded-sm border cursor-pointer
                            transition-all duration-200
                            ${getIntensityColor(intensity)}
                            ${hoveredCell === dateStr ? 'ring-2 ring-blue-500 scale-125' : ''}
                          `}
                          onMouseEnter={() => setHoveredCell(dateStr)}
                          onMouseLeave={() => setHoveredCell(null)}
                        />
                      </TooltipTrigger>
                      <TooltipContent side="top" className="bg-gray-900 text-white border-gray-700">
                        <div className="text-xs">
                          <div className="font-semibold">{format(day, 'MMM d, yyyy')}</div>
                          <div className="text-gray-300">
                            {count === 0 ? 'No activity' : `${count} ${count === 1 ? 'activity' : 'activities'}`}
                          </div>
                        </div>
                      </TooltipContent>
                    </Tooltip>
                  );
                })}
              </div>
            ))}
          </div>

          {/* Legend */}
          <div className="flex items-center gap-2 mt-4 text-xs text-gray-600 dark:text-gray-400">
            <span>Less</span>
            <div className="flex gap-1">
              <div className="w-3 h-3 rounded-sm border bg-gray-100 dark:bg-gray-800 border-gray-200 dark:border-gray-700" />
              <div className="w-3 h-3 rounded-sm border bg-green-100 dark:bg-green-900/30 border-green-200 dark:border-green-800" />
              <div className="w-3 h-3 rounded-sm border bg-green-300 dark:bg-green-700/50 border-green-400 dark:border-green-600" />
              <div className="w-3 h-3 rounded-sm border bg-green-500 dark:bg-green-600/70 border-green-600 dark:border-green-500" />
              <div className="w-3 h-3 rounded-sm border bg-green-700 dark:bg-green-500 border-green-800 dark:border-green-400" />
            </div>
            <span>More</span>
          </div>
        </div>
      </div>
    </TooltipProvider>
  );
}
