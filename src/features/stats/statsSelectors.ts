import { DailyLog, StatsPeriod, TaskItem, TASK_STATUS_CONFIG } from '../../types';
import { addDays, getMonthRange, getWeekRange } from '../../utils/date';

export type ShareDimension = 'task' | 'status' | 'tag';

export interface DonutSlice {
  id: string;
  label: string;
  hours: number;
  percentage: number;
  color: string;
  subLabel?: string;
}

export interface PeriodWindow {
  startDate: string;
  endDate: string;
  dates: string[];
}

export interface PeriodMetrics {
  totalHours: number;
  completedHours: number;
  inProgressHours: number;
  pausedOrBacklogHours: number;
  otherHours: number;
  completedRatio: number;
  progressLogCount: number;
  totalLogCount: number;
  completedTasksCount: number;
  activeDaysCount: number;
  totalDaysCount: number;
  avgDailyHours: number;
  avgActiveDayHours: number;
  prevDayDiffHours: number | null;
}

export interface TaskBreakdownItem {
  task: TaskItem;
  hours: number;
  logCount: number;
  progressCount: number;
  latestNote?: string;
  latestDate: string;
  isCompleted: boolean;
  percentage: number;
  color: string;
}

export interface DailySeriesPoint {
  date: string;
  totalHours: number;
  completedHours: number;
  otherHours: number;
  logCount: number;
}

export interface DailySeriesResult {
  series: DailySeriesPoint[];
  maxHours: number;
}

export interface ActiveDateDetailItem {
  log: DailyLog;
  task: TaskItem;
  hours: number;
  isComp: boolean;
}

export interface ActiveDateDetail {
  date: string;
  items: ActiveDateDetailItem[];
  dayTotalHours: number;
  dayCompletedHours: number;
  dayCompletedRatio: number;
}

export const SLICE_PALETTE = [
  '#2563eb', // blue-600
  '#10b981', // emerald-500
  '#8b5cf6', // violet-500
  '#f59e0b', // amber-500
  '#ec4899', // pink-500
  '#06b6d4', // cyan-500
  '#f97316', // orange-500
  '#6366f1', // indigo-500
];

export function round1(num: number): number {
  return Math.round(num * 10) / 10;
}

export function isCompletedTaskLog(log: DailyLog, task?: TaskItem): boolean {
  if (!task) return log.progressType === 'completed';
  return task.status === 'done' || log.progressType === 'completed';
}

export function computePeriodWindow(period: StatsPeriod, pivotDate: string): PeriodWindow {
  if (period === 'day') {
    return {
      startDate: pivotDate,
      endDate: pivotDate,
      dates: [pivotDate],
    };
  }
  if (period === 'week') {
    return getWeekRange(pivotDate);
  }
  return getMonthRange(pivotDate);
}

export function computePeriodMetrics(params: {
  periodLogs: DailyLog[];
  taskMap: Map<string, TaskItem>;
  filteredTasks: TaskItem[];
  periodWindow: PeriodWindow;
  period: StatsPeriod;
  pivotDate: string;
  allLogs: DailyLog[];
}): PeriodMetrics {
  const { periodLogs, taskMap, filteredTasks, periodWindow, period, pivotDate, allLogs } = params;
  let totalHours = 0;
  let completedHours = 0;
  let inProgressHours = 0;
  let pausedOrBacklogHours = 0;
  let progressLogCount = 0;
  const completedTaskIds = new Set<string>();
  const activeDates = new Set<string>();

  periodLogs.forEach((log) => {
    const task = taskMap.get(log.taskId);
    const h = typeof log.hours === 'number' && !isNaN(log.hours) ? log.hours : 0;
    totalHours += h;

    if (h > 0 || log.progressType !== 'rest') {
      activeDates.add(log.date);
    }

    if (log.progressType === 'progress' || log.progressType === 'completed') {
      progressLogCount++;
    }

    if (isCompletedTaskLog(log, task)) {
      completedHours += h;
      completedTaskIds.add(log.taskId);
    } else if (task?.status === 'in_progress') {
      inProgressHours += h;
    } else {
      pausedOrBacklogHours += h;
    }
  });

  // Also include tasks whose completedDate falls in this period
  filteredTasks.forEach((t) => {
    if (
      t.status === 'done' &&
      t.completedDate &&
      t.completedDate >= periodWindow.startDate &&
      t.completedDate <= periodWindow.endDate
    ) {
      completedTaskIds.add(t.id);
    }
  });

  totalHours = round1(totalHours);
  completedHours = round1(completedHours);
  inProgressHours = round1(inProgressHours);
  pausedOrBacklogHours = round1(pausedOrBacklogHours);
  const otherHours = round1(Math.max(0, totalHours - completedHours));

  const completedRatio = totalHours > 0 ? (completedHours / totalHours) * 100 : 0;
  const activeDaysCount = activeDates.size;
  const totalDaysCount = periodWindow.dates.length;
  const avgDailyHours = totalDaysCount > 0 ? round1(totalHours / totalDaysCount) : 0;
  const avgActiveDayHours = activeDaysCount > 0 ? round1(totalHours / activeDaysCount) : 0;

  let prevDayDiffHours: number | null = null;
  if (period === 'day') {
    const prevDate = addDays(pivotDate, -1);
    const prevHours = round1(
      allLogs
        .filter((l) => taskMap.has(l.taskId) && l.date === prevDate)
        .reduce((sum, l) => sum + (typeof l.hours === 'number' && !isNaN(l.hours) ? l.hours : 0), 0)
    );
    prevDayDiffHours = round1(totalHours - prevHours);
  }

  return {
    totalHours,
    completedHours,
    inProgressHours,
    pausedOrBacklogHours,
    otherHours,
    completedRatio,
    progressLogCount,
    totalLogCount: periodLogs.length,
    completedTasksCount: completedTaskIds.size,
    activeDaysCount,
    totalDaysCount,
    avgDailyHours,
    avgActiveDayHours,
    prevDayDiffHours,
  };
}

