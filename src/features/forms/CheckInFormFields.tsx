import React from 'react';
import { Coffee } from 'lucide-react';
import { DurationStepperInput } from '../../components/DurationStepperInput';

interface SharedHoursAndRestProps {
  variant: 'guild' | 'modal';
  hours: string;
  onHoursChange: (val: string) => void;
  restMinutes: string;
  onRestMinutesChange: (val: string) => void;
  isBackfill: boolean;
  onBackfillChange: (val: boolean) => void;
  note: string;
  onNoteChange: (val: string) => void;
  markAsCompleted: boolean;
  isCompletedType: boolean;
  onMarkAsCompletedChange: (checked: boolean) => void;
  taskCumulativeLabel?: React.ReactNode;
}

export const CheckInCoreFields: React.FC<SharedHoursAndRestProps> = ({
  variant,
  hours,
  onHoursChange,
  restMinutes,
  onRestMinutesChange,
  isBackfill,
  onBackfillChange,
  note,
  onNoteChange,
  markAsCompleted,
  isCompletedType,
  onMarkAsCompletedChange,
  taskCumulativeLabel,
}) => {
  const isGuild = variant === 'guild';

  if (isGuild) {
    return (
      <>
        {/* Hours Input & Presets */}
        <div className="p-4 rounded-2xl guild-card border space-y-2.5">
          <label className="text-xs sm:text-sm font-bold text-stone-700 dark:text-amber-200 block">
            投入时长（小时）
          </label>
          <div className="flex flex-wrap items-center gap-2.5">
            <DurationStepperInput
              value={hours}
              onChange={onHoursChange}
              step={0.1}
              min={0}
              max={24}
              unit="h"
              placeholder="如 1.5"
              accent="amber"
              variant="guild"
              className="w-44 shrink-0"
              ariaLabel="投入时长（小时）"
            />
            <div className="flex items-center gap-1.5 flex-wrap">
              {[0.5, 1.0, 1.5, 2.0, 3.0, 4.0].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onHoursChange(String(preset))}
                  className={`px-3 py-1.5 rounded-xl text-xs sm:text-sm font-mono border cursor-pointer transition-colors ${
                    hours === String(preset)
                      ? 'bg-amber-600 text-white border-amber-700 font-bold'
                      : 'bg-white/75 dark:bg-black/25 text-stone-700 dark:text-amber-200 border-amber-800/20 hover:border-amber-500'
                  }`}
                >
                  {preset.toFixed(1)}h
                </button>
              ))}
            </div>
          </div>
          <label className="flex items-center gap-2 pt-1 text-xs sm:text-sm text-amber-900 dark:text-amber-200 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={isBackfill}
              onChange={(e) => onBackfillChange(e.target.checked)}
              className="w-4 h-4 rounded border-amber-500 text-amber-600 focus:ring-amber-500"
            />
            <span className="font-bold">补标记录</span>
            <span className="text-[11px] text-stone-500 dark:text-stone-400">
              （计入当日与累计时长，不统计进每日时段分布）
            </span>
          </label>
        </div>

        {/* Independent Rest Duration Input (Optional) */}
        <div className="p-4 rounded-2xl guild-card border space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <label className="text-xs sm:text-sm font-bold text-stone-700 dark:text-amber-200 flex items-center gap-1.5">
              <Coffee className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>本次独立休息时间（分钟，可选）</span>
            </label>
            <span className="text-[11px] text-stone-500 dark:text-amber-300/75">
              留空且今天投入 &gt; 0.3h 时，提交后将由看板娘呼出表盘确认休息
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <DurationStepperInput
              value={restMinutes}
              onChange={onRestMinutesChange}
              step={1}
              min={0}
              max={240}
              unit="分钟"
              placeholder="如 5"
              accent="emerald"
              variant="guild"
              className="w-44 shrink-0"
              ariaLabel="本次独立休息时间（分钟）"
            />
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => onRestMinutesChange('')}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                  restMinutes === ''
                    ? 'bg-emerald-600 text-white border-emerald-700'
                    : 'bg-white/75 dark:bg-black/25 text-stone-700 dark:text-amber-200 border-amber-800/20 hover:border-emerald-500'
                }`}
              >
                不填（交由表盘）
              </button>
              {[5, 10, 15, 20, 30].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => onRestMinutesChange(String(mins))}
                  className={`px-2.5 py-1.5 rounded-xl text-xs sm:text-sm font-mono border cursor-pointer transition-colors ${
                    restMinutes === String(mins)
                      ? 'bg-emerald-600 text-white border-emerald-700 font-bold'
                      : 'bg-white/75 dark:bg-black/25 text-stone-700 dark:text-amber-200 border-amber-800/20 hover:border-emerald-500'
                  }`}
                >
                  {mins}m
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Multi-line Adventure Note & Mark Completed */}
        <div className="space-y-3">
          <label className="text-xs sm:text-sm font-bold text-stone-700 dark:text-amber-200 block">
            冒险心得 / 进展备注
          </label>
          <textarea
            rows={3}
            value={note}
            onChange={(e) => onNoteChange(e.target.value)}
            placeholder="记录冒险心得或今日进展（如：通关第三章、读完第4章、击败隐藏Boss...）"
            className="w-full px-4 py-3 text-sm sm:text-base bg-white dark:bg-[#1a140f] border border-amber-800/30 dark:border-amber-600/40 rounded-2xl text-stone-900 dark:text-amber-50 placeholder-stone-400 focus:outline-none focus:border-amber-500 resize-y"
          />

          <label className="flex items-center gap-2 text-xs sm:text-sm font-bold text-emerald-700 dark:text-emerald-300 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={markAsCompleted || isCompletedType}
              onChange={(e) => onMarkAsCompletedChange(e.target.checked)}
              className="w-4 h-4 rounded border-emerald-500 text-emerald-600"
            />
            <span>同时将委托标记为「已达成」</span>
          </label>
        </div>
      </>
    );
  }

  return (
    <>
      {/* Hours input field */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
            本次投入时长 (单位：h)
          </label>
          {taskCumulativeLabel}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <DurationStepperInput
            value={hours}
            onChange={onHoursChange}
            step={0.1}
            min={0}
            max={24}
            unit="h"
            placeholder="例如 1.5"
            accent="blue"
            variant="modal"
            className="w-40 sm:w-44 shrink-0"
            ariaLabel="本次投入时长（小时）"
          />

          <div className="flex items-center gap-1 flex-wrap">
            {[0.5, 1.0, 1.5, 2.0, 3.0].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => onHoursChange(String(preset))}
                className={`px-2 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                  hours === String(preset)
                    ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border-blue-300 dark:border-blue-800 font-semibold shadow-xs'
                    : 'bg-zinc-50 dark:bg-zinc-800/60 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-700/60'
                }`}
              >
                {preset.toFixed(1)}h
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Independent Rest Minutes Input (Optional) */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="flex items-center gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
            <Coffee className="w-3.5 h-3.5 text-emerald-500" />
            <span>本次休息时长 (分钟，可选)</span>
          </label>
          <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
            留空且当日&gt;0.3h时自动呼出表盘
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DurationStepperInput
            value={restMinutes}
            onChange={onRestMinutesChange}
            step={1}
            min={0}
            max={240}
            unit="分钟"
            placeholder="如 5"
            accent="emerald"
            variant="modal"
            className="w-40 sm:w-44 shrink-0"
            ariaLabel="本次休息时长（分钟）"
          />
          <div className="flex items-center gap-1 flex-wrap">
            {[5, 10, 15, 20].map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => onRestMinutesChange(restMinutes === String(mins) ? '' : String(mins))}
                className={`px-2 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                  restMinutes === String(mins)
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800 font-semibold shadow-xs'
                    : 'bg-zinc-50 dark:bg-zinc-800/60 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-700/60'
                }`}
              >
                {mins}m
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Note text field */}
      <div>
        <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
          进度心得与日志备注 (可选)
        </label>
        <textarea
          rows={2}
          placeholder="记录今日心得或微观进展（如：打过黑神话第三章、读完50-80页、跑步5公里...）"
          value={note}
          onChange={(e) => onNoteChange(e.target.value)}
          className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-zinc-50 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700 rounded-xl text-zinc-800 dark:text-zinc-200 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 resize-none leading-relaxed"
        />
      </div>

      {/* Checkboxes: Backfill & Mark as completed */}
      <div className="pt-0.5 space-y-2.5">
        <label className="flex items-start gap-2.5 cursor-pointer select-none group">
          <input
            type="checkbox"
            checked={isBackfill}
            onChange={(e) => onBackfillChange(e.target.checked)}
            className="mt-0.5 rounded border-zinc-300 text-amber-600 focus:ring-amber-500"
          />
          <div className="text-xs">
            <span className="font-medium text-zinc-800 dark:text-zinc-200 group-hover:text-amber-600 transition-colors">
              补标记录（计入时长但不统计时段）
            </span>
            <p className="text-zinc-400 dark:text-zinc-500 text-[11px] mt-0.5">
              用于事后补录时长：会正常累加至当日与任务总时长，但不纳入 24 小时时段分布与常驻时段分析。
            </p>
          </div>
        </label>

        <label className="flex items-start gap-2.5 cursor-pointer select-none group">
          <input
            type="checkbox"
            checked={markAsCompleted || isCompletedType}
            onChange={(e) => onMarkAsCompletedChange(e.target.checked)}
            className="mt-0.5 rounded border-zinc-300 text-blue-600 focus:ring-blue-500"
          />
          <div className="text-xs">
            <span className="font-medium text-zinc-800 dark:text-zinc-200 group-hover:text-blue-600 transition-colors">
              同时标记此任务为「已通关/完成」
            </span>
            <p className="text-zinc-400 dark:text-zinc-500 text-[11px] mt-0.5">
              勾选后卡片将自动移至「已完成」泳道，并记录归档完成日期。
            </p>
          </div>
        </label>
      </div>
    </>
  );
};
