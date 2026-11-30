import React, { useState } from 'react';
import { Edit3, PieChart, Sparkles, Tag, Trophy } from 'lucide-react';
import { StatsPeriod, TaskItem, TASK_STATUS_CONFIG } from '../../types';
import { formatHours } from '../../utils/date';
import { DonutSlice, PeriodMetrics, ShareDimension, TaskBreakdownItem } from './statsSelectors';

interface TimeShareDonutSectionProps {
  period: StatsPeriod;
  shareDimension: ShareDimension;
  onChangeShareDimension: (dim: ShareDimension) => void;
  donutSlices: DonutSlice[];
  metrics: PeriodMetrics;
  taskBreakdown: TaskBreakdownItem[];
  activeDetailDate: string;
  getTaskTotalHours: (taskId: string) => number;
  onOpenTaskDetail: (taskId: string) => void;
  onOpenCheckInModal: (task: TaskItem, date: string) => void;
}

export const TimeShareDonutSection: React.FC<TimeShareDonutSectionProps> = ({
  period,
  shareDimension,
  onChangeShareDimension,
  donutSlices,
  metrics,
  taskBreakdown,
  activeDetailDate,
  getTaskTotalHours,
  onOpenTaskDetail,
  onOpenCheckInModal,
}) => {
  // Localized hover state so hovering donut slices does not re-render parent StatsView
  const [hoveredSliceId, setHoveredSliceId] = useState<string | null>(null);
  const hoveredSlice = donutSlices.find((s) => s.id === hoveredSliceId) || null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Left: SVG Donut Chart & Dimension Switcher (5 cols) */}
      <div className="lg:col-span-5 guild-card border p-4 sm:p-5 rounded-2xl shadow-xs flex flex-col space-y-4 min-w-0">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h3 className="text-sm font-extrabold text-amber-950 dark:text-amber-100 flex items-center gap-2">
              <PieChart className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <span>时间占比分布</span>
            </h3>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              多维度拆解当期记录时间的投入构成
            </p>
          </div>

          {/* Dimension Switcher */}
          <div className="inline-flex items-center bg-amber-900/10 dark:bg-black/30 p-0.5 rounded-lg border border-amber-800/20 text-[11px]">
            {(
              [
                { key: 'task', label: '按委托' },
                { key: 'status', label: '按状态' },
                { key: 'tag', label: '按标签' },
              ] as { key: ShareDimension; label: string }[]
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  onChangeShareDimension(tab.key);
                  setHoveredSliceId(null);
                }}
                className={`px-2.5 py-1 rounded-md font-bold transition-all cursor-pointer ${
                  shareDimension === tab.key
                    ? 'bg-amber-600 text-white shadow-2xs'
                    : 'text-stone-700 dark:text-stone-300 hover:text-amber-950 dark:hover:text-amber-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* SVG Donut Chart */}
        {donutSlices.length > 0 ? (
          <div className="flex flex-col items-center justify-center py-2">
            <div className="relative w-48 h-48 sm:w-52 sm:h-52 flex items-center justify-center">
              <svg viewBox="0 0 200 200" className="w-full h-full -rotate-90">
                {(() => {
                  const radius = 74;
                  const circumference = 2 * Math.PI * radius;
                  let cumulativePercent = 0;

                  return donutSlices.map((slice) => {
                    const strokeDasharray = `${(slice.percentage / 100) * circumference} ${circumference}`;
                    const strokeDashoffset = -((cumulativePercent / 100) * circumference);
                    cumulativePercent += slice.percentage;
                    const isHovered = hoveredSliceId === slice.id;

                    return (
                      <circle
                        key={slice.id}
                        cx="100"
                        cy="100"
                        r={radius}
                        fill="transparent"
                        stroke={slice.color}
                        strokeWidth={isHovered ? 28 : 24}
                        strokeDasharray={strokeDasharray}
                        strokeDashoffset={strokeDashoffset}
                        className="transition-all duration-200 cursor-pointer"
                        onMouseEnter={() => setHoveredSliceId(slice.id)}
                        onMouseLeave={() => setHoveredSliceId(null)}
                      />
                    );
                  });
                })()}
              </svg>

              {/* Center Label */}
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 pointer-events-none">
                {hoveredSlice ? (
                  <>
                    <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400 line-clamp-1 max-w-[120px]">
                      {hoveredSlice.label}
                    </span>
                    <span className="text-xl font-extrabold text-stone-900 dark:text-amber-50 mt-0.5">
                      {hoveredSlice.percentage.toFixed(1)}%
                    </span>
                    <span className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                      {formatHours(hoveredSlice.hours)}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-[11px] font-medium text-stone-400 dark:text-stone-500">
                      {period === 'day' ? '当日总计' : period === 'week' ? '本周总计' : '本月总计'}
                    </span>
                    <span className="text-2xl font-extrabold text-stone-900 dark:text-amber-50 mt-0.5">
                      {formatHours(metrics.totalHours)}
                    </span>
                    <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      达成占 {metrics.completedRatio.toFixed(0)}%
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Legend List */}
            <div className="w-full mt-4 space-y-1.5 max-h-56 overflow-y-auto pr-1">
              {donutSlices.map((slice) => {
                const isHovered = hoveredSliceId === slice.id;
                return (
                  <div
                    key={slice.id}
                    onMouseEnter={() => setHoveredSliceId(slice.id)}
                    onMouseLeave={() => setHoveredSliceId(null)}
                    className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs transition-colors cursor-default ${
                      isHovered
                        ? 'bg-amber-900/10 dark:bg-white/10'
                        : 'hover:bg-amber-900/5 dark:hover:bg-white/5'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: slice.color }}
                      />
                      <span className="font-semibold text-stone-800 dark:text-amber-50 truncate">
                        {slice.label}
                      </span>
                      {slice.subLabel && (
                        <span className="text-[10px] text-stone-400 dark:text-stone-500 shrink-0">
                          ({slice.subLabel})
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0 ml-2">
                      <span className="font-bold text-stone-700 dark:text-amber-100">
                        {formatHours(slice.hours)}
                      </span>
                      <span className="w-12 text-right font-semibold text-stone-500 dark:text-stone-400">
                        {slice.percentage.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center py-12 text-center">
            <div className="w-12 h-12 rounded-2xl bg-amber-900/10 dark:bg-stone-800 text-amber-700/60 dark:text-amber-300/60 flex items-center justify-center mb-3">
              <PieChart className="w-6 h-6" />
            </div>
            <p className="text-sm font-bold text-stone-700 dark:text-amber-100">
              当前周期暂无时长记录
            </p>
            <p className="text-xs text-stone-400 dark:text-stone-500 mt-1 max-w-xs">
              向看板娘汇报打卡时填写「投入时长」，即可在此查看各委托、标签及状态的时间占比分析
            </p>
          </div>
        )}
      </div>

      {/* Right: Task Time Share & Ranking List (7 cols) */}
      <div className="lg:col-span-7 guild-card border p-4 sm:p-5 rounded-2xl shadow-xs flex flex-col space-y-4 min-w-0">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h3 className="text-sm font-extrabold text-amber-950 dark:text-amber-100 flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-500" />
              <span>当期委托战绩排行</span>
            </h3>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              按当前{period === 'day' ? '日' : period === 'week' ? '周' : '月'}累计投入时间排序，点击委托查看完整档案
            </p>
          </div>
          <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-amber-900/10 dark:bg-black/30 text-amber-900 dark:text-amber-200 border border-amber-800/15">
            共 {taskBreakdown.length} 项活跃委托
          </span>
        </div>

        {taskBreakdown.length > 0 ? (
          <div className="space-y-2.5 flex-1 min-h-0 max-h-[520px] overflow-y-auto pr-1">
            {taskBreakdown.map((item, idx) => {
              const statusCfg = TASK_STATUS_CONFIG[item.task.status];
              const totalCumulativeHours = getTaskTotalHours(item.task.id);

              return (
                <div
                  key={item.task.id}
                  onClick={() => onOpenTaskDetail(item.task.id)}
                  className="group p-3 rounded-xl border border-amber-800/20 dark:border-amber-700/30 hover:border-amber-500 dark:hover:border-amber-400 bg-white/60 dark:bg-black/20 hover:bg-white dark:hover:bg-black/35 transition-all cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span
                        className={`w-6 h-6 rounded-lg text-xs font-extrabold flex items-center justify-center shrink-0 ${
                          idx === 0
                            ? 'bg-amber-200 text-amber-900 dark:bg-amber-500/30 dark:text-amber-200'
                            : idx === 1
                              ? 'bg-stone-200 text-stone-700 dark:bg-stone-700 dark:text-stone-200'
                              : idx === 2
                                ? 'bg-orange-200 text-orange-800 dark:bg-orange-950/80 dark:text-orange-300'
                                : 'bg-amber-900/10 text-stone-500 dark:bg-stone-800 dark:text-stone-400'
                        }`}
                      >
                        {idx + 1}
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-bold text-stone-900 dark:text-amber-50 truncate group-hover:text-amber-700 dark:group-hover:text-amber-300 transition-colors">
                            {item.task.title}
                          </span>
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded font-semibold shrink-0 ${statusCfg.badgeBg}`}
                          >
                            {statusCfg.label}
                          </span>
                          {item.task.tags[0] && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-amber-900/10 dark:bg-white/10 text-stone-600 dark:text-stone-300 font-medium shrink-0">
                              <Tag className="w-2.5 h-2.5 opacity-60" />
                              {item.task.tags[0]}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 sm:gap-3 mt-1 text-[11px] text-stone-500 dark:text-stone-400 flex-wrap">
                          <span>当期打卡 {item.logCount} 次</span>
                          <span>·</span>
                          <span>历史累计 {formatHours(totalCumulativeHours)}</span>
                          {item.latestNote && (
                            <>
                              <span>·</span>
                              <span className="truncate max-w-[180px]" title={item.latestNote}>
                                “{item.latestNote}”
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                      <div className="text-right">
                        <div className="text-sm font-extrabold text-stone-900 dark:text-amber-50">
                          {formatHours(item.hours)}
                        </div>
                        <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                          {item.percentage.toFixed(1)}%
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenCheckInModal(item.task, activeDetailDate);
                        }}
                        className="p-2 rounded-lg text-stone-400 hover:text-amber-700 dark:hover:text-amber-300 hover:bg-amber-500/15 transition-colors cursor-pointer"
                        title={`打卡 / 编辑 ${activeDetailDate} 记录`}
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-2.5 h-1.5 w-full rounded-full bg-amber-900/10 dark:bg-black/35 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.max(item.hours > 0 ? 3 : 0, item.percentage)}%`,
                        backgroundColor: item.isCompleted ? '#10b981' : item.color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center py-12 text-center">
            <div className="w-12 h-12 rounded-2xl bg-amber-900/10 dark:bg-stone-800 text-amber-700/60 dark:text-amber-300/60 flex items-center justify-center mb-3">
              <Sparkles className="w-6 h-6" />
            </div>
            <p className="text-sm font-bold text-stone-700 dark:text-amber-100">
              当前周期暂无打卡委托
            </p>
            <p className="text-xs text-stone-400 dark:text-stone-500 mt-1">
              可切换日期范围或向看板娘汇报每日打卡进度
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
