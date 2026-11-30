import { DailyLog, ProgressType, RestSession, TaskItem, TaskStatus } from '../types';
import {
  aggregateLogFromSessions,
  createWorkSessionEntry,
  normalizeWorkSessions,
  recalcTaskMetricsFromLogs,
} from './sessionModel';
import { computeWorkSessionFromNow, addMinutesToTimeHHMM } from '../utils/timeDistribution';

export interface TaskLogIndexes {
  taskById: Map<string, TaskItem>;
  logsByTaskId: Map<string, DailyLog[]>;
  logByTaskDate: Map<string, DailyLog>;
  totalHoursByTaskId: Map<string, number>;
}

export function buildTaskLogIndexes(tasks: TaskItem[], logs: DailyLog[]): TaskLogIndexes {
  const taskById = new Map<string, TaskItem>();
  for (let i = 0; i < tasks.length; i++) {
    taskById.set(tasks[i].id, tasks[i]);
  }

  const logsByTaskId = new Map<string, DailyLog[]>();
  const logByTaskDate = new Map<string, DailyLog>();
  const rawHoursByTaskId = new Map<string, number>();

  for (let i = 0; i < logs.length; i++) {
    const log = logs[i];
    logByTaskDate.set(`${log.taskId}|${log.date}`, log);

    let list = logsByTaskId.get(log.taskId);
    if (!list) {
      list = [];
      logsByTaskId.set(log.taskId, list);
    }
    list.push(log);

    const h = typeof log.hours === 'number' && !isNaN(log.hours) ? log.hours : 0;
    rawHoursByTaskId.set(log.taskId, (rawHoursByTaskId.get(log.taskId) ?? 0) + h);
  }

  logsByTaskId.forEach((list) => {
    if (list.length > 1) {
      list.sort((a, b) => b.date.localeCompare(a.date));
    }
  });

  const totalHoursByTaskId = new Map<string, number>();
  for (let i = 0; i < tasks.length; i++) {
    const t = tasks[i];
    const sumHours = rawHoursByTaskId.get(t.id) ?? 0;
    if (sumHours > 0) {
      totalHoursByTaskId.set(t.id, Math.round(sumHours * 10) / 10);
    } else if (typeof t.totalHours === 'number' && !isNaN(t.totalHours) && t.totalHours > 0) {
      totalHoursByTaskId.set(t.id, Math.round(t.totalHours * 10) / 10);
    } else {
      totalHoursByTaskId.set(t.id, 0);
    }
  }

  return { taskById, logsByTaskId, logByTaskDate, totalHoursByTaskId };
}

