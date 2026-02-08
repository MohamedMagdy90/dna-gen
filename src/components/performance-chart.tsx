"use client";

import { LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

interface DataPoint {
  date: string;
  value: number;
  target: number;
  isOffDay?: boolean;
  offDayReason?: string;
}

interface PerformanceChartProps {
  data: DataPoint[];
  type?: 'line' | 'area';
  showTarget?: boolean;
  height?: number;
}

export function PerformanceChart({
  data,
  type = 'line',
  showTarget = true,
  height = 300
}: PerformanceChartProps) {
  const CustomTooltip = ({ active, payload, label }: { active?: boolean; payload?: Array<{ value: number }>; label?: string }) => {
    if (active && payload && payload.length) {
      // Find the current data point
      const currentIndex = data.findIndex(d => d.date === label);
      const currentDataPoint = currentIndex >= 0 ? data[currentIndex] : null;
      const isOffDay = currentDataPoint?.isOffDay || false;
      const offDayReason = currentDataPoint?.offDayReason;

      // Calculate accumulated values up to and including the current point
      let actualAccumulated = 0;
      let targetAccumulated = 0;

      if (currentIndex >= 0) {
        for (let i = 0; i <= currentIndex; i++) {
          actualAccumulated += data[i].value;
          // Only add to target if it's not an off day
          if (!data[i].isOffDay) {
            targetAccumulated += data[i].target;
          }
        }
      }

      return (
        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg p-3">
          <p className="text-sm font-semibold text-gray-900 dark:text-white mb-2">
            {label}
          </p>

          {isOffDay && (
            <div className="mb-2 px-2 py-1 bg-gray-100 dark:bg-gray-700 rounded">
              <p className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                🏖️ Off Day{offDayReason ? `: ${offDayReason}` : ''}
              </p>
            </div>
          )}

          <div className="space-y-1">
            <p className="text-sm text-green-600 dark:text-green-400">
              Actual: <span className="font-bold">{payload[0].value.toLocaleString()}</span>
            </p>
            {showTarget && payload[1] && !isOffDay && (
              <>
                <p className="text-sm text-blue-600 dark:text-blue-400">
                  Target: <span className="font-bold">{payload[1].value.toLocaleString()}</span>
                </p>
                {payload[1].value > 0 && (
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    Achievement: <span className="font-bold">
                      {((payload[0].value / payload[1].value) * 100).toFixed(1)}%
                    </span>
                  </p>
                )}
              </>
            )}
            {showTarget && isOffDay && (
              <p className="text-sm text-gray-500 dark:text-gray-400 italic">
                No target (off day)
              </p>
            )}
            <div className="h-px bg-gray-200 dark:bg-gray-700 my-2" />
            <p className="text-xs text-green-600 dark:text-green-400 font-semibold">
              Actual Accumulated: <span className="font-bold">{actualAccumulated.toLocaleString()}</span>
            </p>
            {showTarget && (
              <>
                <p className="text-xs text-blue-600 dark:text-blue-400 font-semibold">
                  Target Accumulated: <span className="font-bold">{targetAccumulated.toLocaleString()}</span>
                </p>
                <p className="text-xs text-gray-600 dark:text-gray-400 font-semibold">
                  Accumulated Achievement: <span className="font-bold">
                    {targetAccumulated > 0 ? ((actualAccumulated / targetAccumulated) * 100).toFixed(1) : '0.0'}%
                  </span>
                </p>
              </>
            )}
          </div>
        </div>
      );
    }
    return null;
  };

  if (!data || data.length === 0) {
    return (
      <div className="w-full flex items-center justify-center" style={{ height }}>
        <p className="text-gray-500 dark:text-gray-400">No data available</p>
      </div>
    );
  }

  const commonProps = {
    data,
    margin: { top: 10, right: 30, left: 0, bottom: 0 }
  };

  const chartContent = (
    <>
      <CartesianGrid strokeDasharray="3 3" className="stroke-gray-200 dark:stroke-gray-700" />
      <XAxis
        dataKey="date"
        className="text-xs text-gray-600 dark:text-gray-400"
        tick={{ fontSize: 11 }}
      />
      <YAxis
        className="text-xs text-gray-600 dark:text-gray-400"
        tick={{ fontSize: 11 }}
      />
      <Tooltip content={<CustomTooltip />} />
      <Legend
        wrapperStyle={{ fontSize: '12px' }}
        iconType="line"
      />
      {type === 'area' ? (
        <>
          <Area
            type="monotone"
            dataKey="value"
            stroke="#10b981"
            fill="url(#colorValue)"
            strokeWidth={2}
            name="Actual"
          />
          {showTarget && (
            <Area
              type="monotone"
              dataKey="target"
              stroke="#3b82f6"
              fill="url(#colorTarget)"
              strokeWidth={2}
              strokeDasharray="5 5"
              name="Target"
            />
          )}
        </>
      ) : (
        <>
          <Line
            type="monotone"
            dataKey="value"
            stroke="#10b981"
            strokeWidth={2}
            dot={{ r: 4 }}
            activeDot={{ r: 6 }}
            name="Actual"
          />
          {showTarget && (
            <Line
              type="monotone"
              dataKey="target"
              stroke="#3b82f6"
              strokeWidth={2}
              strokeDasharray="5 5"
              dot={{ r: 3 }}
              name="Target"
            />
          )}
        </>
      )}
      <defs>
        <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
          <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
          <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
        </linearGradient>
        <linearGradient id="colorTarget" x1="0" y1="0" x2="0" y2="1">
          <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2}/>
          <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
        </linearGradient>
      </defs>
    </>
  );

  return (
    <ResponsiveContainer width="100%" height={height}>
      {type === 'area' ? (
        <AreaChart {...commonProps}>
          {chartContent}
        </AreaChart>
      ) : (
        <LineChart {...commonProps}>
          {chartContent}
        </LineChart>
      )}
    </ResponsiveContainer>
  );
}
