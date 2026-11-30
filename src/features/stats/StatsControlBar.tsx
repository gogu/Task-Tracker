import React from 'react';
import { Calendar, ChevronLeft, ChevronRight, Filter, X } from 'lucide-react';
import { StatsPeriod } from '../../types';
import { formatPeriodLabel } from '../../utils/date';

interface StatsControlBarProps {
  period: StatsPeriod;
  pivotDate: string;
  selectedTag: string | null;
  searchQuery: string;
  isCurrentPeriodToday: boolean;
  onChangePeriod: (next: StatsPeriod) => void;
  onChangePivotDate: (next: string) => void;
  onPrev: () => void;
  onNext: () => void;
  onResetToday: () => void;
  onClearFilters: () => void;
}

export const StatsControlBar: React.FC<StatsControlBarProps> = ({
  period,
  pivotDate,
  selectedTag,
  searchQuery,
  isCurrentPeriodToday,
  onChangePeriod,
  onChangePivotDate,
  onPrev,
  onNext,
  onResetToday,
  onClearFilters,
}) => {
  return (
    <div className="guild-surface border p-3.5 sm:p-4 rounded-2xl shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      {/* Left: Period Dimension Switcher (日 / 周 / 月) */}
      <div className="flex items-center gap-2.5 flex-wrap">
        <div className="inline-flex items-center bg-amber-900/10 dark:bg-black/30 p-1 rounded-xl border border-amber-800/20 dark:border-amber-700/30">
          {(
            [
              { key: 'day', label: '日卷宗' },
              { key: 'week', label: '周卷宗' },
              { key: 'month', label: '月卷宗' },
            ] as { key: StatsPeriod; label: string }[]
          ).map((tab) => {
            const active = period === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => onChangePeriod(tab.key)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-amber-600 text-white shadow-2xs'
                    : 'text-stone-700 dark:text-stone-300 hover:text-amber-950 dark:hover:text-amber-100'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Active Global Filter Pill */}
        {(selectedTag || searchQuery.trim()) && (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-100 dark:bg-amber-950/60 border border-amber-400/50 dark:border-amber-700/60 text-xs text-amber-900 dark:text-amber-200">
            <Filter className="w-3 h-3 shrink-0" />
            <span>
              已过滤:
              {selectedTag ? ` 标签「${selectedTag}」` : ''}
              {searchQuery.trim() ? ` 搜索「${searchQuery.trim()}」` : ''}
            </span>
            <button
              type="button"
              onClick={onClearFilters}
              className="ml-0.5 p-0.5 hover:bg-amber-200/70 dark:hover:bg-amber-900 rounded cursor-pointer"
              title="清除筛选条件"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>

      {/* Right: Date Range Navigator */}
      <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
        <div className="flex items-center bg-white/70 dark:bg-black/30 border border-amber-800/20 dark:border-amber-700/35 rounded-xl p-1">
          <button
            type="button"
            onClick={onPrev}
            className="p-1.5 text-amber-900 dark:text-amber-200 hover:bg-amber-900/10 dark:hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
            title={period === 'day' ? '前一天' : period === 'week' ? '上一周' : '上一月'}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="relative px-3 py-1 flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-amber-950 dark:text-amber-100 select-none">
            <Calendar className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>{formatPeriodLabel(period, pivotDate)}</span>
            <input
              type="date"
              value={pivotDate}
              onChange={(e) => {
                if (e.target.value) {
                  onChangePivotDate(e.target.value);
                }
              }}
              className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
              title="点击选择日期"
            />
          </div>

          <button
            type="button"
            onClick={onNext}
            className="p-1.5 text-amber-900 dark:text-amber-200 hover:bg-amber-900/10 dark:hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
            title={period === 'day' ? '后一天' : period === 'week' ? '下一周' : '下一月'}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {!isCurrentPeriodToday && (
          <button
            type="button"
            onClick={onResetToday}
            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-600 text-white hover:bg-amber-700 shadow-2xs transition-colors cursor-pointer"
          >
            回到今天
          </button>
        )}
      </div>
    </div>
  );
};