export function applyAddTask(
  tasks: TaskItem[],
  data: { title: string; tags: string[]; status: TaskStatus },
  now: Date,
  today: string
): { nextTasks: TaskItem[]; newTask: TaskItem } {
  const trimmedTitle = data.title.trim();
  const nowIso = now.toISOString();
  const ts = now.getTime();
  const newTask: TaskItem = {
    id: 'task-' + ts + '-' + Math.random().toString(36).substring(2, 6),
    title: trimmedTitle,
    tags: data.tags.map((t) => t.trim()).filter(Boolean),
    status: data.status,
    order: ts,
    startDate: data.status === 'in_progress' ? today : null,
    completedDate: data.status === 'done' ? today : null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  return { nextTasks: [newTask, ...tasks], newTask };
}

export function applyUpdateTask(
  tasks: TaskItem[],
  id: string,
  updates: Partial<TaskItem>,
  nowIso: string
): TaskItem[] {
  return tasks.map((task) => {
    if (task.id !== id) return task;
    return {
      ...task,
      ...updates,
      updatedAt: nowIso,
    };
  });
}

export function applyDeleteTask(
  tasks: TaskItem[],
  logs: DailyLog[],
  id: string
): { nextTasks: TaskItem[]; nextLogs: DailyLog[] } {
  return {
    nextTasks: tasks.filter((t) => t.id !== id),
    nextLogs: logs.filter((l) => l.taskId !== id),
  };
}

export function applyMoveTaskStatus(
  tasks: TaskItem[],
  id: string,
  newStatus: TaskStatus,
  nowIso: string,
  today: string
): TaskItem[] {
  return tasks.map((task) => {
    if (task.id !== id) return task;
    if (task.status === newStatus) return task;

    let startDate = task.startDate;
    let completedDate = task.completedDate;

    if (newStatus === 'in_progress' && !startDate) {
      startDate = today;
    }

    if (newStatus === 'done') {
      completedDate = today;
    } else if (task.status === 'done') {
      completedDate = null;
    }

    return {
      ...task,
      status: newStatus,
      startDate,
      completedDate,
      updatedAt: nowIso,
    };
  });
}

export function applyReorderTasksInLane(
  tasks: TaskItem[],
  draggedId: string,
  targetId: string,
  position: 'before' | 'after',
  nowIso: string
): TaskItem[] {
  const dragged = tasks.find((t) => t.id === draggedId);
  const target = tasks.find((t) => t.id === targetId);
  if (!dragged || !target || draggedId === targetId) return tasks;
  if (dragged.status !== target.status) return tasks;

  const laneTasks = tasks
    .filter((t) => t.status === dragged.status)
    .sort((a, b) => {
      const aOrder = a.order ?? -new Date(a.createdAt).getTime();
      const bOrder = b.order ?? -new Date(b.createdAt).getTime();
      return aOrder - bOrder;
    });

  const withoutDragged = laneTasks.filter((t) => t.id !== draggedId);
  const targetIdx = withoutDragged.findIndex((t) => t.id === targetId);
  const insertIdx = position === 'before' ? targetIdx : targetIdx + 1;
  withoutDragged.splice(insertIdx, 0, dragged);

  const orderMap = new Map<string, number>();
  withoutDragged.forEach((t, i) => {
    orderMap.set(t.id, (i + 1) * 1000);
  });

  return tasks.map((t) =>
    orderMap.has(t.id) ? { ...t, order: orderMap.get(t.id)!, updatedAt: nowIso } : t
  );
}

export function applyReorderTasksGlobal(
  tasks: TaskItem[],
  draggedId: string,
  targetId: string,
  position: 'before' | 'after',
  nowIso: string
): TaskItem[] {
  const dragged = tasks.find((t) => t.id === draggedId);
  const target = tasks.find((t) => t.id === targetId);
  if (!dragged || !target || draggedId === targetId) return tasks;

  const sorted = [...tasks].sort((a, b) => {
    const aOrder = a.order ?? -new Date(a.createdAt).getTime();
    const bOrder = b.order ?? -new Date(b.createdAt).getTime();
    return aOrder - bOrder;
  });

  const withoutDragged = sorted.filter((t) => t.id !== draggedId);
  const targetIdx = withoutDragged.findIndex((t) => t.id === targetId);
  const insertIdx = position === 'before' ? targetIdx : targetIdx + 1;
  withoutDragged.splice(insertIdx, 0, dragged);

  const orderMap = new Map<string, number>();
  withoutDragged.forEach((t, i) => {
    orderMap.set(t.id, (i + 1) * 1000);
  });

  return tasks.map((t) =>
    orderMap.has(t.id) ? { ...t, order: orderMap.get(t.id)!, updatedAt: nowIso } : t
  );
}

export interface AddOrUpdateLogInput {
  taskId: string;
  date: string;
  progressType: ProgressType;
  hours?: number;
  note?: string;
  isBackfill?: boolean;
  markTaskAsCompleted?: boolean;
  mode?: 'append' | 'replace';
  restMinutes?: number;
  sessionStartTime?: string;
  sessionEndTime?: string;
}

export function applyAddOrUpdateLog(
  tasks: TaskItem[],
  logs: DailyLog[],
  input: AddOrUpdateLogInput,
  now: Date = new Date()
): { nextTasks: TaskItem[]; nextLogs: DailyLog[]; savedLog: DailyLog } {
  const {
    taskId,
    date,
    progressType,
    note,
    hours,
    isBackfill,
    markTaskAsCompleted,
    mode = 'replace',
    restMinutes,
    sessionStartTime,
    sessionEndTime,
  } = input;

  const nowIso = now.toISOString();
  const parsedHours =
    typeof hours === 'number' && !isNaN(hours) && hours >= 0
      ? Math.round(hours * 100) / 100
      : undefined;
  const parsedRestMinutes =
    typeof restMinutes === 'number' && !isNaN(restMinutes) && restMinutes > 0
      ? Math.round(restMinutes)
      : undefined;

  let savedLog: DailyLog;
  let nextLogs: DailyLog[];
  const existingIndex = logs.findIndex((l) => l.taskId === taskId && l.date === date);
  const existingLog = existingIndex >= 0 ? logs[existingIndex] : undefined;

  if (existingIndex >= 0 && existingLog) {
    if (mode === 'append') {
      const normalizedPrev = normalizeWorkSessions(existingLog, {
        legacyFallbackMode: 'estimated',
      });
      const newSession = createWorkSessionEntry(
        parsedHours,
        note,
        progressType,
        parsedRestMinutes,
        sessionStartTime,
        sessionEndTime,
        isBackfill,
        now
      );
      savedLog = aggregateLogFromSessions(
        {
          id: existingLog.id,
          taskId: existingLog.taskId,
          date: existingLog.date,
          createdAt: existingLog.createdAt,
        },
        [...normalizedPrev, newSession]
      );
    } else {
      const existingSessions = normalizeWorkSessions(existingLog, {
        legacyFallbackMode: 'estimated',
      });
      if (existingSessions.length <= 1) {
        const prevSingle = existingSessions[0];
        const updatedSingle = createWorkSessionEntry(
          parsedHours,
          note,
          progressType,
          parsedRestMinutes,
          sessionStartTime,
          sessionEndTime,
          isBackfill,
          now
        );
        const keptRests = prevSingle?.restSessions || [];
        const mergedRests = [
          ...keptRests.map((r) => ({ ...r, sessionId: updatedSingle.id })),
          ...(updatedSingle.restSessions || []),
        ];
        const totalRest = mergedRests.reduce((s, r) => s + r.durationMinutes, 0);
        const rebuiltSession = {
          ...updatedSingle,
          restSessions: mergedRests.length > 0 ? mergedRests : undefined,
          totalRestMinutes: totalRest > 0 ? totalRest : undefined,
        };
        savedLog = aggregateLogFromSessions(
          {
            id: existingLog.id,
            taskId: existingLog.taskId,
            date: existingLog.date,
            createdAt: existingLog.createdAt,
          },
          [rebuiltSession],
          { preserveZeroHours: parsedHours === 0 }
        );
      } else {
        const nextRestSessions = existingLog.restSessions ? [...existingLog.restSessions] : [];
        if (parsedRestMinutes) {
          const endTime = computeWorkSessionFromNow(0.1, now).endTime;
          nextRestSessions.push({
            id: 'rest-' + now.getTime() + '-' + Math.random().toString(36).substring(2, 6),
            startTime: endTime,
            endTime: addMinutesToTimeHHMM(endTime, parsedRestMinutes),
            durationMinutes: parsedRestMinutes,
            recordedAt: nowIso,
          });
        }
        const totalRestMinutes = nextRestSessions.reduce((s, r) => s + r.durationMinutes, 0);
        savedLog = {
          ...existingLog,
          progressType,
          hours: parsedHours,
          note: note?.trim() || undefined,
          isBackfill: isBackfill !== undefined ? isBackfill || undefined : existingLog.isBackfill,
          workSessions:
            isBackfill !== undefined
              ? existingLog.workSessions?.map((ws) => ({
                  ...ws,
                  isBackfill: isBackfill || undefined,
                }))
              : existingLog.workSessions,
          restSessions: nextRestSessions.length > 0 ? nextRestSessions : undefined,
          totalRestMinutes: totalRestMinutes > 0 ? totalRestMinutes : undefined,
        };
      }
    }
    nextLogs = [...logs];
    nextLogs[existingIndex] = savedLog;
  } else {
    const initialSession = createWorkSessionEntry(
      parsedHours,
      note,
      progressType,
      parsedRestMinutes,
      sessionStartTime,
      sessionEndTime,
      isBackfill,
      now
    );
    savedLog = aggregateLogFromSessions(
      {
        id: 'log-' + now.getTime() + '-' + Math.random().toString(36).substring(2, 6),
        taskId,
        date,
        createdAt: nowIso,
      },
      [initialSession],
      { preserveZeroHours: parsedHours === 0 }
    );
    nextLogs = [...logs, savedLog];
  }

  const updatedLogsForTask = nextLogs.filter((l) => l.taskId === taskId);
  const { totalHours, totalRestMinutes } = recalcTaskMetricsFromLogs(updatedLogsForTask);
  const nextTasks = tasks.map((task) => {
    if (task.id !== taskId) return task;
    const isMarkDone = markTaskAsCompleted || savedLog.progressType === 'completed';
    const newStatus = isMarkDone
      ? 'done'
      : task.status === 'backlog'
        ? 'in_progress'
        : task.status;
    const newStartDate = task.startDate || date;
    const newCompletedDate = isMarkDone ? task.completedDate || date : task.completedDate;
    return {
      ...task,
      status: newStatus,
      startDate: newStartDate,
      completedDate: newCompletedDate,
      totalHours,
      totalRestMinutes,
      updatedAt: nowIso,
    };
  });

  return { nextTasks, nextLogs, savedLog };
}

export function applyAddRestSession(
  tasks: TaskItem[],
  logs: DailyLog[],
  taskId: string,
  date: string,
  session: { startTime: string; endTime: string; durationMinutes: number; sessionId?: string },
  now: Date = new Date()
): { nextTasks: TaskItem[]; nextLogs: DailyLog[]; mins: number } {
  const mins = Math.max(1, Math.round(session.durationMinutes));
  const nowIso = now.toISOString();
  const ts = now.getTime();
  const existingIndex = logs.findIndex((l) => l.taskId === taskId && l.date === date);
  let nextLogs: DailyLog[];

  if (existingIndex >= 0) {
    const prevLog = logs[existingIndex];
    const sessions = normalizeWorkSessions(prevLog, { legacyFallbackMode: 'estimated' });
    const targetIdx = session.sessionId
      ? sessions.findIndex((s) => s.id === session.sessionId)
      : sessions.length - 1;
    const resolvedSessionId = targetIdx >= 0 ? sessions[targetIdx].id : undefined;

    const newRest: RestSession = {
      id: 'rest-' + ts + '-' + Math.random().toString(36).substring(2, 6),
      sessionId: resolvedSessionId,
      startTime: session.startTime,
      endTime: session.endTime,
      durationMinutes: mins,
      recordedAt: nowIso,
    };

    const updatedSessions = sessions.map((s, idx) => {
      if (idx !== targetIdx) return s;
      const nextRs = [...(s.restSessions || []), newRest];
      return {
        ...s,
        restSessions: nextRs,
        totalRestMinutes: nextRs.reduce((sum, r) => sum + r.durationMinutes, 0),
      };
    });

    const updatedLog = aggregateLogFromSessions(
      {
        id: prevLog.id,
        taskId: prevLog.taskId,
        date: prevLog.date,
        createdAt: prevLog.createdAt,
      },
      updatedSessions,
      { preserveZeroHours: prevLog.hours === 0 }
    );
    nextLogs = [...logs];
    nextLogs[existingIndex] = updatedLog;
  } else {
    const initialSession = createWorkSessionEntry(
      0,
      undefined,
      'progress',
      undefined,
      undefined,
      undefined,
      undefined,
      now
    );
    const newRest: RestSession = {
      id: 'rest-' + ts + '-' + Math.random().toString(36).substring(2, 6),
      sessionId: initialSession.id,
      startTime: session.startTime,
      endTime: session.endTime,
      durationMinutes: mins,
      recordedAt: nowIso,
    };
    const withRest = {
      ...initialSession,
      restSessions: [newRest],
      totalRestMinutes: mins,
    };
    const createdLog = aggregateLogFromSessions(
      {
        id: 'log-' + ts + '-' + Math.random().toString(36).substring(2, 6),
        taskId,
        date,
        createdAt: nowIso,
      },
      [withRest]
    );
    nextLogs = [...logs, createdLog];
  }

  const { totalRestMinutes: taskTotalRestMinutes } = recalcTaskMetricsFromLogs(
    nextLogs.filter((l) => l.taskId === taskId)
  );
  const nextTasks = tasks.map((t) =>
    t.id === taskId
      ? {
          ...t,
          totalRestMinutes: taskTotalRestMinutes,
          updatedAt: nowIso,
        }
      : t
  );

  return { nextTasks, nextLogs, mins };
}

export function applyDeleteWorkSession(
  tasks: TaskItem[],
  logs: DailyLog[],
  taskId: string,
  date: string,
  sessionId: string,
  nowIso: string
): { nextTasks: TaskItem[]; nextLogs: DailyLog[] } | null {
  const existingIndex = logs.findIndex((l) => l.taskId === taskId && l.date === date);
  if (existingIndex < 0) return null;

  const prevLog = logs[existingIndex];
  const sessions = normalizeWorkSessions(prevLog, { legacyFallbackMode: 'estimated' });
  const remainingSessions = sessions.filter((s) => s.id !== sessionId);

  let nextLogs: DailyLog[];
  if (remainingSessions.length === 0) {
    nextLogs = logs.filter((l) => l.id !== prevLog.id);
  } else {
    const updatedLog = aggregateLogFromSessions(
      {
        id: prevLog.id,
        taskId: prevLog.taskId,
        date: prevLog.date,
        createdAt: prevLog.createdAt,
      },
      remainingSessions
    );
    nextLogs = [...logs];
    nextLogs[existingIndex] = updatedLog;
  }

  const { totalHours, totalRestMinutes } = recalcTaskMetricsFromLogs(
    nextLogs.filter((l) => l.taskId === taskId)
  );
  const nextTasks = tasks.map((t) =>
    t.id === taskId
      ? {
          ...t,
          totalHours,
          totalRestMinutes,
          updatedAt: nowIso,
        }
      : t
  );

  return { nextTasks, nextLogs };
}

export function applyDeleteLog(
  tasks: TaskItem[],
  logs: DailyLog[],
  logId: string,
  nowIso: string
): { nextTasks: TaskItem[]; nextLogs: DailyLog[]; deletedLog?: DailyLog } {
  const target = logs.find((l) => l.id === logId);
  const nextLogs = logs.filter((l) => l.id !== logId);
  if (!target) {
    return { nextTasks: tasks, nextLogs };
  }

  const remainingLogs = nextLogs.filter((l) => l.taskId === target.taskId);
  const { totalHours, totalRestMinutes } = recalcTaskMetricsFromLogs(remainingLogs);
  const nextTasks = tasks.map((task) =>
    task.id === target.taskId
      ? {
          ...task,
          totalHours,
          totalRestMinutes,
          updatedAt: nowIso,
        }
      : task
  );

  return { nextTasks, nextLogs, deletedLog: target };
}
