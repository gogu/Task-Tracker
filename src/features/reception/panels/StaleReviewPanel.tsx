import React from 'react';
import { StaleTaskInfo } from '../../../utils/guildNpc';

interface StaleReviewPanelProps {
  staleList: StaleTaskInfo[];
  staleIndex: number;
  todayStr: string;
  onCheckIn: (task: StaleTaskInfo['task'], date: string) => void;
  onPauseCurrent: (current: StaleTaskInfo) => void;
  onNext: () => void;
  onSelectIndex: (idx: number, taskId: string) => void;
}

export const StaleReviewPanel: React.FC<StaleReviewPanelProps> = ({
  staleList,
  staleIndex,
  todayStr,
  onCheckIn,
  onPauseCurrent,
  onNext,
  onSelectIndex,
}) => {
  const currentStaleItem = staleList[staleIndex] || null;
  if (!currentStaleItem) return null;

  return (
    <div className="space-y-5">
      <div className="p-6 rounded-2xl guild-card border-2 border-rose-500/45 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs font-extrabold px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-700 dark:text-rose-200 border border-rose-400/40">
            🔔 已 {currentStaleItem.daysSinceLastActive} 天未推进 · {currentStaleItem.lastDateLabel}
          </span>
          <span className="text-xs font-mono text-stone-500">
            第 {staleIndex + 1} / {staleList.length} 项
          </span>
        </div>
        <h4 className="text-lg sm:text-xl font-extrabold text-stone-900 dark:text-amber-50">
          《{currentStaleItem.task.title}》
        </h4>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => onCheckIn(currentStaleItem.task, todayStr)}
            className="guild-choice-btn px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs sm:text-sm cursor-pointer"
          >
            ⚡ 今天就推一把（去打卡）
          </button>
          <button
            type="button"
            onClick={() => onPauseCurrent(currentStaleItem)}
            className="guild-choice-btn px-4 py-2.5 rounded-xl guild-subpanel border font-bold text-xs sm:text-sm cursor-pointer"
          >
            ❄️ 先移至搁置区
          </button>
          {staleIndex + 1 < staleList.length && (
            <button
              type="button"
              onClick={onNext}
              className="guild-choice-btn px-4 py-2.5 rounded-xl guild-subpanel border font-bold text-xs sm:text-sm cursor-pointer"
            >
              ⏭️ 下一项 ({staleIndex + 2}/{staleList.length})
            </button>
          )}
        </div>
      </div>

      {staleList.length > 1 && (
        <div className="p-4 rounded-2xl guild-subpanel border space-y-2.5">
          <div className="text-xs sm:text-sm font-bold text-stone-700 dark:text-amber-200">
            全部待巡检列表 ({staleList.length})
          </div>
          <div className="space-y-2">
            {staleList.map((item, idx) => (
              <button
                key={item.task.id}
                type="button"
                onClick={() => onSelectIndex(idx, item.task.id)}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2 text-xs sm:text-sm cursor-pointer ${
                  idx === staleIndex
                    ? 'bg-amber-500/20 border-amber-500 font-bold'
                    : 'guild-card hover:border-amber-500'
                }`}
              >
                <span className="truncate">{item.task.title}</span>
                <span className="shrink-0 text-xs text-rose-600 dark:text-rose-300 font-semibold">
                  {item.daysSinceLastActive} 天未推进
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
