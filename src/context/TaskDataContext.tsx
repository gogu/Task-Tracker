import React, {
  createContext,
  MutableRefObject,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  DailyLog,
  ProgressType,
  TaskItem,
  TaskStatus,
  TASK_STATUS_CONFIG,
} from '../types';
import { createInitialSampleData } from '../data/initialData';
import { getTodayString } from '../utils/date';
import { buildSyncPayload, formatCompactJsonPayload } from '../services/sync/payload';
import type { DriveSyncPayload } from '../services/sync/types';
import {
  GANTT_GROUP_ORDER_KEY,
  STORAGE_KEY,
} from '../constants/storageKeys';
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
  applyUpdateTask,
  buildTaskLogIndexes,
  TaskLogIndexes,
} from '../domain/taskMutations';
import { HistorySnapshot, useTaskHistory } from '../hooks/useTaskHistory';
import { useFeedback } from './FeedbackContext';

const EMPTY_LOGS: DailyLog[] = [];

function loadInitialTasksAndLogs(): { tasks: TaskItem[]; logs: DailyLog[] } {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed?.tasks) && Array.isArray(parsed?.logs)) {
        return { tasks: parsed.tasks, logs: parsed.logs };
      }
    }
  } catch (e) {
    console.error('Failed to load storage data:', e);
  }
  return createInitialSampleData();
}

