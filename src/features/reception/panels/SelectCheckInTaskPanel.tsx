import React from 'react';
import { Plus } from 'lucide-react';
import { TaskItem, TaskStatus } from '../../../types';
import { formatHours } from '../../../utils/date';
import { getQuestCategoryBadge, RPG_STATUS_META } from '../../../utils/guildNpc';
import { TaskTimeSlotAffinity } from '../../../utils/timeDistribution';
import { useTaskData } from '../../../context/TaskDataContext';

interface SelectCheckInTaskPanelProps {
  todayStr: string;
  showAllCheckinStatuses: boolean;
  setShowAllCheckinStatuses: React.Dispatch<React.SetStateAction<boolean>>;
  activeInProgressTasks: TaskItem[];
  prioritizedInProgressTasks: TaskItem[];
  taskTimeAffinityMap: Map<string, TaskTimeSlotAffinity>;
  onOpenLedger: () => void;
  onStartCreateTask: (status?: TaskStatus) => void;
  onSelectTaskForCheckIn: (task: TaskItem, date: string) => void;
}

export const SelectCheckInTaskPanel: React.FC<SelectCheckInTaskPanelProps> = ({
  todayStr,
  showAllCheckinStatuses,
  setShowAllCheckinStatuses,
  activeInProgressTasks,
  prioritizedInProgressTasks,
  taskTimeAffinityMap,
  onOpenLedger,
  onStartCreateTask,
  onSelectTaskForCheckIn,
}) => {
  const { tasks, getLog, getTaskTotalHours } = useTaskData();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setShowAllCheckinStatuses((prev) => !prev)}
            className="px-3.5 py-2 rounded-xl bg-white/80 dark:bg-[#2a221a] border border-amber-800/25 dark:border-amber-600/40 text-xs sm:text-sm font-bold text-amber-950 dark:text-amber-100 hover:border-amber-600 transition-colors cursor-pointer"
          >
            {showAllCheckinStatuses
              ? `仅看「攻略中」 (${activeInProgressTasks.length})`
              : `显示全部状态 (${tasks.length})`}
          </button>
          <button
            type="button"
            onClick={onOpenLedger}
            className="px-3.5 py-2 rounded-xl bg-white/80 dark:bg-[#2a221a] border border-amber-800/25 dark:border-amber-600/40 text-xs sm:text-sm font-bold text-amber-950 dark:text-amber-100 hover:border-amber-600 transition-colors cursor-pointer"
          >
            📖 翻阅委托账本挑选
          </button>
        </div>

        <button
          type="button"
          onClick={() => onStartCreateTask('in_progress')}
          className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>登记新委托</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {(showAllCheckinStatuses ? tasks : prioritizedInProgressTasks).map((task) => {
          const cat = getQuestCategoryBadge(task.tags);
          const todayLog = getLog(task.id, todayStr);
          const totalHours = getTaskTotalHours(task.id);
          const affinity = taskTimeAffinityMap.get(task.id);
          return (
            <button
              key={task.id}
              type="button"
              onClick={() => onSelectTaskForCheckIn(task, todayStr)}
              className="guild-choice-btn px-4 py-3.5 rounded-2xl guild-card border text-left flex items-center justify-between gap-3 cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="text-xl shrink-0">{cat.icon}</span>
                <div className="min-w-0">
                  <div className="text-sm sm:text-base font-bold text-stone-900 dark:text-amber-50 truncate">
                    {task.title}
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap text-xs text-stone-600 dark:text-amber-200/75 mt-0.5">
                    <span>
                      {RPG_STATUS_META[task.status].rpgLabel} · 累计 {formatHours(totalHours)}
                    </span>
                    {affinity?.isCurrentPeriodMatch ? (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/35 font-bold">
                        ⚡ {affinity.matchedPeriodLabel ?? affinity.topPeriodLabel}常推
                      </span>
                    ) : (
                      affinity?.topPeriodLabel && (
                        <span className="text-stone-500 dark:text-amber-300/60">
                          · {affinity.topPeriodIcon} 常在{affinity.topPeriodLabel}
                        </span>
                      )
                    )}
                  </div>
                </div>
              </div>
              <span
                className={`shrink-0 text-xs px-2.5 py-1 rounded-lg font-bold border ${
                  todayLog
                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-700'
                    : 'bg-amber-500/20 text-amber-900 border-amber-500/40 dark:text-amber-200'
                }`}
              >
                {todayLog ? `✓ ${todayLog.hours ? formatHours(todayLog.hours) : '已报'}` : '立即打卡'}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
