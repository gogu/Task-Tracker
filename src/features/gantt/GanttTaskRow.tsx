import React from 'react';
import { GripVertical } from 'lucide-react';
import { DailyLog, TaskItem } from '../../types';
import {
  DateColMeta,
  getRowStatusClasses,
  TIMELINE_TYPE_STYLE,
  TimelineSegment,
} from './ganttSegments';

interface GanttTaskRowProps {
  task: TaskItem;
  dateColumns: DateColMeta[];
  nextWindowDate: string | null;
  taskLogsByDate: Map<string, DailyLog> | undefined;
  segments: TimelineSegment[];
  isDragging: boolean;
  dragOverPos: 'before' | 'after' | null;
  onOpenDetail: (taskId: string) => void;
  onClickCell: (task: TaskItem, dateStr: string) => void;
  onHoverLog: (
    targetEl: HTMLElement,
    task: TaskItem,
    colMeta: DateColMeta,
    log: DailyLog
  ) => void;
  onLeaveLog: () => void;
  onDragStart: (e: React.DragEvent, taskId: string) => void;
  onDragOver: (e: React.DragEvent, taskId: string) => void;
  onDragLeave: (e: React.DragEvent) => void;
  onDrop: (e: React.DragEvent, taskId: string) => void;
  onDragEnd: () => void;
}

export const GanttTaskRow = React.memo<GanttTaskRowProps>(
  ({
    task,
    dateColumns,
    nextWindowDate,
    taskLogsByDate,
    segments,
    isDragging,
    dragOverPos,
    onOpenDetail,
    onClickCell,
    onHoverLog,
    onLeaveLog,
    onDragStart,
    onDragOver,
    onDragLeave,
    onDrop,
    onDragEnd,
  }) => {
    const statusStyle = getRowStatusClasses(task.status);
    const totalCols = dateColumns.length;

    return (
      <div
        draggable
        onDragStart={(e) => onDragStart(e, task.id)}
        onDragOver={(e) => onDragOver(e, task.id)}
        onDragLeave={onDragLeave}
        onDrop={(e) => onDrop(e, task.id)}
        onDragEnd={onDragEnd}
        className={`flex w-full min-w-0 border-b ${statusStyle.border} ${statusStyle.rowBg} transition-colors group relative ${
          isDragging ? 'opacity-40' : ''
        }`}
      >
        {dragOverPos === 'before' && (
          <div className="absolute top-0 left-0 right-0 h-0.5 bg-amber-500 z-30 pointer-events-none" />
        )}
        {dragOverPos === 'after' && (
          <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-amber-500 z-30 pointer-events-none" />
        )}

        {/* Task Label Card */}
        <div className="w-28 sm:w-52 md:w-60 shrink-0 px-1.5 sm:px-2 py-2 border-r border-amber-800/20 dark:border-amber-700/35 flex items-center gap-1.5 min-w-0 max-sm:sticky max-sm:left-0 max-sm:z-20 max-sm:bg-[#fbf3df] dark:max-sm:bg-[#201b16]">
          <GripVertical className="w-3.5 h-3.5 text-amber-800/25 dark:text-amber-300/25 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity cursor-grab active:cursor-grabbing hidden sm:block" />
          <div
            onClick={() => onOpenDetail(task.id)}
            className="flex items-center gap-1.5 min-w-0 flex-1 cursor-pointer hover:opacity-85 transition-opacity"
          >
            <span
              className={`sm:hidden w-2 h-2 rounded-full shrink-0 ${statusStyle.dotClass}`}
              aria-hidden="true"
            />
            <span
              className={`hidden sm:inline-block shrink-0 text-[9px] sm:text-[10px] px-1.5 py-0.5 rounded font-bold ${statusStyle.badge}`}
            >
              {statusStyle.statusLabel}
            </span>
            <span
              className="text-xs font-bold text-stone-900 dark:text-amber-50 truncate group-hover:text-amber-700 dark:group-hover:text-amber-300 transition-colors"
              title={task.title}
            >
              {task.title}
            </span>
          </div>
        </div>

        {/* Dual-Layer Timeline Container: Bottom = Grid Cells, Top = Continuous Gradient Thin Lines */}
        <div className="flex-1 min-w-0 relative isolate flex">
          {/* Bottom Layer: Grid Cells & Vertical Axes */}
          <div
            className="flex-1 min-w-0 grid items-stretch"
            style={{ gridTemplateColumns: `repeat(${totalCols}, minmax(0, 1fr))` }}
          >
            {dateColumns.map((col, dateIdx) => {
              const log = taskLogsByDate?.get(col.dateStr);
              const nextDateStr =
                dateIdx < totalCols - 1 ? dateColumns[dateIdx + 1].dateStr : nextWindowDate;
              const hasNextLog = !!(log && nextDateStr && taskLogsByDate?.has(nextDateStr));
              const isTipCell = !!(log && !hasNextLog);
              const typeStyle = log ? TIMELINE_TYPE_STYLE[log.progressType] : null;

              return (
                <div
                  key={col.dateStr}
                  onClick={() => onClickCell(task, col.dateStr)}
                  onMouseEnter={
                    log ? (e) => onHoverLog(e.currentTarget, task, col, log) : undefined
                  }
                  onMouseLeave={log ? onLeaveLog : undefined}
                  className={`min-w-0 h-full flex items-center justify-center border-r border-amber-800/10 dark:border-amber-700/15 relative cursor-pointer group/cell ${
                    col.isToday
                      ? 'bg-amber-500/15 dark:bg-amber-500/20'
                      : col.isWeekend
                      ? 'bg-black/[0.025] dark:bg-white/[0.02]'
                      : ''
                  } ${
                    log
                      ? 'hover:bg-amber-500/15 dark:hover:bg-amber-500/25'
                      : 'hover:bg-amber-500/10 dark:hover:bg-amber-500/15'
                  } transition-colors`}
                >
                  {col.isToday && (
                    <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-px bg-amber-600/45 pointer-events-none" />
                  )}

                  {log && typeStyle ? (
                    <span
                      className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none z-20 rounded-full opacity-0 scale-75 group-hover/cell:opacity-100 group-hover/cell:scale-100 transition-all duration-150 ${
                        isTipCell
                          ? 'w-4 h-4 sm:w-[18px] sm:h-[18px] border-2 border-white/90 dark:border-amber-100/90'
                          : `w-2.5 h-2.5 border-2 ${typeStyle.hoverDotClass}`
                      }`}
                    />
                  ) : (
                    <span className="w-1.5 h-1.5 rounded-full bg-transparent group-hover/cell:bg-amber-500/55 transition-colors pointer-events-none" />
                  )}
                </div>
              );
            })}
          </div>

          {/* Top Layer: Continuous Gradient Thin Lines & Tip Spheres (unbroken by vertical axes) */}
          {segments.length > 0 && (
            <div className="absolute inset-0 pointer-events-none z-10">
              {segments.map((seg) => {
                const tipStyle = TIMELINE_TYPE_STYLE[seg.tipType];
                return (
                  <div
                    key={seg.key}
                    style={{
                      left: `${seg.leftPct}%`,
                      width: `${seg.widthPct}%`,
                      background: seg.gradient,
                    }}
                    className="absolute top-1/2 -translate-y-1/2 h-[5.25px] sm:h-[6px] rounded-full"
                  >
                    {seg.showTipBall && (
                      <span
                        style={{ backgroundColor: tipStyle.ballColor }}
                        className="absolute right-0 top-1/2 translate-x-1/2 -translate-y-1/2 w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }
);

GanttTaskRow.displayName = 'GanttTaskRow';
