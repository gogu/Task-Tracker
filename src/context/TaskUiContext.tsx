import React, {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { PendingRestPrompt, TaskItem, TaskStatus, ViewMode } from '../types';
import { VIEW_MODE_KEY } from '../constants/storageKeys';
import { getTodayString } from '../utils/date';
import { useFeedback } from './FeedbackContext';
import { useTaskData } from './TaskDataContext';

interface TaskUiContextType {
  viewMode: ViewMode;
  setViewMode: (mode: ViewMode) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  selectedTag: string | null;
  setSelectedTag: (tag: string | null) => void;
  filteredTasks: TaskItem[];

  pendingRestPrompt: PendingRestPrompt | null;
  setPendingRestPrompt: (prompt: PendingRestPrompt | null) => void;

  checkInModalTask: TaskItem | null;
  checkInModalDate: string | null;
  openCheckInModal: (task: TaskItem, date?: string) => void;
  closeCheckInModal: () => void;

  taskModalData: { isOpen: boolean; task?: TaskItem; defaultStatus?: TaskStatus };
  openTaskModal: (task?: TaskItem, defaultStatus?: TaskStatus) => void;
  closeTaskModal: () => void;

  taskDetailTaskId: string | null;
  openTaskDetail: (taskId: string) => void;
  closeTaskDetail: () => void;

  driveSyncModalOpen: boolean;
  setDriveSyncModalOpen: (open: boolean) => void;
  localSyncModalOpen: boolean;
  setLocalSyncModalOpen: (open: boolean) => void;
}

const TaskUiContext = createContext<TaskUiContextType | undefined>(undefined);

function loadInitialViewMode(): ViewMode {
  try {
    const saved = localStorage.getItem(VIEW_MODE_KEY);
    if (saved === 'kanban' || saved === 'gantt' || saved === 'stats') {
      return saved;
    }
  } catch {
    // ignore
  }
  return 'kanban';
}

export const TaskUiProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { tasks, shortcutBlockedRef, resetUiFiltersRef } = useTaskData();
  const { confirmDialogState } = useFeedback();

  const [viewMode, setViewModeState] = useState<ViewMode>(loadInitialViewMode);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  const [checkInModalTask, setCheckInModalTask] = useState<TaskItem | null>(null);
  const [checkInModalDate, setCheckInModalDate] = useState<string | null>(null);
  const [taskModalData, setTaskModalData] = useState<{
    isOpen: boolean;
    task?: TaskItem;
    defaultStatus?: TaskStatus;
  }>({ isOpen: false });
  const [taskDetailTaskId, setTaskDetailTaskId] = useState<string | null>(null);
  const [pendingRestPrompt, setPendingRestPrompt] = useState<PendingRestPrompt | null>(null);
  const [driveSyncModalOpen, setDriveSyncModalOpen] = useState<boolean>(false);
  const [localSyncModalOpen, setLocalSyncModalOpen] = useState<boolean>(false);

  // Sync undo/redo keyboard shortcut guard & reset hook into TaskDataProvider
  useEffect(() => {
    shortcutBlockedRef.current = Boolean(
      taskModalData.isOpen ||
        checkInModalTask ||
        confirmDialogState?.isOpen ||
        driveSyncModalOpen ||
        localSyncModalOpen
    );
  }, [
    shortcutBlockedRef,
    taskModalData.isOpen,
    checkInModalTask,
    confirmDialogState?.isOpen,
    driveSyncModalOpen,
    localSyncModalOpen,
  ]);

  useEffect(() => {
    resetUiFiltersRef.current = () => {
      setSelectedTag(null);
      setSearchQuery('');
    };
    return () => {
      resetUiFiltersRef.current = null;
    };
  }, [resetUiFiltersRef]);

  const setViewMode = useCallback((mode: ViewMode) => {
    setViewModeState(mode);
    try {
      localStorage.setItem(VIEW_MODE_KEY, mode);
    } catch {
      // ignore
    }
  }, []);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = tasks.filter((task) => {
      const matchesSearch =
        !q ||
        task.title.toLowerCase().includes(q) ||
        task.tags.some((t) => t.toLowerCase().includes(q));

      const matchesTag = !selectedTag || task.tags.includes(selectedTag);
      return matchesSearch && matchesTag;
    });

    return filtered.sort((a, b) => {
      const aOrder = a.order ?? -new Date(a.createdAt).getTime();
      const bOrder = b.order ?? -new Date(b.createdAt).getTime();
      return aOrder - bOrder;
    });
  }, [tasks, searchQuery, selectedTag]);

  const openCheckInModal = useCallback((task: TaskItem, date?: string) => {
    setCheckInModalTask(task);
    setCheckInModalDate(date || getTodayString());
  }, []);

  const closeCheckInModal = useCallback(() => {
    setCheckInModalTask(null);
    setCheckInModalDate(null);
  }, []);

  const openTaskModal = useCallback((task?: TaskItem, defaultStatus?: TaskStatus) => {
    setTaskModalData({ isOpen: true, task, defaultStatus });
  }, []);

  const closeTaskModal = useCallback(() => {
    setTaskModalData({ isOpen: false });
  }, []);

  const openTaskDetail = useCallback((taskId: string) => {
    setTaskDetailTaskId(taskId);
  }, []);

  const closeTaskDetail = useCallback(() => {
    setTaskDetailTaskId(null);
  }, []);

  const value = useMemo<TaskUiContextType>(
    () => ({
      viewMode,
      setViewMode,
      searchQuery,
      setSearchQuery,
      selectedTag,
      setSelectedTag,
      filteredTasks,
      pendingRestPrompt,
      setPendingRestPrompt,
      checkInModalTask,
      checkInModalDate,
      openCheckInModal,
      closeCheckInModal,
      taskModalData,
      openTaskModal,
      closeTaskModal,
      taskDetailTaskId,
      openTaskDetail,
      closeTaskDetail,
      driveSyncModalOpen,
      setDriveSyncModalOpen,
      localSyncModalOpen,
      setLocalSyncModalOpen,
    }),
    [
      viewMode,
      setViewMode,
      searchQuery,
      selectedTag,
      filteredTasks,
      pendingRestPrompt,
      checkInModalTask,
      checkInModalDate,
      openCheckInModal,
      closeCheckInModal,
      taskModalData,
      openTaskModal,
      closeTaskModal,
      taskDetailTaskId,
      openTaskDetail,
      closeTaskDetail,
      driveSyncModalOpen,
      localSyncModalOpen,
    ]
  );

  return <TaskUiContext.Provider value={value}>{children}</TaskUiContext.Provider>;
};

export const useTaskUi = (): TaskUiContextType => {
  const ctx = useContext(TaskUiContext);
  if (!ctx) {
    throw new Error('useTaskUi must be used within a TaskUiProvider');
  }
  return ctx;
};
