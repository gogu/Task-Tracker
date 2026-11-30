import React from 'react';
import { BarChart3 } from 'lucide-react';
import { StatsPeriod } from '../../types';
import { formatHours, getWeekdayChinese, isWeekend } from '../../utils/date';
import { DailySeriesResult } from './statsSelectors';

interface DailyBarChartSectionProps {
  period: StatsPeriod;
  dailySeries: DailySeriesResult;
  activeDetailDate: string;
  todayStr: string;
  onToggleDrillDate: (date: string) => void;
}

export const DailyBarChartSection: React.FC<DailyBarChartSectionProps> = ({
  period,
  dailySeries,
  activeDetailDate,
  todayStr,
  onToggleDrillDate,
}) => {
  if (period === 'day') return null;

  return (
    <div className="guild-card border p-4 sm:p-5 rounded-2xl shadow-xs space-y-4 w-full min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold text-amber-950 dark:text-amber-100 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <span>{period === 'week' ? '本周每日冒险投入趋势' : '本月每日冒险投入趋势'}</span>
          </h3>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
            点击任意柱状图可下钻查看当日打卡明细与当日委托耗时占比
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs text-stone-500 dark:text-stone-400">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block" />
            <span>已达成委托时长</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-blue-500 inline-block" />
            <span>攻略中/其他时长</span>
          </span>
        </div>
      </div>

      <div className="pt-3 pb-1 w-full overflow-x-auto sm:overflow-x-hidden">
        <div
          className={`grid items-end min-h-[175px] w-full ${
            dailySeries.series.length > 10 ? 'min-w-[540px] sm:min-w-0 ' : ''
          }${period === 'week' ? 'gap-1.5 sm:gap-2' : 'gap-0.5 sm:gap-1'}`}
          style={{
            gridTemplateColumns: `repeat(${dailySeries.series.length}, minmax(0, 1fr))`,
          }}
        >
          {dailySeries.series.map((dayItem) => {
            const isSelected = activeDetailDate === dayItem.date;
            const isToday = dayItem.date === todayStr;
            const weekend = isWeekend(dayItem.date);
            const heightPct =
              dayItem.totalHours > 0
                ? Math.max(8, (dayItem.totalHours / dailySeries.maxHours) * 100)
                : 0;
            const completedPctOfBar =
              dayItem.totalHours > 0 ? (dayItem.completedHours / dayItem.totalHours) * 100 : 0;
            const dayNum = Number(dayItem.date.split('-')[2]);

            return (
              <button
                key={dayItem.date}
                type="button"
                onClick={() => onToggleDrillDate(dayItem.date)}
                className={`min-w-0 group flex flex-col items-center justify-end h-44 rounded-xl p-0.5 sm:p-1 border transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-amber-500/15 dark:bg-amber-500/20 border-amber-500/60'
                    : 'border-transparent hover:bg-amber-900/5 dark:hover:bg-white/5'
                }`}
                title={`${dayItem.date} (${getWeekdayChinese(dayItem.date)})\n当日总时长: ${formatHours(
                  dayItem.totalHours
                )}\n已达成委托: ${formatHours(dayItem.completedHours)}\n攻略中/其他: ${formatHours(
                  dayItem.otherHours
                )}\n打卡数: ${dayItem.logCount} 次`}
              >
                <span
                  className={`text-[8px] sm:text-[10px] font-semibold mb-1 truncate max-w-full ${
                    dayItem.totalHours > 0
                      ? isSelected
                        ? 'text-amber-700 dark:text-amber-300 opacity-100'
                        : 'text-stone-600 dark:text-stone-300 opacity-90'
                      : 'opacity-0'
                  }`}
                >
                  {dayItem.totalHours > 0 ? `${dayItem.totalHours.toFixed(1)}` : ''}
                </span>

                <div className="w-full max-w-[32px] flex-1 flex items-end justify-center">
                  {dayItem.totalHours > 0 ? (
                    <div
                      className="w-full rounded-t-md overflow-hidden flex flex-col justify-end transition-all duration-300 shadow-2xs"
                      style={{ height: `${heightPct}%` }}
                    >
                      {dayItem.otherHours > 0 && (
                        <div
                          className="w-full bg-blue-500 group-hover:bg-blue-600 transition-colors"
                          style={{ height: `${100 - completedPctOfBar}%` }}
                        />
                      )}
                      {dayItem.completedHours > 0 && (
                        <div
                          className="w-full bg-emerald-500 group-hover:bg-emerald-600 transition-colors"
                          style={{ height: `${completedPctOfBar}%` }}
                        />
                      )}
                    </div>
                  ) : (
                    <div className="w-full h-1 rounded-full bg-amber-900/15 dark:bg-stone-800" />
                  )}
                </div>

                <div className="mt-1.5 flex flex-col items-center leading-tight min-w-0 max-w-full">
                  <span
                    className={`text-[9px] sm:text-[11px] font-bold truncate ${
                      isToday
                        ? 'text-amber-700 dark:text-amber-300'
                        : isSelected
                          ? 'text-stone-900 dark:text-amber-50'
                          : weekend
                            ? 'text-amber-600/80 dark:text-amber-400/80'
                            : 'text-stone-600 dark:text-stone-400'
                    }`}
                  >
                    {period === 'week' ? getWeekdayChinese(dayItem.date) : dayNum}
                  </span>
                  {period === 'week' && (
                    <span className="text-[9px] sm:text-[10px] text-stone-400 dark:text-stone-500">
                      {dayItem.date.slice(5)}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
