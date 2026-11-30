import { describe, expect, it } from 'vitest';
import { DailyLog, TaskItem } from '../../../types';
import {
  computeActiveDateDetail,
  computeDailySeries,
  computeDonutSlices,
  computePeriodMetrics,
  computePeriodWindow,
  computeTaskBreakdown,
  resolveActiveDetailDate,
} from '../statsSelectors';

function makeTask(id: string, overrides: Partial<TaskItem> = {}): TaskItem {
  return {
    id,
    title: `Task ${id}`,
    tags: ['游戏'],
    status: 'in_progress',
    startDate: '2026-11-01',
    completedDate: null,
    totalHours: 0,
    order: 1000,
    createdAt: '2026-11-01T10:00:00Z',
    updatedAt: '2026-11-01T10:00:00Z',
    ...overrides,
  };
}

function makeLog(id: string, taskId: string, date: string, hours: number, overrides: Partial<DailyLog> = {}): DailyLog {
  return {
    id,
    taskId,
    date,
    progressType: 'progress',
    hours,
    note: `note ${id}`,
    createdAt: `${date}T12:00:00Z`,
    ...overrides,
  };
}

describe('statsSelectors', () => {
  it('computes period metrics including completed vs in-progress hours and previous day diff', () => {
    const t1 = makeTask('t1', { status: 'done', completedDate: '2026-11-10', tags: ['书籍'] });
    const t2 = makeTask('t2', { status: 'in_progress', tags: ['游戏'] });
    const tasks = [t1, t2];
    const taskMap = new Map(tasks.map((t) => [t.id, t]));

    const allLogs = [
      makeLog('l0', 't2', '2026-11-09', 1.5),
      makeLog('l1', 't1', '2026-11-10', 2.0, { progressType: 'completed' }),
      makeLog('l2', 't2', '2026-11-10', 1.0),
    ];

    const dayWindow = computePeriodWindow('day', '2026-11-10');
    const periodLogs = allLogs.filter(
      (l) => l.date >= dayWindow.startDate && l.date <= dayWindow.endDate
    );

    const metrics = computePeriodMetrics({
      periodLogs,
      taskMap,
      filteredTasks: tasks,
      periodWindow: dayWindow,
      period: 'day',
      pivotDate: '2026-11-10',
      allLogs,
    });

    expect(metrics.totalHours).toBe(3);
    expect(metrics.completedHours).toBe(2);
    expect(metrics.inProgressHours).toBe(1);
    expect(metrics.completedRatio).toBeCloseTo(66.666, 2);
    expect(metrics.prevDayDiffHours).toBe(1.5);
    expect(metrics.completedTasksCount).toBe(1);
  });

  it('aggregates >7 tasks into top6 + other-tasks slice and supports tag dimension', () => {
    const tasks = Array.from({ length: 8 }, (_, idx) =>
      makeTask(`t${idx + 1}`, { tags: [idx < 4 ? '游戏' : '书籍'] })
    );
    const taskMap = new Map(tasks.map((t) => [t.id, t]));
    const logs = tasks.map((t, idx) => makeLog(`l${idx + 1}`, t.id, '2026-11-10', 8 - idx));

    const breakdown = computeTaskBreakdown(logs, taskMap, 36);
    expect(breakdown).toHaveLength(8);
    expect(breakdown[0].task.id).toBe('t1');

    const slicesByTask = computeDonutSlices('task', breakdown, {
      totalHours: 36,
      completedHours: 0,
      inProgressHours: 36,
      pausedOrBacklogHours: 0,
    });
    expect(slicesByTask).toHaveLength(7);
    expect(slicesByTask[6].id).toBe('other-tasks');
    expect(slicesByTask[6].hours).toBe(3);

    const slicesByTag = computeDonutSlices('tag', breakdown, {
      totalHours: 36,
      completedHours: 0,
      inProgressHours: 36,
      pausedOrBacklogHours: 0,
    });
    expect(slicesByTag.map((s) => ({ label: s.label, hours: s.hours }))).toEqual([
      { label: '游戏', hours: 26 },
      { label: '书籍', hours: 10 },
    ]);
  });

  it('builds daily series, resolves fallback active detail date, and computes daily detail share', () => {
    const t1 = makeTask('t1', { status: 'done', completedDate: '2026-11-11' });
    const t2 = makeTask('t2', { status: 'in_progress' });
    const taskMap = new Map([
      ['t1', t1],
      ['t2', t2],
    ]);

    const periodWindow = computePeriodWindow('week', '2026-11-11');
    const periodLogs = [
      makeLog('l1', 't1', '2026-11-11', 2.0, { progressType: 'completed' }),
      makeLog('l2', 't2', '2026-11-11', 2.0),
    ];

    const series = computeDailySeries(periodWindow.dates, periodLogs, taskMap);
    expect(series.maxHours).toBe(4);

    const resolvedDate = resolveActiveDetailDate({
      period: 'week',
      pivotDate: '2026-11-11',
      selectedDrillDate: null,
      periodWindow,
      todayStr: '2026-12-01',
      dailySeries: series,
    });
    expect(resolvedDate).toBe('2026-11-11');

    const detail = computeActiveDateDetail(periodLogs, resolvedDate, taskMap);
    expect(detail.dayTotalHours).toBe(4);
    expect(detail.dayCompletedRatio).toBe(50);
    expect(detail.items).toHaveLength(2);
  });
});