function loadInitialGroupOrder(): string[] {
  try {
    const saved = localStorage.getItem(GANTT_GROUP_ORDER_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
}

export interface AddOrUpdateLogParams {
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

export interface TaskDataContextType {
  tasks: TaskItem[];
  logs: DailyLog[];
  ganttGroupOrder: string[];
  allTags: string[];
  indexes: TaskLogIndexes;

  setGanttGroupOrder: (order: string[]) => void;
  setGanttGroupOrderSilent: (order: string[]) => void;
  applyPayload: (payload: DriveSyncPayload) => void;
  latestStateRef: MutableRefObject<{
    tasks: TaskItem[];
    logs: DailyLog[];
    ganttGroupOrder: string[];
  }>;
  shortcutBlockedRef: MutableRefObject<boolean>;
  resetUiFiltersRef: MutableRefObject<(() => void) | null>;

  // Task Actions
  addTask: (data: { title: string; tags: string[]; status: TaskStatus }) => TaskItem;
  updateTask: (id: string, updates: Partial<TaskItem>) => void;
  deleteTask: (id: string) => void;
  moveTaskStatus: (id: string, newStatus: TaskStatus) => void;
  reorderTasks: (draggedId: string, targetId: string, position: 'before' | 'after') => void;
  reorderTasksGlobal: (draggedId: string, targetId: string, position: 'before' | 'after') => void;

  // Log Actions
  addOrUpdateLog: (data: AddOrUpdateLogParams) => DailyLog;
  addRestSession: (
    taskId: string,
    date: string,
    session: { startTime: string; endTime: string; durationMinutes: number; sessionId?: string }
  ) => void;
  deleteWorkSession: (taskId: string, date: string, sessionId: string) => void;
  deleteLog: (id: string) => void;
  getLogsForTask: (taskId: string) => DailyLog[];
  getLog: (taskId: string, date: string) => DailyLog | undefined;
  getLatestLogForTask: (taskId: string) => DailyLog | undefined;
  getTaskTotalHours: (taskId: string, upToDate?: string) => number;

  // Persistence helpers
  resetData: () => void;
  exportData: () => void;
  importData: (jsonStr: string) => boolean;

  // Undo / Redo History
  canUndo: boolean;
  canRedo: boolean;
  lastUndoDescription: string | null;
  lastRedoDescription: string | null;
  pushHistory: (description: string) => void;
  undo: () => void;
  redo: () => void;
}

const TaskDataContext = createContext<TaskDataContextType | undefined>(undefined);

export const TaskDataProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { requestConfirm, showToast } = useFeedback();

  const initialDataRef = useRef<{ tasks: TaskItem[]; logs: DailyLog[] } | null>(null);
  if (initialDataRef.current === null) {
    initialDataRef.current = loadInitialTasksAndLogs();
  }

  const [tasks, setTasks] = useState<TaskItem[]>(initialDataRef.current.tasks);
  const [logs, setLogs] = useState<DailyLog[]>(initialDataRef.current.logs);
  const [ganttGroupOrder, setGanttGroupOrderState] = useState<string[]>(loadInitialGroupOrder);

  const latestStateRef = useRef({ tasks, logs, ganttGroupOrder });
  latestStateRef.current = { tasks, logs, ganttGroupOrder };

  const shortcutBlockedRef = useRef(false);
  const resetUiFiltersRef = useRef<(() => void) | null>(null);

  const setGanttGroupOrderSilent = useCallback((order: string[]) => {
    setGanttGroupOrderState(order);
    try {
      localStorage.setItem(GANTT_GROUP_ORDER_KEY, JSON.stringify(order));
    } catch {
      // ignore
    }
  }, []);

  const applyHistoryEntry = useCallback(
    (entry: HistorySnapshot) => {
      setTasks(entry.tasks);
      setLogs(entry.logs);
      setGanttGroupOrderSilent(entry.ganttGroupOrder);
    },
    [setGanttGroupOrderSilent]
  );

  const {
    canUndo,
    canRedo,
    lastUndoDescription,
    lastRedoDescription,
    pushHistory,
    undo,
    redo,
  } = useTaskHistory({
    latestStateRef,
    applyHistoryEntry,
    showToast,
    isShortcutBlockedRef: shortcutBlockedRef,
  });

  const setGanttGroupOrder = useCallback(
    (order: string[]) => {
      pushHistory('调整甘特分组顺序');
      setGanttGroupOrderSilent(order);
    },
    [pushHistory, setGanttGroupOrderSilent]
  );

  const applyPayload = useCallback(
    (payload: DriveSyncPayload) => {
      setTasks(payload.tasks);
      setLogs(payload.logs);
      if (Array.isArray(payload.ganttGroupOrder)) {
        setGanttGroupOrderSilent(payload.ganttGroupOrder);
      }
    },
    [setGanttGroupOrderSilent]
  );

  // Persist tasks & logs to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ tasks, logs }));
    } catch (e) {
      console.error('Failed to save to localStorage:', e);
    }
  }, [tasks, logs]);

  // Single-pass O(N + L) indexes
  const indexes = useMemo(() => buildTaskLogIndexes(tasks, logs), [tasks, logs]);

  const allTags = useMemo(() => {
    const tagSet = new Set<string>();
    for (let i = 0; i < tasks.length; i++) {
      const tags = tasks[i].tags;
      if (!tags) continue;
      for (let j = 0; j < tags.length; j++) {
        const trimmed = tags[j].trim();
        if (trimmed) tagSet.add(trimmed);
      }
    }
    return Array.from(tagSet).sort();
  }, [tasks]);

  // Task Actions (stable callbacks reading latestStateRef)
  const addTask = useCallback(
    (data: { title: string; tags: string[]; status: TaskStatus }): TaskItem => {
      const trimmedTitle = data.title.trim();
      pushHistory(`新建任务「${trimmedTitle}」`);
      const now = new Date();
      const today = getTodayString();
      const { newTask } = applyAddTask([], data, now, today);
      setTasks((prev) => [newTask, ...prev]);
      showToast(`已创建任务「${trimmedTitle}」`, 'success', true);
      return newTask;
    },
    [pushHistory, showToast]
  );

  const updateTask = useCallback(
    (id: string, updates: Partial<TaskItem>) => {
      const existing = latestStateRef.current.tasks.find((t) => t.id === id);
      if (existing) {
        pushHistory(`编辑任务「${existing.title}」`);
      }
      const nowIso = new Date().toISOString();
      setTasks((prev) => applyUpdateTask(prev, id, updates, nowIso));
      if (existing) {
        showToast(`已更新任务「${updates.title || existing.title}」`, 'success', true);
      }
    },
    [pushHistory, showToast]
  );

  const deleteTask = useCallback(
    (id: string) => {
      const existing = latestStateRef.current.tasks.find((t) => t.id === id);
      if (existing) {
        pushHistory(`删除任务「${existing.title}」`);
      }
      setTasks((prev) => prev.filter((t) => t.id !== id));
      setLogs((prev) => prev.filter((l) => l.taskId !== id));
    },
    [pushHistory]
  );

  const moveTaskStatus = useCallback(
    (id: string, newStatus: TaskStatus) => {
      const existing = latestStateRef.current.tasks.find((t) => t.id === id);
      if (!existing || existing.status === newStatus) return;
      pushHistory(`将「${existing.title}」移至${TASK_STATUS_CONFIG[newStatus].label}`);
      const today = getTodayString();
      const nowIso = new Date().toISOString();
      setTasks((prev) => applyMoveTaskStatus(prev, id, newStatus, nowIso, today));
      showToast(`已将「${existing.title}」移至${TASK_STATUS_CONFIG[newStatus].label}`, 'info', true);
    },
    [pushHistory, showToast]
  );

  const reorderTasks = useCallback(
    (draggedId: string, targetId: string, position: 'before' | 'after') => {
      const currentTasks = latestStateRef.current.tasks;
      const draggedTask = currentTasks.find((t) => t.id === draggedId);
      const targetTask = currentTasks.find((t) => t.id === targetId);
      if (
        !draggedTask ||
        !targetTask ||
        draggedId === targetId ||
        draggedTask.status !== targetTask.status
      ) {
        return;
      }
      pushHistory(`调整任务「${draggedTask.title}」排序`);
      const nowIso = new Date().toISOString();
      setTasks((prev) => applyReorderTasksInLane(prev, draggedId, targetId, position, nowIso));
    },
    [pushHistory]
  );

  const reorderTasksGlobal = useCallback(
    (draggedId: string, targetId: string, position: 'before' | 'after') => {
      const currentTasks = latestStateRef.current.tasks;
      const draggedTask = currentTasks.find((t) => t.id === draggedId);
      const targetTask = currentTasks.find((t) => t.id === targetId);
      if (!draggedTask || !targetTask || draggedId === targetId) return;
      pushHistory(`调整任务「${draggedTask.title}」排序`);
      const nowIso = new Date().toISOString();
      setTasks((prev) => applyReorderTasksGlobal(prev, draggedId, targetId, position, nowIso));
    },
    [pushHistory]
  );

  // Log Actions
  const addOrUpdateLog = useCallback(
    (input: AddOrUpdateLogParams): DailyLog => {
      const currentTasks = latestStateRef.current.tasks;
      const currentLogs = latestStateRef.current.logs;
      const targetTask = currentTasks.find((t) => t.id === input.taskId);
      const existingLog = currentLogs.find(
        (l) => l.taskId === input.taskId && l.date === input.date
      );

      const actionLabel = existingLog
        ? (input.mode ?? 'replace') === 'append'
          ? '追加记录'
          : '更新打卡'
        : '添加打卡';
      pushHistory(`${actionLabel}「${targetTask?.title || ''}」(${input.date})`);

      const { nextTasks, nextLogs, savedLog } = applyAddOrUpdateLog(
        currentTasks,
        currentLogs,
        input,
        new Date()
      );
      setLogs(nextLogs);
      setTasks(nextTasks);
      return savedLog;
    },
    [pushHistory]
  );

  const addRestSession = useCallback(
    (
      taskId: string,
      date: string,
      session: { startTime: string; endTime: string; durationMinutes: number; sessionId?: string }
    ) => {
      const currentTasks = latestStateRef.current.tasks;
      const currentLogs = latestStateRef.current.logs;
      const targetTask = currentTasks.find((t) => t.id === taskId);
      const mins = Math.max(1, Math.round(session.durationMinutes));
      pushHistory(`记录「${targetTask?.title || ''}」事后休息 ${mins} 分钟`);

      const { nextTasks, nextLogs } = applyAddRestSession(
        currentTasks,
        currentLogs,
        taskId,
        date,
        session,
        new Date()
      );
      setLogs(nextLogs);
      setTasks(nextTasks);
    },
    [pushHistory]
  );

  const deleteWorkSession = useCallback(
    (taskId: string, date: string, sessionId: string) => {
      const currentTasks = latestStateRef.current.tasks;
      const currentLogs = latestStateRef.current.logs;
      const targetTask = currentTasks.find((t) => t.id === taskId);
      const res = applyDeleteWorkSession(
        currentTasks,
        currentLogs,
        taskId,
        date,
        sessionId,
        new Date().toISOString()
      );
      if (!res) return;

      pushHistory(`删除「${targetTask?.title || ''}」${date} 的一条记录`);
      setLogs(res.nextLogs);
      setTasks(res.nextTasks);
    },
    [pushHistory]
  );

  const deleteLog = useCallback(
    (id: string) => {
      const currentLogs = latestStateRef.current.logs;
      const currentTasks = latestStateRef.current.tasks;
      const target = currentLogs.find((l) => l.id === id);
      if (target) {
        const targetTask = currentTasks.find((t) => t.id === target.taskId);
        pushHistory(`删除「${targetTask?.title || ''}」${target.date} 的打卡记录`);
      }
      const { nextTasks, nextLogs } = applyDeleteLog(
        currentTasks,
        currentLogs,
        id,
        new Date().toISOString()
      );
      setLogs(nextLogs);
      if (target) {
        setTasks(nextTasks);
      }
    },
    [pushHistory]
  );

  // O(1) Lookups backed by indexes
  const getLogsForTask = useCallback(
    (taskId: string): DailyLog[] => indexes.logsByTaskId.get(taskId) ?? EMPTY_LOGS,
    [indexes]
  );

  const getLog = useCallback(
    (taskId: string, date: string): DailyLog | undefined =>
      indexes.logByTaskDate.get(`${taskId}|${date}`),
    [indexes]
  );

  const getLatestLogForTask = useCallback(
    (taskId: string): DailyLog | undefined => indexes.logsByTaskId.get(taskId)?.[0],
    [indexes]
  );

  const getTaskTotalHours = useCallback(
    (taskId: string, upToDate?: string): number => {
      if (!upToDate) {
        return indexes.totalHoursByTaskId.get(taskId) ?? 0;
      }
      const taskLogs = indexes.logsByTaskId.get(taskId);
      if (!taskLogs || taskLogs.length === 0) return 0;
      let sum = 0;
      for (let i = 0; i < taskLogs.length; i++) {
        const l = taskLogs[i];
        if (l.date <= upToDate && typeof l.hours === 'number' && !isNaN(l.hours)) {
          sum += l.hours;
        }
      }
      return Math.round(sum * 10) / 10;
    },
    [indexes]
  );

  const resetData = useCallback(async () => {
    const confirmed = await requestConfirm({
      title: '恢复初始示例数据',
      message: '确定要恢复为初始示例数据吗？当前所有自建与修改数据将被重置。',
      confirmText: '确认恢复',
      cancelText: '取消',
      variant: 'danger',
    });
    if (confirmed) {
      pushHistory('恢复初始示例数据');
      const initial = createInitialSampleData();
      setTasks(initial.tasks);
      setLogs(initial.logs);
      resetUiFiltersRef.current?.();
      showToast('已恢复初始示例数据', 'info', true);
    }
  }, [requestConfirm, pushHistory, showToast]);

  const exportData = useCallback(() => {
    const payload = buildSyncPayload(latestStateRef.current);
    const dataStr =
      'data:text/json;charset=utf-8,' + encodeURIComponent(formatCompactJsonPayload(payload));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `media-tracker-backup-${getTodayString()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  }, []);

  const importData = useCallback(
    (jsonStr: string): boolean => {
      try {
        const parsed = JSON.parse(jsonStr);
        if (Array.isArray(parsed.tasks) && Array.isArray(parsed.logs)) {
          pushHistory('导入 JSON 备份数据');
          setTasks(parsed.tasks);
          setLogs(parsed.logs);
          if (Array.isArray(parsed.ganttGroupOrder)) {
            setGanttGroupOrderSilent(parsed.ganttGroupOrder);
          }
          return true;
        }
      } catch (e) {
        console.error('Import failed:', e);
      }
      return false;
    },
    [pushHistory, setGanttGroupOrderSilent]
  );

  // Keep applyDeleteTask reachable so domain module usage stays symmetrical if needed
  void applyDeleteTask;

  const value = useMemo<TaskDataContextType>(
    () => ({
      tasks,
      logs,
      ganttGroupOrder,
      allTags,
      indexes,
      setGanttGroupOrder,
      setGanttGroupOrderSilent,
      applyPayload,
      latestStateRef,
      shortcutBlockedRef,
      resetUiFiltersRef,
      addTask,
      updateTask,
      deleteTask,
      moveTaskStatus,
      reorderTasks,
      reorderTasksGlobal,
      addOrUpdateLog,
      addRestSession,
      deleteWorkSession,
      deleteLog,
      getLogsForTask,
      getLog,
      getLatestLogForTask,
      getTaskTotalHours,
      resetData,
      exportData,
      importData,
      canUndo,
      canRedo,
      lastUndoDescription,
      lastRedoDescription,
      pushHistory,
      undo,
      redo,
    }),
    [
      tasks,
      logs,
      ganttGroupOrder,
      allTags,
      indexes,
      setGanttGroupOrder,
      setGanttGroupOrderSilent,
      applyPayload,
      addTask,
      updateTask,
      deleteTask,
      moveTaskStatus,
      reorderTasks,
      reorderTasksGlobal,
      addOrUpdateLog,
      addRestSession,
      deleteWorkSession,
      deleteLog,
      getLogsForTask,
      getLog,
      getLatestLogForTask,
      getTaskTotalHours,
      resetData,
      exportData,
      importData,
      canUndo,
      canRedo,
      lastUndoDescription,
      lastRedoDescription,
      pushHistory,
      undo,
      redo,
    ]
  );

  return <TaskDataContext.Provider value={value}>{children}</TaskDataContext.Provider>;
};

export const useTaskData = (): TaskDataContextType => {
  const ctx = useContext(TaskDataContext);
  if (!ctx) {
    throw new Error('useTaskData must be used within a TaskDataProvider');
  }
  return ctx;
};
