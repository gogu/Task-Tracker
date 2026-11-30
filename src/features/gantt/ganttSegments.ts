import { DailyLog, ProgressType, TaskItem, TaskStatus } from '../../types';

export interface DateColMeta {
  dateStr: string;
  dayNum: number;
  monthLabel: string;
  weekdayShort: string;
  weekdayFull: string;
  isToday: boolean;
  isWeekend: boolean;
}

export interface TimelineSegment {
  key: string;
  startIdx: number;
  endIdx: number;
  leftPct: number;
  widthPct: number;
  gradient: string;
  tipType: ProgressType;
  showTipBall: boolean;
}

export interface HoveredLogInfo {
  x: number;
  y: number;
  placeBelow: boolean;
  task: TaskItem;
  colMeta: DateColMeta;
  log: DailyLog;
  cumulativeHours: number;
}

export const EMPTY_SEGMENTS: TimelineSegment[] = [];

export const TIMELINE_TYPE_STYLE: Record<
  ProgressType,
  {
    tail: string;
    mid: string;
    head: string;
    ballColor: string;
    legendGradient: string;
    dotClass: string;
    hoverDotClass: string;
  }
> = {
  progress: {
    tail: 'rgba(59, 130, 246, 0.25)',
    mid: '#3b82f6',
    head: '#3b82f6',
    ballColor: '#3b82f6',
    legendGradient: 'linear-gradient(90deg, rgba(59, 130, 246, 0.25) 0%, #3b82f6 100%)',
    dotClass: 'bg-blue-400',
    hoverDotClass: 'border-white/95 bg-blue-500',
  },
  rest: {
    tail: 'rgba(245, 158, 11, 0.25)',
    mid: '#f59e0b',
    head: '#f59e0b',
    ballColor: '#f59e0b',
    legendGradient: 'linear-gradient(90deg, rgba(245, 158, 11, 0.25) 0%, #f59e0b 100%)',
    dotClass: 'bg-amber-400',
    hoverDotClass: 'border-white/95 bg-amber-500',
  },
  completed: {
    tail: 'rgba(16, 185, 129, 0.28)',
    mid: '#10b981',
    head: '#10b981',
    ballColor: '#10b981',
    legendGradient: 'linear-gradient(90deg, rgba(16, 185, 129, 0.28) 0%, #10b981 100%)',
    dotClass: 'bg-emerald-400',
    hoverDotClass: 'border-white/95 bg-emerald-500',
  },
};

export function buildSegmentGradient(
  segLogs: DailyLog[],
  startIdx: number,
  endIdx: number,
  extendsLeft: boolean,
  extendsRight: boolean,
  totalCols: number
): string {
  const firstType = segLogs[0].progressType;
  const lastType = segLogs[segLogs.length - 1].progressType;
  const allSameType = segLogs.every((l) => l.progressType === firstType);

  if (allSameType) {
    const style = TIMELINE_TYPE_STYLE[lastType];
    if (extendsLeft && extendsRight) {
      return `linear-gradient(90deg, ${style.mid} 0%, ${style.mid} 100%)`;
    }
    if (extendsLeft) {
      return `linear-gradient(90deg, ${style.mid} 0%, ${style.head} 100%)`;
    }
    if (extendsRight) {
      return `linear-gradient(90deg, ${style.tail} 0%, ${style.mid} 55%, ${style.mid} 100%)`;
    }
    return `linear-gradient(90deg, ${style.tail} 0%, ${style.mid} 45%, ${style.head} 100%)`;
  }

  const segStartCol = extendsLeft ? 0 : startIdx + 0.1;
  const segEndCol = extendsRight ? totalCols : endIdx + 0.5;
  const span = Math.max(0.01, segEndCol - segStartCol);

  const firstStyle = TIMELINE_TYPE_STYLE[firstType];
  const lastStyle = TIMELINE_TYPE_STYLE[lastType];
  const stops: string[] = [`${extendsLeft ? firstStyle.mid : firstStyle.tail} 0%`];

  for (let i = 0; i < segLogs.length; i++) {
    const colCenter = startIdx + i + 0.5;
    const rawPct = ((colCenter - segStartCol) / span) * 100;
    const pct = Math.max(1, Math.min(99, Math.round(rawPct * 10) / 10));
    stops.push(`${TIMELINE_TYPE_STYLE[segLogs[i].progressType].mid} ${pct}%`);
  }

  stops.push(`${extendsRight ? lastStyle.mid : lastStyle.head} 100%`);
  return `linear-gradient(90deg, ${stops.join(', ')})`;
}

