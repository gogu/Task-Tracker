import { describe, it, expect } from 'vitest';
import { DailyLog, TaskItem } from '../../types';
import {
  applyAddOrUpdateLog,
  applyAddRestSession,
  applyAddTask,
  applyDeleteLog,
  applyDeleteTask,
  applyDeleteWorkSession,
  applyMoveTaskStatus,
  applyReorderTasksGlobal,
  applyReorderTasksInLane,
  buildTaskLogIndexes,
} from '../taskMutations';

const baseTask = (overrides: Partial<TaskItem> = {}): TaskItem => ({
  id: 't1',
  title: '塞尔达',
  tags: ['游戏', 'Switch'],
  status: 'backlog',
  order: 1000,
  startDate: null,
  completedDate: null,
  createdAt: '2026-11-01T10:00:00.000Z',
  updatedAt: '2026-11-01T10:00:00.000Z',
  ...overrides,
});

describe('taskMutations & indexes', () => {
  it('sets startDate/completedDate invariants on add and moveTaskStatus', () => {
    const now = new Date('2026-11-30T12:00:00.000Z');
    const { nextTasks, newTask } = applyAddTask(
      [],
      { title: '  新委托 ', tags: [' 游戏 ', ''], status: 'in_progress' },
      now,
      '2026-11-30'
    );
    expect(newTask.title).toBe('新委托');
    expect(newTask.tags).toEqual(['游戏']);
    expect(newTask.startDate).toBe('2026-11-30');
    expect(newTask.completedDate).toBeNull();

    const movedDone = applyMoveTaskStatus(
      nextTasks,
      newTask.id,
      'done',
      '2026-11-30T15:00:00.000Z',
      '2026-11-30'
    );
    expect(movedDone[0].status).toBe('done');
    expect(movedDone[0].completedDate).toBe('2026-11-30');

    const movedBack = applyMoveTaskStatus(
      movedDone,
      newTask.id,
      'in_progress',
      '2026-11-30T16:00:00.000Z',
      '2026-11-30'
    );
    expect(movedBack[0].status).toBe('in_progress');
    expect(movedBack[0].completedDate).toBeNull();
    expect(movedBack[0].startDate).toBe('2026-11-30');
  });

  it('reorders within lane and globally using 1000-step weights without mutating inputs', () => {
    const t1 = baseTask({ id: 't1', status: 'in_progress', order: 1000 });
    const t2 = baseTask({ id: 't2', status: 'in_progress', order: 2000 });
    const t3 = baseTask({ id: 't3', status: 'done', order: 3000 });

    const laneReordered = applyReorderTasksInLane(
      [t1, t2, t3],
      't2',
      't1',
      'before',
      '2026-11-30T12:00:00.000Z'
    );
    expect(laneReordered.find((t) => t.id === 't2')?.order).toBe(1000);
    expect(laneReordered.find((t) => t.id === 't1')?.order).toBe(2000);
    expect(laneReordered.find((t) => t.id === 't3')?.order).toBe(3000);
    expect(t2.order).toBe(2000);

    const globalReordered = applyReorderTasksGlobal(
      [t1, t2, t3],
      't3',
      't1',
      'before',
      '2026-11-30T12:00:00.000Z'
    );
    expect(globalReordered.find((t) => t.id === 't3')?.order).toBe(1000);
    expect(globalReordered.find((t) => t.id === 't1')?.order).toBe(2000);
    expect(globalReordered.find((t) => t.id === 't2')?.order).toBe(3000);
  });

  it('handles append vs replace logs, explicit 0h, rest sessions, and session/log deletion', () => {
    const initialTasks = [baseTask({ id: 't1', status: 'backlog' })];
    const now1 = new Date('2026-11-30T10:00:00.000Z');
    const step1 = applyAddOrUpdateLog(
      initialTasks,
      [],
      {
        taskId: 't1',
        date: '2026-11-30',
        progressType: 'progress',
        hours: 1.2,
        note: '第一段',
        mode: 'replace',
      },
      now1
    );
    expect(step1.nextTasks[0].status).toBe('in_progress');
    expect(step1.nextTasks[0].startDate).toBe('2026-11-30');
    expect(step1.nextTasks[0].totalHours).toBe(1.2);

    const now2 = new Date('2026-11-30T14:00:00.000Z');
    const step2 = applyAddOrUpdateLog(
      step1.nextTasks,
      step1.nextLogs,
      {
        taskId: 't1',
        date: '2026-11-30',
        progressType: 'completed',
        hours: 0.8,
        note: '通关',
        mode: 'append',
        markTaskAsCompleted: true,
      },
      now2
    );
    expect(step2.savedLog.workSessions).toHaveLength(2);
    expect(step2.savedLog.hours).toBe(2);
    expect(step2.savedLog.progressType).toBe('completed');
    expect(step2.nextTasks[0].status).toBe('done');
    expect(step2.nextTasks[0].completedDate).toBe('2026-11-30');
    expect(step2.nextTasks[0].totalHours).toBe(2);

    const restStep = applyAddRestSession(
      step2.nextTasks,
      step2.nextLogs,
      't1',
      '2026-11-30',
      { startTime: '14:00', endTime: '14:15', durationMinutes: 15 },
      now2
    );
    expect(restStep.nextTasks[0].totalRestMinutes).toBe(15);

    const firstSessionId = step2.savedLog.workSessions![0].id;
    const afterDelWs = applyDeleteWorkSession(
      restStep.nextTasks,
      restStep.nextLogs,
      't1',
      '2026-11-30',
      firstSessionId,
      '2026-11-30T15:00:00.000Z'
    )!;
    expect(afterDelWs.nextLogs[0].workSessions).toHaveLength(1);
    expect(afterDelWs.nextTasks[0].totalHours).toBe(0.8);

    const afterDelLog = applyDeleteLog(
      afterDelWs.nextTasks,
      afterDelWs.nextLogs,
      afterDelWs.nextLogs[0].id,
      '2026-11-30T16:00:00.000Z'
    );
    expect(afterDelLog.nextLogs).toHaveLength(0);
    expect(afterDelLog.nextTasks[0].totalHours).toBe(0);

    const zeroHour = applyAddOrUpdateLog(
      initialTasks,
      [],
      {
        taskId: 't1',
        date: '2026-11-30',
        progressType: 'rest',
        hours: 0,
        mode: 'replace',
      },
      now1
    );
    expect(zeroHour.savedLog.hours).toBe(0);

    const deletedTask = applyDeleteTask(step2.nextTasks, step2.nextLogs, 't1');
    expect(deletedTask.nextTasks).toHaveLength(0);
    expect(deletedTask.nextLogs).toHaveLength(0);
  });

  it('builds O(1) task/log indexes sorted descending by date', () => {
    const tasks = [
      baseTask({ id: 't1', totalHours: 3 }),
      baseTask({ id: 't2', totalHours: 5.5 }),
    ];
    const logs: DailyLog[] = [
      {
        id: 'l1',
        taskId: 't1',
        date: '2026-11-10',
        progressType: 'progress',
        hours: 1,
        createdAt: '2026-11-10T10:00:00.000Z',
      },
      {
        id: 'l2',
        taskId: 't1',
        date: '2026-11-25',
        progressType: 'progress',
        hours: 2.35,
        createdAt: '2026-11-25T10:00:00.000Z',
      },
    ];

    const idx = buildTaskLogIndexes(tasks, logs);
    expect(idx.taskById.get('t1')?.id).toBe('t1');
    expect(idx.logByTaskDate.get('t1|2026-11-10')?.id).toBe('l1');
    expect(idx.logsByTaskId.get('t1')?.map((l) => l.date)).toEqual(['2026-11-25', '2026-11-10']);
    expect(idx.totalHoursByTaskId.get('t1')).toBe(3.4);
    expect(idx.totalHoursByTaskId.get('t2')).toBe(5.5);
  });
});
