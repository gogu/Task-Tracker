import React, { useCallback, useMemo } from 'react';
import { BookOpen, Plus } from 'lucide-react';
import { TaskItem, TaskStatus } from '../../types';
import { RPG_STATUS_META } from '../../utils/guildNpc';
import { useTaskData } from '../../context/TaskDataContext';
import { useTaskUi } from '../../context/TaskUiContext';
import { LEDGER_TABS } from '../reception/types';
import { QuestCard } from './QuestCard';
import { useLedgerDragDrop } from './useLedgerDragDrop';

interface QuestLedgerOverlayProps {
  activeLedgerTab: TaskStatus;
  setActiveLedgerTab: (tab: TaskStatus) => void;
  tasksByStatus: Record<TaskStatus, TaskItem[]>;
  todayStr: string;
  showLeftNpcStage: boolean;
  companionToggle: React.ReactNode;
  onStartCreateTask: (defaultStatus: TaskStatus) => void;
  onCloseLedger: () => void;
  onInspectTask: (task: TaskItem) => void;
  onCheckInTask: (task: TaskItem, date: string) => void;
  onQuickMoveStatus: (task: TaskItem, targetStatus: TaskStatus) => void;
}

export const QuestLedgerOverlay: React.FC<QuestLedgerOverlayProps> = ({
  activeLedgerTab,
  setActiveLedgerTab,
  tasksByStatus,
  todayStr,
  showLeftNpcStage,
  companionToggle,
  onStartCreateTask,
  onCloseLedger,
  onInspectTask,
  onCheckInTask,
  onQuickMoveStatus,
}) => {
  const {
    reorderTasks,
    getLog,
    getLogsForTask,
    getLatestLogForTask,
    getTaskTotalHours,
  } = useTaskData();
  const { selectedTag, setSelectedTag, openTaskDetail } = useTaskUi();

  const {
    draggedTaskStatus,
    dragOverTab,
    setDragOverTab,
    dragOverCardId,
    dropPosition,
    registerCardRef,
    handleCardDragStart,
    handleCardDragEnd,
    handleCardDragOver,
    handleCardDragLeave,
    handleCardDrop,
    handleTabDrop,
  } = useLedgerDragDrop({
    onQuickMoveStatus,
    onSelectTab: setActiveLedgerTab,
  });

  const currentLedgerTasks = tasksByStatus[activeLedgerTab];

  // Precompute progressDays for current tab in one pass over each task's pre-indexed logs
  const progressDaysMap = useMemo(() => {
    const map = new Map<string, number>();
    for (let i = 0; i < currentLedgerTasks.length; i++) {
      const t = currentLedgerTasks[i];
      const tLogs = getLogsForTask(t.id);
      let count = 0;
      for (let j = 0; j < tLogs.length; j++) {
        const pt = tLogs[j].progressType;
        if (pt === 'progress' || pt === 'completed') count++;
      }
      map.set(t.id, count);
    }
    return map;
  }, [currentLedgerTasks, getLogsForTask]);

  const handleToggleTag = useCallback(
    (tag: string) => {
      setSelectedTag(selectedTag === tag ? null : tag);
    },
    [selectedTag, setSelectedTag]
  );

  return (
    <div className="flex-1 min-h-0 guild-parchment rounded-2xl border-2 border-amber-700/60 dark:border-amber-600/50 shadow-2xl flex flex-col overflow-hidden overflow-x-hidden">
      <div className="px-4 sm:px-5 pt-3.5 pb-0 border-b border-amber-800/20 dark:border-amber-700/30 bg-[#f3e6c8]/90 dark:bg-[#2a221a]/95 shrink-0">
        <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="w-5 h-5 text-amber-800 dark:text-amber-400 shrink-0" />
            <h3 className="text-base sm:text-lg font-extrabold text-amber-950 dark:text-amber-100 tracking-wide">
              公会委托账本
            </h3>
            <span className="hidden xl:inline text-xs text-amber-800/75 dark:text-amber-300/75">
              · 拖拽卡片可排序，拖至页签可跨状态调动
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {companionToggle}
            <button
              type="button"
              onClick={() => onStartCreateTask(activeLedgerTab)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-amber-50 text-xs sm:text-sm font-bold shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>登记新委托</span>
            </button>
            <button
              type="button"
              onClick={onCloseLedger}
              className="px-3 py-1.5 rounded-xl text-amber-900/80 dark:text-amber-200/80 hover:bg-black/10 dark:hover:bg-white/10 text-xs sm:text-sm font-bold transition-colors cursor-pointer"
            >
              返回大厅
            </button>
          </div>
        </div>

        {/* 4 Status Bookmark Tabs */}
        <div className="grid grid-cols-4 sm:flex sm:items-center sm:flex-wrap gap-1.5">
          {LEDGER_TABS.map((statusKey) => {
            const meta = RPG_STATUS_META[statusKey];
            const count = tasksByStatus[statusKey].length;
            const isActive = activeLedgerTab === statusKey;
            const isDropTarget = dragOverTab === statusKey && draggedTaskStatus !== statusKey;

            return (
              <button
                key={statusKey}
                type="button"
                onClick={() => setActiveLedgerTab(statusKey)}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (draggedTaskStatus !== statusKey) {
                    setDragOverTab(statusKey);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverTab === statusKey) setDragOverTab(null);
                }}
                onDrop={(e) => handleTabDrop(e, statusKey)}
                title={meta.rpgLabel}
                aria-label={`${meta.rpgLabel} (${count})`}
                className={`px-2 sm:px-3.5 py-2 rounded-t-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1 sm:gap-1.5 border-t border-x transition-all cursor-pointer shrink-0 ${
                  isDropTarget
                    ? 'bg-blue-100 dark:bg-blue-900/70 border-blue-500 text-blue-900 dark:text-blue-100 scale-[1.03]'
                    : isActive
                      ? `${meta.tabAccent} border-amber-700/40 dark:border-amber-600/50 shadow-2xs`
                      : 'bg-black/5 dark:bg-white/5 border-transparent text-stone-600 dark:text-stone-400 hover:bg-black/10 dark:hover:bg-white/10'
                }`}
              >
                <span className="text-sm sm:text-inherit">{meta.icon}</span>
                <span className="hidden sm:inline">{meta.rpgLabel}</span>
                <span className="text-xs font-mono px-1.5 py-0.2 rounded-full bg-black/10 dark:bg-white/10">
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Ledger Pages Body */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-5">
        {currentLedgerTasks.length === 0 ? (
          <div className="h-full min-h-[200px] flex flex-col items-center justify-center text-center border-2 border-dashed border-amber-800/25 dark:border-amber-700/35 rounded-2xl p-8">
            <p className="text-sm sm:text-base font-semibold text-amber-900/75 dark:text-amber-200/75">
              「{RPG_STATUS_META[activeLedgerTab].rpgLabel}」这一页目前还是空白的呢~
            </p>
            <button
              type="button"
              onClick={() => onStartCreateTask(activeLedgerTab)}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>在此页登记新委托</span>
            </button>
          </div>
        ) : (
          <div
            className={`grid grid-cols-1 gap-3 ${
              !showLeftNpcStage ? 'md:grid-cols-2 xl:grid-cols-3' : 'md:grid-cols-2'
            }`}
          >
            {currentLedgerTasks.map((task, idx) => (
              <QuestCard
                key={task.id}
                task={task}
                index={idx}
                totalInTab={currentLedgerTasks.length}
                prevTaskId={idx > 0 ? currentLedgerTasks[idx - 1].id : null}
                nextTaskId={
                  idx < currentLedgerTasks.length - 1 ? currentLedgerTasks[idx + 1].id : null
                }
                todayStr={todayStr}
                latestLog={getLatestLogForTask(task.id)}
                todayLog={getLog(task.id, todayStr)}
                totalHours={getTaskTotalHours(task.id)}
                progressDays={progressDaysMap.get(task.id) ?? 0}
                selectedTag={selectedTag}
                dropIndicator={dragOverCardId === task.id ? dropPosition : null}
                registerRef={registerCardRef}
                onDragStart={handleCardDragStart}
                onDragOver={handleCardDragOver}
                onDragLeave={handleCardDragLeave}
                onDrop={handleCardDrop}
                onDragEnd={handleCardDragEnd}
                onToggleTag={handleToggleTag}
                onReorder={reorderTasks}
                onOpenDetail={openTaskDetail}
                onInspect={onInspectTask}
                onCheckIn={onCheckInTask}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default QuestLedgerOverlay;
