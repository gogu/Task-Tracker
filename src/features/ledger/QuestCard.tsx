import React from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  FileText,
  Flame,
  GripVertical,
  MessageCircle,
} from 'lucide-react';
import { DailyLog, TaskItem } from '../../types';
import { formatHours, getRelativeTimeString } from '../../utils/date';
import { getQuestCategoryBadge } from '../../utils/guildNpc';

interface QuestCardProps {
  task: TaskItem;
  index: number;
  totalInTab: number;
  prevTaskId: string | null;
  nextTaskId: string | null;
  todayStr: string;
  latestLog: DailyLog | undefined;
  todayLog: DailyLog | undefined;
  totalHours: number;
  progressDays: number;
  selectedTag: string | null;
  dropIndicator: 'before' | 'after' | null;
  registerRef: (taskId: string, el: HTMLDivElement | null) => void;
  onDragStart: (e: React.DragEvent, task: TaskItem) => void;
  onDragOver: (e: React.DragEvent, cardId: string, cardStatus: TaskItem['status']) => void;
  onDragLeave: (cardId: string) => void;
  onDrop: (e: React.DragEvent, task: TaskItem) => void;
  onDragEnd: (taskId: string) => void;
  onToggleTag: (tag: string) => void;
  onReorder: (draggedId: string, targetId: string, position: 'before' | 'after') => void;
  onOpenDetail: (taskId: string) => void;
  onInspect: (task: TaskItem) => void;
  onCheckIn: (task: TaskItem, date: string) => void;
}

export const QuestCard = React.memo<QuestCardProps>(
  ({
    task,
    index,
    totalInTab,
    prevTaskId,
    nextTaskId,
    todayStr,
    latestLog,
    todayLog,
    totalHours,
    progressDays,
    selectedTag,
    dropIndicator,
    registerRef,
    onDragStart,
    onDragOver,
    onDragLeave,
    onDrop,
    onDragEnd,
    onToggleTag,
    onReorder,
    onOpenDetail,
    onInspect,
    onCheckIn,
  }) => {
    const cat = getQuestCategoryBadge(task.tags);

    return (
      <div
        ref={(el) => registerRef(task.id, el)}
        draggable
        onDragStart={(e) => onDragStart(e, task)}
        onDragOver={(e) => onDragOver(e, task.id, task.status)}
        onDragLeave={() => onDragLeave(task.id)}
        onDrop={(e) => onDrop(e, task)}
        onDragEnd={() => onDragEnd(task.id)}
        className="relative group rounded-2xl bg-white/88 dark:bg-[#2a231c]/92 border border-amber-800/25 dark:border-amber-700/40 hover:border-amber-600 dark:hover:border-amber-500 p-3 sm:p-4 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-3 cursor-grab active:cursor-grabbing min-w-0"
      >
        {dropIndicator === 'before' && (
          <div className="absolute -top-1.5 inset-x-2 h-0.5 bg-amber-500 rounded-full z-10 pointer-events-none" />
        )}
        {dropIndicator === 'after' && (
          <div className="absolute -bottom-1.5 inset-x-2 h-0.5 bg-amber-500 rounded-full z-10 pointer-events-none" />
        )}

        <div className="flex items-start justify-between gap-2 min-w-0">
          <div className="flex items-start gap-2 min-w-0">
            <GripVertical className="hidden sm:block w-4 h-4 text-amber-800/35 dark:text-amber-300/35 mt-1 shrink-0" />
            <span className={`shrink-0 text-xs px-2 py-0.5 rounded-lg border font-semibold ${cat.ribbonClass}`}>
              {cat.icon} {cat.label}
            </span>
            <h4
              onClick={() => onInspect(task)}
              className="text-sm sm:text-base font-bold text-stone-900 dark:text-amber-50 leading-snug line-clamp-2 cursor-pointer hover:text-amber-700 dark:hover:text-amber-300 transition-colors"
              title={task.title}
            >
              {task.title}
            </h4>
          </div>

          {task.status === 'done' ? (
            <span className="shrink-0 text-[10px] font-black tracking-wider px-2 py-0.5 rounded border-2 border-rose-600/70 text-rose-700 dark:text-rose-300 dark:border-rose-400/70 bg-rose-50/70 dark:bg-rose-950/50 rotate-[-6deg]">
              CLEARED
            </span>
          ) : todayLog ? (
            <span className="shrink-0 text-xs font-bold px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
              ✓ 今日{todayLog.hours ? ` ${formatHours(todayLog.hours)}` : '已报'}
            </span>
          ) : null}
        </div>

        <div className="flex items-center justify-between gap-2 flex-wrap pl-0 sm:pl-6 text-xs">
          <div className="flex items-center gap-1.5 flex-wrap">
            {task.tags.slice(1).map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleTag(tag);
                }}
                className={`px-2 py-0.5 rounded-md text-xs border transition-colors cursor-pointer ${
                  selectedTag === tag
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-amber-900/5 dark:bg-white/5 text-stone-600 dark:text-stone-300 border-amber-800/15 dark:border-white/10 hover:bg-amber-900/10'
                }`}
              >
                #{tag}
              </button>
            ))}
            {latestLog && (
              <span className="text-xs text-stone-500 dark:text-stone-400">
                {getRelativeTimeString(latestLog.date)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 text-xs font-semibold">
            {progressDays > 0 && (
              <span className="flex items-center gap-1 text-amber-600 dark:text-amber-400">
                <Flame className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                {progressDays}天
              </span>
            )}
            {totalHours > 0 && (
              <span className="flex items-center gap-1 text-blue-600 dark:text-blue-400">
                <Clock className="w-3.5 h-3.5" />
                {formatHours(totalHours)}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2 pt-2 border-t border-amber-800/10 dark:border-white/10">
          <div className="flex sm:hidden items-center gap-1">
            <button
              type="button"
              disabled={index === 0}
              onClick={() => prevTaskId && onReorder(task.id, prevTaskId, 'before')}
              aria-label="上移委托"
              title="上移"
              className="p-1.5 rounded-lg border border-amber-800/20 dark:border-white/15 text-stone-600 dark:text-amber-200 hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={index === totalInTab - 1}
              onClick={() => nextTaskId && onReorder(task.id, nextTaskId, 'after')}
              aria-label="下移委托"
              title="下移"
              className="p-1.5 rounded-lg border border-amber-800/20 dark:border-white/15 text-stone-600 dark:text-amber-200 hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => onOpenDetail(task.id)}
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-stone-600 dark:text-stone-300 hover:bg-black/5 dark:hover:bg-white/10 flex items-center gap-1 transition-colors cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>档案</span>
            </button>
            <button
              type="button"
              onClick={() => onInspect(task)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-stone-100 dark:bg-stone-800 text-stone-800 dark:text-stone-200 hover:bg-stone-200 dark:hover:bg-stone-700 flex items-center gap-1 transition-colors cursor-pointer"
            >
              <MessageCircle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span>办理</span>
            </button>
            <button
              type="button"
              onClick={() => onCheckIn(task, todayStr)}
              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white flex items-center gap-1 shadow-2xs transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{todayLog ? '改今日报' : '打卡'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
);

QuestCard.displayName = 'QuestCard';
