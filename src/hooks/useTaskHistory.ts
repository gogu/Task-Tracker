import { MutableRefObject, useCallback, useEffect, useRef, useState } from 'react';
import { DailyLog, TaskItem } from '../types';
import { HISTORY_SESSION_KEY } from '../constants/storageKeys';

const MAX_HISTORY_STEPS = 30;

export interface HistorySnapshot {
  tasks: TaskItem[];
  logs: DailyLog[];
  ganttGroupOrder: string[];
  description: string;
}

interface StoredHistory {
  undoStack: HistorySnapshot[];
  redoStack: HistorySnapshot[];
}

function loadInitialHistory(): StoredHistory {
  try {
    const saved = sessionStorage.getItem(HISTORY_SESSION_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      return {
        undoStack: Array.isArray(parsed?.undoStack)
          ? parsed.undoStack.slice(-MAX_HISTORY_STEPS)
          : [],
        redoStack: Array.isArray(parsed?.redoStack)
          ? parsed.redoStack.slice(-MAX_HISTORY_STEPS)
          : [],
      };
    }
  } catch {
    // ignore
  }
  return { undoStack: [], redoStack: [] };
}

function persistHistorySafe(undoStack: HistorySnapshot[], redoStack: HistorySnapshot[]): void {
  let trimmedUndo = undoStack;
  let trimmedRedo = redoStack;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      sessionStorage.setItem(
        HISTORY_SESSION_KEY,
        JSON.stringify({ undoStack: trimmedUndo, redoStack: trimmedRedo })
      );
      return;
    } catch (e) {
      if (trimmedUndo.length > 1) {
        trimmedUndo = trimmedUndo.slice(Math.ceil(trimmedUndo.length / 2));
      } else if (trimmedRedo.length > 0) {
        trimmedRedo = trimmedRedo.slice(Math.ceil(trimmedRedo.length / 2));
      } else {
        console.warn('Failed to save history to sessionStorage:', e);
        return;
      }
    }
  }
}

interface UseTaskHistoryParams {
  latestStateRef: MutableRefObject<{
    tasks: TaskItem[];
    logs: DailyLog[];
    ganttGroupOrder: string[];
  }>;
  applyHistoryEntry: (entry: HistorySnapshot) => void;
  showToast: (message: string, type?: 'success' | 'error' | 'info', allowUndo?: boolean) => void;
  isShortcutBlockedRef: MutableRefObject<boolean>;
}

export function useTaskHistory({
  latestStateRef,
  applyHistoryEntry,
  showToast,
  isShortcutBlockedRef,
}: UseTaskHistoryParams) {
  const initialRef = useRef<StoredHistory | null>(null);
  if (initialRef.current === null) {
    initialRef.current = loadInitialHistory();
  }

  const [undoStack, setUndoStack] = useState<HistorySnapshot[]>(initialRef.current.undoStack);
  const [redoStack, setRedoStack] = useState<HistorySnapshot[]>(initialRef.current.redoStack);

  const undoStackRef = useRef(undoStack);
  undoStackRef.current = undoStack;
  const redoStackRef = useRef(redoStack);
  redoStackRef.current = redoStack;

  const applyHistoryEntryRef = useRef(applyHistoryEntry);
  applyHistoryEntryRef.current = applyHistoryEntry;
  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;

  const hasMountedRef = useRef(false);
  const dirtyPersistRef = useRef(false);

  // Asynchronous idle persistence to avoid blocking main thread after every mutation
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    dirtyPersistRef.current = true;

    const flush = () => {
      if (!dirtyPersistRef.current) return;
      dirtyPersistRef.current = false;
      persistHistorySafe(undoStackRef.current, redoStackRef.current);
    };

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    if (typeof win.requestIdleCallback === 'function') {
      const idleId = win.requestIdleCallback(flush, { timeout: 600 });
      return () => {
        win.cancelIdleCallback?.(idleId);
      };
    }

    const timer = window.setTimeout(flush, 300);
    return () => window.clearTimeout(timer);
  }, [undoStack, redoStack]);

  // Flush pending history before tab closes/reloads
  useEffect(() => {
    const flushOnLeave = () => {
      if (dirtyPersistRef.current) {
        dirtyPersistRef.current = false;
        persistHistorySafe(undoStackRef.current, redoStackRef.current);
      }
    };
    window.addEventListener('pagehide', flushOnLeave);
    window.addEventListener('beforeunload', flushOnLeave);
    return () => {
      window.removeEventListener('pagehide', flushOnLeave);
      window.removeEventListener('beforeunload', flushOnLeave);
    };
  }, []);

  // Structural sharing snapshot (relies on strict immutability of TaskItem & DailyLog objects)
  const pushHistory = useCallback(
    (description: string) => {
      const current = latestStateRef.current;
      const snapshot: HistorySnapshot = {
        tasks: [...current.tasks],
        logs: [...current.logs],
        ganttGroupOrder: [...current.ganttGroupOrder],
        description,
      };
      setUndoStack((prev) => [...prev.slice(-(MAX_HISTORY_STEPS - 1)), snapshot]);
      setRedoStack([]);
    },
    [latestStateRef]
  );

  const undo = useCallback(() => {
    const stack = undoStackRef.current;
    if (stack.length === 0) return;
    const entry = stack[stack.length - 1];
    const current = latestStateRef.current;
    const redoSnapshot: HistorySnapshot = {
      tasks: [...current.tasks],
      logs: [...current.logs],
      ganttGroupOrder: [...current.ganttGroupOrder],
      description: entry.description,
    };

    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev.slice(-(MAX_HISTORY_STEPS - 1)), redoSnapshot]);
    applyHistoryEntryRef.current(entry);
    showToastRef.current(`已撤销：${entry.description}`, 'info', false);
  }, [latestStateRef]);

  const redo = useCallback(() => {
    const stack = redoStackRef.current;
    if (stack.length === 0) return;
    const entry = stack[stack.length - 1];
    const current = latestStateRef.current;
    const undoSnapshot: HistorySnapshot = {
      tasks: [...current.tasks],
      logs: [...current.logs],
      ganttGroupOrder: [...current.ganttGroupOrder],
      description: entry.description,
    };

    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev.slice(-(MAX_HISTORY_STEPS - 1)), undoSnapshot]);
    applyHistoryEntryRef.current(entry);
    showToastRef.current(`已重做：${entry.description}`, 'info', false);
  }, [latestStateRef]);

  // Global keyboard shortcuts: Ctrl+Z / Cmd+Z for Undo, Ctrl+Y / Ctrl+Shift+Z for Redo
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (isShortcutBlockedRef.current) return;

      if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        const key = e.key.toLowerCase();
        if (key === 'z' && !e.shiftKey) {
          if (undoStackRef.current.length > 0) {
            e.preventDefault();
            undo();
          }
        } else if (key === 'y' || (key === 'z' && e.shiftKey)) {
          if (redoStackRef.current.length > 0) {
            e.preventDefault();
            redo();
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undo, redo, isShortcutBlockedRef]);

  return {
    canUndo: undoStack.length > 0,
    canRedo: redoStack.length > 0,
    lastUndoDescription: undoStack.length > 0 ? undoStack[undoStack.length - 1].description : null,
    lastRedoDescription: redoStack.length > 0 ? redoStack[redoStack.length - 1].description : null,
    pushHistory,
    undo,
    redo,
  };
}
