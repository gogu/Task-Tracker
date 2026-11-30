import React from 'react';
import { CheckCircle2, Clock, Flame, Trophy } from 'lucide-react';
import { formatHours } from '../../utils/date';
import { PeriodMetrics, TaskBreakdownItem } from './statsSelectors';
import { StatsPeriod } from '../../types';

interface StatsKpiCardsProps {
  period: StatsPeriod;
  metrics: PeriodMetrics;
  topTask: TaskBreakdownItem | null;
  taskBreakdownCount: number;
  onOpenTaskDetail: (taskId: string) => void;
}

export const StatsKpiCards: React.FC<StatsKpiCardsProps> = ({
  period,
  metrics,
  topTask,
  taskBreakdownCount,
  onOpenTaskDetail,
}) => {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
      {/* Card 1: Recorded Time */}
      <div className="guild-card border p-3 sm:p-4 rounded-2xl shadow-xs flex flex-col justify-between min-w-0">
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] sm:text-xs font-bold text-amber-900/75 dark:text-amber-200/80 truncate">
            {period === 'day' ? '当日冒险投入' : period === 'week' ? '本周累计投入' : '本月累计投入'}
          </span>
          <div className="w-6 h-6 sm:w-8 sm:h-8 shrink-0 rounded-lg sm:rounded-xl bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 border border-amber-300/60 dark:border-amber-800 flex items-center justify-center">
            <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </div>
        </div>

        <div className="my-1.5 sm:my-2 flex items-baseline gap-1.5 sm:gap-2 flex-wrap">
          <span className="text-xl sm:text-3xl font-extrabold text-stone-900 dark:text-amber-50 tracking-tight">
            {formatHours(metrics.totalHours)}
          </span>
          {period === 'day' && metrics.prevDayDiffHours !== null && (
            <span
              className={`text-[11px] sm:text-xs font-semibold ${
                metrics.prevDayDiffHours > 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : metrics.prevDayDiffHours < 0
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-stone-400'
              }`}
            >
              {metrics.prevDayDiffHours > 0
                ? `较前日 +${formatHours(metrics.prevDayDiffHours)}`
                : metrics.prevDayDiffHours < 0
                  ? `较前日 ${formatHours(metrics.prevDayDiffHours)}`
                  : '与前日持平'}
            </span>
          )}
        </div>

        <div className="text-[11px] text-stone-500 dark:text-stone-400 flex items-center justify-between flex-wrap gap-1 pt-2 border-t border-amber-800/15 dark:border-amber-700/25">
          {period === 'day' ? (
            <>
              <span>
                涉及委托: <strong className="text-stone-800 dark:text-amber-100">{taskBreakdownCount} 项</strong>
              </span>
              <span>
                打卡记录: <strong className="text-stone-800 dark:text-amber-100">{metrics.totalLogCount} 条</strong>
              </span>
            </>
          ) : (
            <>
              <span>
                日均: <strong className="text-stone-800 dark:text-amber-100">{formatHours(metrics.avgDailyHours)}</strong>
              </span>
              <span>
                活跃日均: <strong className="text-amber-700 dark:text-amber-300">{formatHours(metrics.avgActiveDayHours)}</strong>
              </span>
            </>
          )}
        </div>
      </div>

      {/* Card 2: Completed Task Time Ratio */}
      <div className="guild-card border p-3 sm:p-4 rounded-2xl shadow-xs flex flex-col justify-between min-w-0">
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] sm:text-xs font-bold text-amber-900/75 dark:text-amber-200/80 truncate">
            已达成委托时长占比
          </span>
          <div className="w-6 h-6 sm:w-8 sm:h-8 shrink-0 rounded-lg sm:rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-300/60 dark:border-emerald-800 flex items-center justify-center">
            <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </div>
        </div>

        <div className="my-1.5 sm:my-2">
          <div className="flex items-baseline gap-1.5 sm:gap-2 flex-wrap">
            <span className="text-xl sm:text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 tracking-tight">
              {metrics.completedRatio.toFixed(1)}%
            </span>
            <span className="text-[11px] sm:text-xs font-medium text-stone-500 dark:text-stone-400">
              ({formatHours(metrics.completedHours)} / {formatHours(metrics.totalHours)})
            </span>
          </div>
          <div className="mt-2 h-2 w-full rounded-full bg-amber-900/10 dark:bg-black/40 overflow-hidden flex">
            {metrics.totalHours > 0 ? (
              <>
                <div
                  className="h-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${metrics.completedRatio}%` }}
                  title={`已达成委托耗时: ${formatHours(metrics.completedHours)}`}
                />
                <div
                  className="h-full bg-blue-500 transition-all duration-300"
                  style={{ width: `${Math.max(0, 100 - metrics.completedRatio)}%` }}
                  title={`攻略中/其他委托耗时: ${formatHours(metrics.otherHours)}`}
                />
              </>
            ) : (
              <div className="h-full w-full bg-amber-900/10 dark:bg-stone-800" />
            )}
          </div>
        </div>

        <div className="text-[11px] text-stone-500 dark:text-stone-400 flex items-center justify-between flex-wrap gap-1 pt-2 border-t border-amber-800/15 dark:border-amber-700/25">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
            已达成: <strong className="text-stone-800 dark:text-amber-100">{formatHours(metrics.completedHours)}</strong>
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-blue-500 inline-block" />
            攻略中: <strong className="text-stone-800 dark:text-amber-100">{formatHours(metrics.otherHours)}</strong>
          </span>
        </div>
      </div>

      {/* Card 3: Top Task Concentration */}
      <div className="guild-card border p-3 sm:p-4 rounded-2xl shadow-xs flex flex-col justify-between min-w-0">
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] sm:text-xs font-bold text-amber-900/75 dark:text-amber-200/80 truncate">
            头号主打委托占比
          </span>
          <div className="w-6 h-6 sm:w-8 sm:h-8 shrink-0 rounded-lg sm:rounded-xl bg-violet-100 dark:bg-violet-950/60 text-violet-700 dark:text-violet-400 border border-violet-300/60 dark:border-violet-800 flex items-center justify-center">
            <Trophy className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </div>
        </div>

        {topTask && topTask.hours > 0 ? (
          <>
            <div className="my-1.5 sm:my-2">
              <div className="flex items-baseline gap-1.5 sm:gap-2">
                <span className="text-xl sm:text-3xl font-extrabold text-stone-900 dark:text-amber-50 tracking-tight">
                  {topTask.percentage.toFixed(1)}%
                </span>
                <span className="text-[11px] sm:text-xs font-semibold text-violet-600 dark:text-violet-400">
                  {formatHours(topTask.hours)}
                </span>
              </div>
              <p
                onClick={() => onOpenTaskDetail(topTask.task.id)}
                className="mt-1 text-xs font-bold text-stone-700 dark:text-amber-100 truncate cursor-pointer hover:text-amber-700 dark:hover:text-amber-300 transition-colors"
                title={topTask.task.title}
              >
                {topTask.task.title}
              </p>
            </div>
            <div className="text-[11px] text-stone-500 dark:text-stone-400 flex items-center justify-between flex-wrap gap-1 pt-2 border-t border-amber-800/15 dark:border-amber-700/25">
              <span>
                主分类: <strong className="text-stone-800 dark:text-amber-100">{topTask.task.tags[0] || '未分类'}</strong>
              </span>
              <span>
                当期打卡: <strong className="text-stone-800 dark:text-amber-100">{topTask.logCount} 次</strong>
              </span>
            </div>
          </>
        ) : (
          <>
            <div className="my-1.5 sm:my-2">
              <span className="text-xl sm:text-2xl font-bold text-stone-400 dark:text-stone-600">--</span>
              <p className="mt-1 text-xs text-stone-400">当期尚无记录时长的委托</p>
            </div>
            <div className="text-[11px] text-stone-400 pt-2 border-t border-amber-800/15 dark:border-amber-700/25">
              在打卡汇报中填写小时数即可生成占比
            </div>
          </>
        )}
      </div>

      {/* Card 4: Check-in Activity & Completions */}
      <div className="guild-card border p-3 sm:p-4 rounded-2xl shadow-xs flex flex-col justify-between min-w-0">
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] sm:text-xs font-bold text-amber-900/75 dark:text-amber-200/80 truncate">
            有效推进与达成
          </span>
          <div className="w-6 h-6 sm:w-8 sm:h-8 shrink-0 rounded-lg sm:rounded-xl bg-orange-100 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400 border border-orange-300/60 dark:border-orange-800 flex items-center justify-center">
            <Flame className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </div>
        </div>

        <div className="my-1.5 sm:my-2 flex items-baseline gap-1.5 sm:gap-2 flex-wrap">
          <span className="text-xl sm:text-3xl font-extrabold text-stone-900 dark:text-amber-50 tracking-tight">
            {metrics.progressLogCount}
            <span className="text-xs sm:text-sm font-semibold text-stone-500 dark:text-stone-400 ml-1">次推进</span>
          </span>
          {metrics.completedTasksCount > 0 && (
            <span className="text-[11px] sm:text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300/60 dark:border-emerald-800">
              已达成 {metrics.completedTasksCount} 项
            </span>
          )}
        </div>

        <div className="text-[11px] text-stone-500 dark:text-stone-400 flex items-center justify-between flex-wrap gap-1 pt-2 border-t border-amber-800/15 dark:border-amber-700/25">
          <span>
            活跃天数:{' '}
            <strong className="text-stone-800 dark:text-amber-100">
              {metrics.activeDaysCount} / {metrics.totalDaysCount} 天
            </strong>
          </span>
          <span>
            推进率:{' '}
            <strong className="text-emerald-600 dark:text-emerald-400">
              {metrics.totalLogCount > 0
                ? `${Math.round((metrics.progressLogCount / metrics.totalLogCount) * 100)}%`
                : '0%'}
            </strong>
          </span>
        </div>
      </div>
    </div>
  );
};
