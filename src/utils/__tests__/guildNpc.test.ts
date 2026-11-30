import { describe, it, expect } from 'vitest';
import { DailyLog, TaskItem } from '../../types';
import { calculateGuildRank, getStaleInProgressTasks } from '../guildNpc';

const task = (overrides: Partial<TaskItem> = {}): TaskItem => ({
  id: 't1',
  title: '任务',
  tags: ['游戏'],
  status: 'in_progress',
  startDate: '2026-11-01',
  completedDate: null,
  createdAt: '2026-11-01T10:00:00.000Z',
  updatedAt: '2026-11-01T10:00:00.000Z',
  ...overrides,
});

const log = (overrides: Partial<DailyLog> = {}): DailyLog => ({
  id: 'l1',
  taskId: 't1',
  date: '2026-11-30',
  progressType: 'progress',
  hours: 2,
  createdAt: '2026-11-30T10:00:00.000Z',
  ...overrides,
});

describe('guildNpc rank and stale rules', () => {
  it('computes guild exp = round(totalProgressDays*15 + totalHours*10 + completedCount*100) and 200 exp/level', () => {
    const tasks = [
      task({ id: 't1', status: 'done' }),
      task({ id: 't2', status: 'in_progress' }),
    ];
    const logs = [
      log({ id: 'l1', taskId: 't1', date: '2026-11-29', progressType: 'completed', hours: 5 }),
      log({ id: 'l2', taskId: 't2', date: '2026-11-30', progressType: 'progress', hours: 5.5 }),
      log({ id: 'l3', taskId: 't2', date: '2026-11-25', progressType: 'rest', hours: 0 }),
    ];

    const info = calculateGuildRank(tasks, logs, '2026-11-30');
    // totalProgressDays = 2, totalHours = 10.5, completedCount = 1 => 30 + 105 + 100 = 235
    expect(info.exp).toBe(235);
    expect(info.level).toBe(2);
    expect(info.nextLevelExp).toBe(400);
    expect(info.streakDays).toBe(2);
    expect(info.todayCheckedCount).toBe(1);
  });

  it('flags in_progress tasks inactive >= 3 days and not logged today, sorted by staleness', () => {
    const tasks = [
      task({ id: 'stale-5', title: '停滞5天', status: 'in_progress', startDate: '2026-11-20' }),
      task({ id: 'stale-3', title: '停滞3天', status: 'in_progress', startDate: '2026-11-20' }),
      task({ id: 'active-2', title: '2天前有打卡', status: 'in_progress', startDate: '2026-11-20' }),
      task({ id: 'paused-10', title: '已搁置', status: 'paused', startDate: '2026-11-10' }),
      task({ id: 'logged-today', title: '今日刚打卡', status: 'in_progress', startDate: '2026-11-10' }),
    ];

    const logs = [
      log({ id: 'l1', taskId: 'stale-5', date: '2026-11-25' }),
      log({ id: 'l2', taskId: 'stale-3', date: '2026-11-27' }),
      log({ id: 'l3', taskId: 'active-2', date: '2026-11-28' }),
      log({ id: 'l4', taskId: 'logged-today', date: '2026-11-30' }),
    ];

    const stale = getStaleInProgressTasks(tasks, logs, '2026-11-30');
    expect(stale.map((s) => s.task.id)).toEqual(['stale-5', 'stale-3']);
    expect(stale[0].daysSinceLastActive).toBe(5);
    expect(stale[1].daysSinceLastActive).toBe(3);
  });
});