export function computeTaskBreakdown(
  periodLogs: DailyLog[],
  taskMap: Map<string, TaskItem>,
  totalHours: number
): TaskBreakdownItem[] {
  const statsByTask = new Map<
    string,
    {
      task: TaskItem;
      hours: number;
      logCount: number;
      progressCount: number;
      latestNote?: string;
      latestDate: string;
      isCompleted: boolean;
    }
  >();

  periodLogs.forEach((log) => {
    const task = taskMap.get(log.taskId);
    if (!task) return;
    const h = typeof log.hours === 'number' && !isNaN(log.hours) ? log.hours : 0;
    const existing = statsByTask.get(task.id);
    const isComp = isCompletedTaskLog(log, task);

    if (existing) {
      existing.hours = round1(existing.hours + h);
      existing.logCount += 1;
      if (log.progressType === 'progress' || log.progressType === 'completed') {
        existing.progressCount += 1;
      }
      if (log.date >= existing.latestDate) {
        existing.latestDate = log.date;
        if (log.note) existing.latestNote = log.note;
      }
      if (isComp) existing.isCompleted = true;
    } else {
      statsByTask.set(task.id, {
        task,
        hours: round1(h),
        logCount: 1,
        progressCount: log.progressType === 'progress' || log.progressType === 'completed' ? 1 : 0,
        latestNote: log.note,
        latestDate: log.date,
        isCompleted: isComp,
      });
    }
  });

  const list = Array.from(statsByTask.values()).sort((a, b) => {
    if (b.hours !== a.hours) return b.hours - a.hours;
    return b.logCount - a.logCount;
  });

  return list.map((item, idx) => ({
    ...item,
    percentage: totalHours > 0 ? (item.hours / totalHours) * 100 : 0,
    color: SLICE_PALETTE[idx % SLICE_PALETTE.length],
  }));
}

export function computeDailySeries(
  dates: string[],
  periodLogs: DailyLog[],
  taskMap: Map<string, TaskItem>
): DailySeriesResult {
  const mapByDate = new Map<string, DailySeriesPoint>();

  dates.forEach((d) => {
    mapByDate.set(d, {
      date: d,
      totalHours: 0,
      completedHours: 0,
      otherHours: 0,
      logCount: 0,
    });
  });

  periodLogs.forEach((log) => {
    const entry = mapByDate.get(log.date);
    if (!entry) return;
    const task = taskMap.get(log.taskId);
    const h = typeof log.hours === 'number' && !isNaN(log.hours) ? log.hours : 0;
    entry.totalHours = round1(entry.totalHours + h);
    if (isCompletedTaskLog(log, task)) {
      entry.completedHours = round1(entry.completedHours + h);
    } else {
      entry.otherHours = round1(entry.otherHours + h);
    }
    entry.logCount += 1;
  });

  const series = Array.from(mapByDate.values());
  const maxHours = Math.max(...series.map((s) => s.totalHours), 1);
  return { series, maxHours };
}