export const getRowStatusClasses = (status: TaskStatus) => {
  switch (status) {
    case 'in_progress':
      return {
        rowBg: 'bg-white/75 hover:bg-amber-50/70 dark:bg-[#282019]/85 dark:hover:bg-[#33281f]',
        border: 'border-amber-800/15 dark:border-amber-700/25',
        badge:
          'bg-blue-100/90 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300 border border-blue-300/70 dark:border-blue-800/60',
        dotClass: 'bg-blue-500',
        statusLabel: '攻略中',
      };
    case 'done':
      return {
        rowBg:
          'bg-emerald-50/70 hover:bg-emerald-100/60 dark:bg-emerald-950/20 dark:hover:bg-emerald-950/30',
        border: 'border-emerald-700/20 dark:border-emerald-800/30',
        badge:
          'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300 border border-emerald-300/70 dark:border-emerald-800/60',
        dotClass: 'bg-emerald-500',
        statusLabel: '已达成',
      };
    case 'paused':
      return {
        rowBg:
          'bg-amber-100/55 hover:bg-amber-100/85 dark:bg-amber-950/25 dark:hover:bg-amber-950/35',
        border: 'border-amber-700/20 dark:border-amber-800/35',
        badge:
          'bg-amber-100 text-amber-900 dark:bg-amber-900/60 dark:text-amber-200 border border-amber-300/80 dark:border-amber-800/60',
        dotClass: 'bg-amber-500',
        statusLabel: '已冻结',
      };
    case 'backlog':
    default:
      return {
        rowBg:
          'bg-stone-200/45 hover:bg-stone-200/75 dark:bg-stone-900/45 dark:hover:bg-stone-800/60',
        border: 'border-stone-400/25 dark:border-stone-700/40',
        badge:
          'bg-stone-200/90 text-stone-700 dark:bg-stone-800 dark:text-stone-300 border border-stone-300/80 dark:border-stone-700',
        dotClass: 'bg-stone-400',
        statusLabel: '待接取',
      };
  }
};

/**
 * Reuses TaskDataContext's pre-sorted `logsByTaskId` (descending by date)
 * to construct date->log maps and chronological prefix-sum cumulative hours
 * in a single reverse pass with zero extra Array.sort calls.
 */
export function buildTaskDateAndCumulativeMaps(logsByTaskId: Map<string, DailyLog[]>): {
  logsByTaskMap: Map<string, Map<string, DailyLog>>;
  cumulativeHoursByTaskId: Map<string, Map<string, number>>;
} {
  const logsByTaskMap = new Map<string, Map<string, DailyLog>>();
  const cumulativeHoursByTaskId = new Map<string, Map<string, number>>();

  logsByTaskId.forEach((taskLogsDesc, taskId) => {
    const dateMap = new Map<string, DailyLog>();
    const dateHours = new Map<string, number>();
    let running = 0;

    // taskLogsDesc is sorted newest -> oldest; iterate backwards for oldest -> newest
    for (let i = taskLogsDesc.length - 1; i >= 0; i--) {
      const log = taskLogsDesc[i];
      dateMap.set(log.date, log);
      const h = log.hours;
      if (typeof h === 'number' && !isNaN(h)) {
        running += h;
      }
      dateHours.set(log.date, Math.round(running * 10) / 10);
    }

    logsByTaskMap.set(taskId, dateMap);
    cumulativeHoursByTaskId.set(taskId, dateHours);
  });

  return { logsByTaskMap, cumulativeHoursByTaskId };
}

export function buildTaskTimelineSegments(params: {
  displayedTasks: TaskItem[];
  dates: string[];
  logsByTaskMap: Map<string, Map<string, DailyLog>>;
  prevWindowDate: string | null;
  nextWindowDate: string | null;
}): Map<string, TimelineSegment[]> {
  const { displayedTasks, dates, logsByTaskMap, prevWindowDate, nextWindowDate } = params;
  const map = new Map<string, TimelineSegment[]>();
  const totalCols = dates.length;
  if (totalCols === 0) return map;

  displayedTasks.forEach((task) => {
    const taskDateMap = logsByTaskMap.get(task.id);
    if (!taskDateMap || taskDateMap.size === 0) return;

    const segments: TimelineSegment[] = [];
    let segStart = -1;
    let segLogs: DailyLog[] = [];

    const flushSegment = (endIdx: number) => {
      if (segStart < 0 || segLogs.length === 0) return;
      const extendsLeft = segStart === 0 && !!(prevWindowDate && taskDateMap.has(prevWindowDate));
      const extendsRight =
        endIdx === totalCols - 1 && !!(nextWindowDate && taskDateMap.has(nextWindowDate));

      const leftPct = extendsLeft ? 0 : ((segStart + 0.1) / totalCols) * 100;
      const rightPct = extendsRight ? 100 : ((endIdx + 0.5) / totalCols) * 100;
      const widthPct = Math.max(0.5, rightPct - leftPct);
      const tipType = segLogs[segLogs.length - 1].progressType;

      segments.push({
        key: `${dates[segStart]}_${dates[endIdx]}`,
        startIdx: segStart,
        endIdx,
        leftPct: Math.round(leftPct * 1000) / 1000,
        widthPct: Math.round(widthPct * 1000) / 1000,
        gradient: buildSegmentGradient(
          segLogs,
          segStart,
          endIdx,
          extendsLeft,
          extendsRight,
          totalCols
        ),
        tipType,
        showTipBall: !extendsRight,
      });

      segStart = -1;
      segLogs = [];
    };

    for (let i = 0; i < totalCols; i++) {
      const log = taskDateMap.get(dates[i]);
      if (log) {
        if (segStart < 0) segStart = i;
        segLogs.push(log);
      } else if (segStart >= 0) {
        flushSegment(i - 1);
      }
    }
    if (segStart >= 0) {
      flushSegment(totalCols - 1);
    }

    if (segments.length > 0) {
      map.set(task.id, segments);
    }
  });

  return map;
}
