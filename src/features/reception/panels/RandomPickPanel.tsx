import React from 'react';
import { TaskItem } from '../../../types';
import { getQuestCategoryBadge } from '../../../utils/guildNpc';
import { useTaskData } from '../../../context/TaskDataContext';

interface RandomPickPanelProps {
  pickedTask: TaskItem;
  todayStr: string;
  onAcceptQuest: (task: TaskItem) => void;
  onCheckInNow: (task: TaskItem, date: string) => void;
  onReroll: (excludeId: string) => void;
  onInspectTask: (task: TaskItem) => void;
}

export const RandomPickPanel: React.FC<RandomPickPanelProps> = ({
  pickedTask,
  todayStr,
  onAcceptQuest,
  onCheckInNow,
  onReroll,
  onInspectTask,
}) => {
  const { tasks } = useTaskData();
  const cat = getQuestCategoryBadge(pickedTask.tags);
  const otherBacklogs = tasks.filter(
    (t) => t.status === 'backlog' && t.id !== pickedTask.id
  );

  return (
    <div className="space-y-5">
      <div className="p-6 rounded-2xl guild-card border-2 border-purple-500/45 space-y-4">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-extrabold px-2.5 py-1 rounded-lg bg-purple-500/15 text-purple-800 dark:text-purple-200 border border-purple-400/40">
            🎲 命运之骰选中
          </span>
          <span className={`text-xs px-2.5 py-1 rounded-lg border font-semibold ${cat.ribbonClass}`}>
            {cat.icon} {cat.label}
          </span>
        </div>
        <h4 className="text-lg sm:text-xl font-extrabold text-stone-900 dark:text-amber-50">
          《{pickedTask.title}》
        </h4>
        <div className="flex flex-wrap gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => onAcceptQuest(pickedTask)}
            className="guild-choice-btn px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs sm:text-sm cursor-pointer"
          >
            🔥 正式接取（移至攻略中）
          </button>
          <button
            type="button"
            onClick={() => onCheckInNow(pickedTask, todayStr)}
            className="guild-choice-btn px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm cursor-pointer"
          >
            ⚡ 直接打卡开玩
          </button>
          <button
            type="button"
            onClick={() => onReroll(pickedTask.id)}
            className="guild-choice-btn px-4 py-2.5 rounded-xl guild-subpanel border font-bold text-xs sm:text-sm cursor-pointer"
          >
            🎲 换一个再抽
          </button>
        </div>
      </div>

      {otherBacklogs.length > 0 && (
        <div className="p-4 rounded-2xl guild-subpanel border space-y-2.5">
          <div className="text-xs sm:text-sm font-bold text-stone-700 dark:text-amber-200">
            「待接取」书架其他候选项
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {otherBacklogs.slice(0, 8).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onInspectTask(t)}
                className="px-3 py-2 rounded-xl guild-card border text-left text-xs sm:text-sm font-semibold truncate hover:border-amber-500 cursor-pointer"
              >
                {getQuestCategoryBadge(t.tags).icon} {t.title}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