export function computeDonutSlices(
  shareDimension: ShareDimension,
  taskBreakdown: TaskBreakdownItem[],
  metrics: Pick<
    PeriodMetrics,
    'totalHours' | 'completedHours' | 'inProgressHours' | 'pausedOrBacklogHours'
  >
): DonutSlice[] {
  if (metrics.totalHours <= 0) return [];

  if (shareDimension === 'task') {
    const withHours = taskBreakdown.filter((t) => t.hours > 0);
    if (withHours.length <= 7) {
      return withHours.map((item) => ({
        id: item.task.id,
        label: item.task.title,
        hours: item.hours,
        percentage: item.percentage,
        color: item.color,
        subLabel: TASK_STATUS_CONFIG[item.task.status].label,
      }));
    }
    const top6 = withHours.slice(0, 6);
    const restHours = round1(withHours.slice(6).reduce((s, i) => s + i.hours, 0));
    const slices: DonutSlice[] = top6.map((item) => ({
      id: item.task.id,
      label: item.task.title,
      hours: item.hours,
      percentage: item.percentage,
      color: item.color,
      subLabel: TASK_STATUS_CONFIG[item.task.status].label,
    }));
    if (restHours > 0) {
      slices.push({
        id: 'other-tasks',
        label: `其他任务 (${withHours.length - 6} 项)`,
        hours: restHours,
        percentage: (restHours / metrics.totalHours) * 100,
        color: '#94a3b8',
      });
    }
    return slices;
  }

  if (shareDimension === 'status') {
    const items: DonutSlice[] = [];
    if (metrics.completedHours > 0) {
      items.push({
        id: 'status-done',
        label: '已完成 / 通关任务',
        hours: metrics.completedHours,
        percentage: (metrics.completedHours / metrics.totalHours) * 100,
        color: '#10b981',
        subLabel: '已完成状态或达成通关打卡',
      });
    }
    if (metrics.inProgressHours > 0) {
      items.push({
        id: 'status-in-progress',
        label: '进行中任务',
        hours: metrics.inProgressHours,
        percentage: (metrics.inProgressHours / metrics.totalHours) * 100,
        color: '#2563eb',
        subLabel: '持续推进中',
      });
    }
    if (metrics.pausedOrBacklogHours > 0) {
      items.push({
        id: 'status-other',
        label: '搁置 / 未开始任务',
        hours: metrics.pausedOrBacklogHours,
        percentage: (metrics.pausedOrBacklogHours / metrics.totalHours) * 100,
        color: '#f59e0b',
        subLabel: '暂停或待启动',
      });
    }
    return items;
  }

  const tagHoursMap = new Map<string, { hours: number; taskCount: number }>();
  taskBreakdown.forEach((item) => {
    if (item.hours <= 0) return;
    const primaryTag = item.task.tags[0] || '默认/未分类';
    const prev = tagHoursMap.get(primaryTag) || { hours: 0, taskCount: 0 };
    tagHoursMap.set(primaryTag, {
      hours: round1(prev.hours + item.hours),
      taskCount: prev.taskCount + 1,
    });
  });

  return Array.from(tagHoursMap.entries())
    .sort((a, b) => b[1].hours - a[1].hours)
    .map(([tag, info], idx) => ({
      id: `tag-${tag}`,
      label: tag,
      hours: info.hours,
      percentage: (info.hours / metrics.totalHours) * 100,
      color: SLICE_PALETTE[idx % SLICE_PALETTE.length],
      subLabel: `${info.taskCount} 项任务`,
    }));
}

export function resolveActiveDetailDate(params: {
  period: StatsPeriod;
  pivotDate: string;
  selectedDrillDate: string | null;
  periodWindow: PeriodWindow;
  todayStr: string;
  dailySeries: DailySeriesResult;
}): string {
  const { period, pivotDate, selectedDrillDate, periodWindow, todayStr, dailySeries } = params;
  if (period === 'day') return pivotDate;
  if (
    selectedDrillDate &&
    selectedDrillDate >= periodWindow.startDate &&
    selectedDrillDate <= periodWindow.endDate
  ) {
    return selectedDrillDate;
  }
  if (todayStr >= periodWindow.startDate && todayStr <= periodWindow.endDate) {
    return todayStr;
  }
  const withLogs = [...dailySeries.series].reverse().find((d) => d.logCount > 0);
  return withLogs ? withLogs.date : periodWindow.endDate;
}

export function computeActiveDateDetail(
  periodLogs: DailyLog[],
  activeDetailDate: string,
  taskMap: Map<string, TaskItem>
): ActiveDateDetail {
  const dayLogs: ActiveDateDetailItem[] = periodLogs
    .filter((l) => l.date === activeDetailDate)
    .map((log) => {
      const task = taskMap.get(log.taskId)!;
      const hours = typeof log.hours === 'number' && !isNaN(log.hours) ? round1(log.hours) : 0;
      const isComp = isCompletedTaskLog(log, task);
      return { log, task, hours, isComp };
    })
    .filter((item) => Boolean(item.task))
    .sort((a, b) => b.hours - a.hours);

  const dayTotalHours = round1(dayLogs.reduce((s, i) => s + i.hours, 0));
  const dayCompletedHours = round1(
    dayLogs.filter((i) => i.isComp).reduce((s, i) => s + i.hours, 0)
  );
  const dayCompletedRatio = dayTotalHours > 0 ? (dayCompletedHours / dayTotalHours) * 100 : 0;

  return {
    date: activeDetailDate,
    items: dayLogs,
    dayTotalHours,
    dayCompletedHours,
    dayCompletedRatio,
  };
}
