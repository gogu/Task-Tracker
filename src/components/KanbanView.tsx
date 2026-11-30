import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  ChevronLeft,
  Maximize2,
  MessageCircle,
  Minimize2,
  ScrollText,
} from 'lucide-react';
import { TaskItem, TaskStatus } from '../types';
import { formatHours, getRelativeTimeString } from '../utils/date';
import {
  computeTaskTimeSlotAffinity,
  formatTimeHHMM,
  parseHHMMToMinutes,
  TaskTimeSlotAffinity,
} from '../utils/timeDistribution';
import {
  calculateGuildRank,
  getQuestCategoryBadge,
  getRandomChatter,
  getStaleInProgressTasks,
  getTimeGreeting,
  isNpcImageReady,
  loadAffectionPoints,
  loadNpcConfig,
  NpcConfig,
  NpcExpression,
  preloadNpcConfigAssets,
  refreshNpcConfigImageCache,
  resetNpcConfig,
  resolveCachedNpcImageUrl,
  RPG_STATUS_META,
  saveAffectionPoints,
  saveNpcConfig,
  TimePeriodKey,
} from '../utils/guildNpc';
import { useTaskData } from '../context/TaskDataContext';
import { useTaskUi } from '../context/TaskUiContext';
import { useFeedback } from '../context/FeedbackContext';
import { useViewport } from '../context/ViewportContext';
import { useDayPeriod } from '../features/reception/useDayPeriod';
import { GuildHudBar } from '../features/reception/GuildHudBar';
import { MobileTabBar } from '../features/reception/MobileTabBar';
import { NpcStageBackdrop } from '../features/reception/NpcStageBackdrop';
import { DialogueMode, OverlayMode } from '../features/reception/types';
import { PomodoroProvider, usePomodoroControl } from '../features/pomodoro/PomodoroContext';
import { PomodoroPanel } from '../features/pomodoro/PomodoroPanel';
import {
  LastCheckInSummary,
  RestCountdownPanel,
  RestDialPanel,
  RestPromptPanel,
  RestTaskInfo,
} from '../features/pomodoro/RestFlowPanel';
import { ParsedCheckInSubmission } from '../features/forms/useCheckInForm';
import { SelectCheckInTaskPanel } from '../features/reception/panels/SelectCheckInTaskPanel';
import { InspectTaskPanel } from '../features/reception/panels/InspectTaskPanel';
import { CheckInFormPanel } from '../features/reception/panels/CheckInFormPanel';
import { CheckInDonePanel } from '../features/reception/panels/CheckInDonePanel';
import { TaskFormPanel } from '../features/reception/panels/TaskFormPanel';
import { RandomPickPanel } from '../features/reception/panels/RandomPickPanel';
import { StaleReviewPanel } from '../features/reception/panels/StaleReviewPanel';
import { SyncMenuPanel } from '../features/reception/panels/SyncMenuPanel';

const QuestLedgerOverlay = lazy(() =>
  import('../features/ledger/QuestLedgerOverlay').then((m) => ({
    default: m.QuestLedgerOverlay,
  }))
);
const NpcConfigModal = lazy(() =>
  import('./NpcConfigModal').then((m) => ({ default: m.NpcConfigModal }))
);
const GanttView = lazy(() =>
  import('./GanttView').then((m) => ({ default: m.GanttView }))
);
const StatsView = lazy(() =>
  import('./StatsView').then((m) => ({ default: m.StatsView }))
);
const TaskDetailDrawer = lazy(() =>
  import('./TaskDetailDrawer').then((m) => ({ default: m.TaskDetailDrawer }))
);

export interface KanbanViewProps {
  isStandalonePwa?: boolean;
  hasPwaUpdate?: boolean;
  isCheckingPwaUpdate?: boolean;
  onCheckPwaUpdate?: () => Promise<boolean>;
  onApplyPwaUpdate?: () => void;
}

interface KanbanStageContentProps extends KanbanViewProps {
  todayStr: string;
  yesterdayStr: string;
  currentHour: number;
  periodKey: TimePeriodKey;
  wakeCounter: number;
  affection: number;
  onAddAffection: (delta: number) => void;
  dialogueMode: DialogueMode;
  setDialogueMode: React.Dispatch<React.SetStateAction<DialogueMode>>;
  activeOverlay: OverlayMode;
  setActiveOverlay: React.Dispatch<React.SetStateAction<OverlayMode>>;
  expression: NpcExpression;
  dialogueText: string;
  speak: (text: string, expr: NpcExpression) => void;
  selectedTaskId: string | null;
  setSelectedTaskId: React.Dispatch<React.SetStateAction<string | null>>;
}

const KanbanStageContent: React.FC<KanbanStageContentProps> = ({
  isStandalonePwa = false,
  hasPwaUpdate = false,
  isCheckingPwaUpdate = false,
  onCheckPwaUpdate,
  onApplyPwaUpdate,
  todayStr,
  yesterdayStr,
  currentHour,
  periodKey,
  wakeCounter,
  affection,
  onAddAffection,
  dialogueMode,
  setDialogueMode,
  activeOverlay,
  setActiveOverlay,
  expression,
  dialogueText,
  speak,
  selectedTaskId,
  setSelectedTaskId,
}) => {
  const {
    tasks,
    logs,
    addTask,
    updateTask,
    deleteTask,
    moveTaskStatus,
    addOrUpdateLog,
    addRestSession,
    deleteLog,
    getLog,
    getLogsForTask,
    getLatestLogForTask,
    getTaskTotalHours,
    importData,
  } = useTaskData();
  const {
    viewMode,
    setViewMode,
    filteredTasks,
    pendingRestPrompt,
    setPendingRestPrompt,
    taskDetailTaskId,
  } = useTaskUi();
  const { requestConfirm, showToast } = useFeedback();
  const { isPortraitMode, isPortraitOrCompact } = useViewport();
  const { boundTask: pomodoroBoundTask, prepareOpenPanel } = usePomodoroControl();

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [hasMountedTaskDetail, setHasMountedTaskDetail] = useState(false);
  useEffect(() => {
    if (taskDetailTaskId) {
      setHasMountedTaskDetail(true);
    }
  }, [taskDetailTaskId]);

  // Collapse portrait companion automatically when rotating into portrait
  const prevPortraitRef = useRef(isPortraitMode);
  useEffect(() => {
    if (isPortraitMode && !prevPortraitRef.current) {
      setShowPortraitCompanion(false);
    }
    prevPortraitRef.current = isPortraitMode;
  }, [isPortraitMode]);

  // ── NPC Appearance & Cache State ───────────────────────────────────────────
  const [npcConfig, setNpcConfig] = useState<NpcConfig>(() => loadNpcConfig());
  const [npcModalOpen, setNpcModalOpen] = useState(false);
  const [cacheVersion, setCacheVersion] = useState(0);
  const [loadedRawSrcs, setLoadedRawSrcs] = useState<Record<string, boolean>>({});
  const [failedRawSrcs, setFailedRawSrcs] = useState<Record<string, boolean>>({});
  const [lastReadyRawSrc, setLastReadyRawSrc] = useState<string>('');

  // ── Overlay & Companion Layout State ───────────────────────────────────────
  const [wideOverlayMode, setWideOverlayMode] = useState<boolean>(false);
  const [showPortraitCompanion, setShowPortraitCompanion] = useState<boolean>(false);
  const [activeLedgerTab, setActiveLedgerTab] = useState<TaskStatus>('in_progress');

  useEffect(() => {
    if (viewMode === 'gantt' && activeOverlay !== 'gantt') {
      setActiveOverlay('gantt');
    } else if (viewMode === 'stats' && activeOverlay !== 'stats') {
      setActiveOverlay('stats');
    } else if (viewMode === 'kanban' && (activeOverlay === 'gantt' || activeOverlay === 'stats')) {
      setActiveOverlay('none');
    }
  }, [viewMode, activeOverlay, setActiveOverlay]);

  // ── Derived Guild Stats & Alerts ───────────────────────────────────────────
  const guildStats = useMemo(
    () => calculateGuildRank(tasks, logs, todayStr),
    [tasks, logs, todayStr]
  );
  const staleList = useMemo(
    () => getStaleInProgressTasks(tasks, logs, todayStr),
    [tasks, logs, todayStr]
  );

  // Midnight / Period Shift / Wake Greeting Sync
  const lastGreetingPeriodRef = useRef<TimePeriodKey>(periodKey);
  const lastWakeRef = useRef<number>(wakeCounter);
  useEffect(() => {
    const periodChanged = periodKey !== lastGreetingPeriodRef.current;
    const woke = wakeCounter !== lastWakeRef.current;
    if (periodChanged) lastGreetingPeriodRef.current = periodKey;
    if (woke) lastWakeRef.current = wakeCounter;

    if ((periodChanged || woke) && dialogueMode === 'hub' && activeOverlay === 'none') {
      const fresh = getTimeGreeting(guildStats, new Date());
      speak(fresh.greeting, fresh.expression);
    }
  }, [periodKey, wakeCounter, guildStats, dialogueMode, activeOverlay, speak]);

  // ── Selected Task & Sub-flow State ─────────────────────────────────────────
  const selectedTask = useMemo(
    () => (selectedTaskId ? tasks.find((t) => t.id === selectedTaskId) ?? null : null),
    [tasks, selectedTaskId]
  );
  const [showAllCheckinStatuses, setShowAllCheckinStatuses] = useState(false);
  const [randomPickedId, setRandomPickedId] = useState<string | null>(null);
  const [staleIndex, setStaleIndex] = useState(0);
  const [lastCheckInResult, setLastCheckInResult] = useState<LastCheckInSummary | null>(null);
  const [checkInDate, setCheckInDate] = useState<string>(todayStr);
  const [checkInPreferredMode, setCheckInPreferredMode] = useState<'append' | 'replace' | null>(
    null
  );
  const [createTaskDefaultStatus, setCreateTaskDefaultStatus] =
    useState<TaskStatus>('in_progress');

  // Sync checkInDate across midnight if it matched previous today
  const prevTodayRef = useRef(todayStr);
  useEffect(() => {
    if (todayStr !== prevTodayRef.current) {
      const prev = prevTodayRef.current;
      prevTodayRef.current = todayStr;
      setCheckInDate((cur) => (cur === prev ? todayStr : cur));
    }
  }, [todayStr]);

  // ── Post-Work Rest State (without 250ms parent re-renders) ─────────────────
  const [restDurationMinutes, setRestDurationMinutes] = useState<number>(5);
  const [restStartTimeStr, setRestStartTimeStr] = useState<string>('');
  const [restStartedAtMs, setRestStartedAtMs] = useState<number | null>(null);
  const [restTargetEndMs, setRestTargetEndMs] = useState<number | null>(null);
  const [restTaskInfo, setRestTaskInfo] = useState<RestTaskInfo | null>(null);
  const restTaskRef = useRef<RestTaskInfo | null>(null);
  const restCompletedGuardRef = useRef<boolean>(false);
  const [lastRecordedRest, setLastRecordedRest] = useState<{
    startTime: string;
    endTime: string;
    durationMinutes: number;
  } | null>(null);

  const finalizeRestSession = useCallback(
    (isAutoComplete: boolean) => {
      if (restCompletedGuardRef.current) return;
      restCompletedGuardRef.current = true;

      const targetInfo = restTaskRef.current;
      const now = new Date();
      const startTime = restStartTimeStr || formatTimeHHMM(now);
      const endTime = formatTimeHHMM(now);
      const actualDuration = isAutoComplete
        ? restDurationMinutes
        : Math.max(
            1,
            Math.round(
              ((restStartedAtMs ? Date.now() - restStartedAtMs : restDurationMinutes * 60_000) /
                60_000)
            )
          );

      setRestTargetEndMs(null);
      setRestStartedAtMs(null);

      if (targetInfo) {
        addRestSession(targetInfo.taskId, targetInfo.date, {
          startTime,
          endTime,
          durationMinutes: actualDuration,
          sessionId: targetInfo.sessionId,
        });
        setLastRecordedRest({
          startTime,
          endTime,
          durationMinutes: actualDuration,
        });
        onAddAffection(1);
        showToast(
          `☕ 休息结束！已记录 ${actualDuration} 分钟休息时段（${startTime} - ${endTime}）至「${targetInfo.taskTitle}」`,
          'success',
          true
        );
        speak(
          `叮铃~ 休息时间到啦！本次休息时段（${startTime} ~ ${endTime}，共 ${actualDuration} 分钟）已经妥善记入《${targetInfo.taskTitle}》的卷宗，精神焕发地继续下一场冒险吧！`,
          'cheer'
        );
      }
      setActiveOverlay('none');
      setViewMode('kanban');
      setDialogueMode('checkin_done');
    },
    [
      addRestSession,
      restDurationMinutes,
      restStartTimeStr,
      restStartedAtMs,
      onAddAffection,
      setActiveOverlay,
      setViewMode,
      setDialogueMode,
      showToast,
      speak,
    ]
  );

  // Background deadline watcher: zero React state updates until deadline hits
  useEffect(() => {
    if (restTargetEndMs === null) return;
    const checkDeadline = () => {
      if (Date.now() >= restTargetEndMs) {
        finalizeRestSession(true);
      }
    };
    const delayMs = Math.max(0, restTargetEndMs - Date.now());
    const timeout = window.setTimeout(checkDeadline, delayMs + 30);
    const fallbackInterval = window.setInterval(checkDeadline, 1000);
    return () => {
      window.clearTimeout(timeout);
      window.clearInterval(fallbackInterval);
    };
  }, [restTargetEndMs, finalizeRestSession]);

  // External rest prompt trigger (from QuickCheckInModal)
  useEffect(() => {
    if (!pendingRestPrompt) return;
    setSelectedTaskId(pendingRestPrompt.taskId);
    setLastCheckInResult({
      taskTitle: pendingRestPrompt.taskTitle,
      date: pendingRestPrompt.date,
      progressType: pendingRestPrompt.wasCompleted ? 'completed' : 'progress',
      hours: pendingRestPrompt.hours,
      wasCompleted: pendingRestPrompt.wasCompleted,
    });
    const info: RestTaskInfo = {
      taskId: pendingRestPrompt.taskId,
      taskTitle: pendingRestPrompt.taskTitle,
      date: pendingRestPrompt.date,
      sessionId: pendingRestPrompt.sessionId,
    };
    restTaskRef.current = info;
    setRestTaskInfo(info);
    setLastRecordedRest(null);
    setRestDurationMinutes(5);
    setActiveOverlay('none');
    setViewMode('kanban');
    setDialogueMode('rest_prompt');
    speak(
      `刚刚为《${pendingRestPrompt.taskTitle}》记入了 ${formatHours(
        pendingRestPrompt.hours
      )} 的今日推进呢！连续专注这么久辛苦啦，要不要现在休息一下恢复体力？我可以帮你用表盘定个时（默认 5 分钟）~`,
      pendingRestPrompt.wasCompleted ? 'cheer' : 'happy'
    );
    setPendingRestPrompt(null);
  }, [
    pendingRestPrompt,
    setPendingRestPrompt,
    setSelectedTaskId,
    setActiveOverlay,
    setViewMode,
    setDialogueMode,
    speak,
  ]);

  const openRestDial = useCallback(
    (taskInfo?: RestTaskInfo) => {
      if (taskInfo) {
        restTaskRef.current = taskInfo;
        setRestTaskInfo(taskInfo);
      }
      setRestDurationMinutes(5);
      setActiveOverlay('none');
      setViewMode('kanban');
      setDialogueMode('rest_dial');
      speak(
        `请转动或点击表盘刻度来确认本次休息时长（默认 5 分钟），定好后按下「开始休息倒计时」即可！`,
        'thinking'
      );
    },
    [setActiveOverlay, setViewMode, setDialogueMode, speak]
  );

  const startRestCountdown = useCallback(
    (minutes: number) => {
      const safeMins = Math.max(1, Math.min(60, Math.round(minutes)));
      const nowMs = Date.now();
      const startStr = formatTimeHHMM(new Date(nowMs));
      restCompletedGuardRef.current = false;
      setRestDurationMinutes(safeMins);
      setRestStartTimeStr(startStr);
      setRestStartedAtMs(nowMs);
      setRestTargetEndMs(nowMs + safeMins * 60_000);
      setDialogueMode('rest_countdown');
      speak(
        `公会休息沙漏已经开始计时啦（${safeMins} 分钟）~ 闭目养神、伸个懒腰或者喝杯热茶吧，倒计时结束时我会自动把休息记录归档进卷宗哦！`,
        'sleepy'
      );
    },
    [setDialogueMode, speak]
  );

  const extendRestCountdown = useCallback(
    (extraMinutes: number) => {
      const addMs = extraMinutes * 60_000;
      setRestDurationMinutes((prev) => Math.min(90, prev + extraMinutes));
      setRestTargetEndMs((prev) => (prev ?? Date.now()) + addMs);
      speak(`已为休息计时再延长 ${extraMinutes} 分钟，好好放松一下吧~`, 'sleepy');
    },
    [speak]
  );

  const cancelRestCountdown = useCallback(() => {
    restCompletedGuardRef.current = true;
    setRestTargetEndMs(null);
    setRestStartedAtMs(null);
    setDialogueMode('checkin_done');
    speak(`好哦，已收起公会怀表~ 若之后还需要短暂休整随时叫我！`, 'normal');
  }, [setDialogueMode, speak]);

  // ── NPC Sprite/CG Preloading & Fallback ────────────────────────────────────
  const uniqueExpressionRawUrls = useMemo(() => {
    const orderedKeys: NpcExpression[] = ['normal', 'happy', 'cheer', 'thinking', 'sleepy'];
    const urls: string[] = [];
    orderedKeys.forEach((key) => {
      const url = npcConfig.expressions[key];
      if (url && !urls.includes(url)) {
        urls.push(url);
      }
    });
    return urls;
  }, [npcConfig.expressions]);

  const desiredRawSrc = npcConfig.expressions[expression] || npcConfig.expressions.normal;
  const bgRawSrc = npcConfig.customBgUrl || './npc/bg-starry-loft.jpg';

  useEffect(() => {
    setLoadedRawSrcs({});
    setFailedRawSrcs({});
    setLastReadyRawSrc('');
  }, [npcConfig]);

  useEffect(() => {
    let active = true;
    preloadNpcConfigAssets(npcConfig, expression, () => {
      if (active) {
        setCacheVersion((v) => v + 1);
      }
    });
    return () => {
      active = false;
    };
  }, [npcConfig, expression]);

  const resolvedBgSrc = useMemo(() => {
    void cacheVersion;
    return resolveCachedNpcImageUrl(bgRawSrc);
  }, [bgRawSrc, cacheVersion]);

  const resolvedExpressionSrcMap = useMemo(() => {
    void cacheVersion;
    const map = new Map<string, string>();
    uniqueExpressionRawUrls.forEach((raw) => {
      map.set(raw, resolveCachedNpcImageUrl(raw));
    });
    return map;
  }, [uniqueExpressionRawUrls, cacheVersion]);

  const isDesiredReady = useMemo(() => {
    void cacheVersion;
    return Boolean(
      desiredRawSrc &&
        !failedRawSrcs[desiredRawSrc] &&
        (loadedRawSrcs[desiredRawSrc] || isNpcImageReady(desiredRawSrc))
    );
  }, [desiredRawSrc, failedRawSrcs, loadedRawSrcs, cacheVersion]);

  useEffect(() => {
    if (isDesiredReady && desiredRawSrc) {
      setLastReadyRawSrc(desiredRawSrc);
    }
  }, [isDesiredReady, desiredRawSrc]);

  const displayRawSrc = useMemo(() => {
    void cacheVersion;
    const ready = (raw: string) =>
      Boolean(raw && !failedRawSrcs[raw] && (loadedRawSrcs[raw] || isNpcImageReady(raw)));

    if (ready(desiredRawSrc)) return desiredRawSrc;
    if (
      lastReadyRawSrc &&
      uniqueExpressionRawUrls.includes(lastReadyRawSrc) &&
      ready(lastReadyRawSrc)
    ) {
      return lastReadyRawSrc;
    }
    const anyReady = uniqueExpressionRawUrls.find((u) => ready(u));
    return anyReady || desiredRawSrc;
  }, [
    desiredRawSrc,
    lastReadyRawSrc,
    uniqueExpressionRawUrls,
    loadedRawSrcs,
    failedRawSrcs,
    cacheVersion,
  ]);

  const activeImgFailed = Boolean(
    displayRawSrc &&
      failedRawSrcs[displayRawSrc] &&
      uniqueExpressionRawUrls.every((u) => failedRawSrcs[u])
  );

  const handleNpcImgLoad = useCallback((rawSrc: string) => {
    setLoadedRawSrcs((prev) => (prev[rawSrc] ? prev : { ...prev, [rawSrc]: true }));
    setFailedRawSrcs((prev) => (prev[rawSrc] ? { ...prev, [rawSrc]: false } : prev));
  }, []);

  const handleNpcImgError = useCallback((rawSrc: string) => {
    setFailedRawSrcs((prev) => (prev[rawSrc] ? prev : { ...prev, [rawSrc]: true }));
  }, []);

  useEffect(() => {
    if (
      (dialogueMode === 'inspect_task' ||
        dialogueMode === 'checkin_form' ||
        dialogueMode === 'edit_task') &&
      !selectedTask
    ) {
      setDialogueMode('hub');
    }
  }, [dialogueMode, selectedTask, setDialogueMode]);

  // ── Task Lists, Time-Slot Affinity & Prioritization ────────────────────────
  const tasksByStatus = useMemo(() => {
    const map: Record<TaskStatus, TaskItem[]> = {
      in_progress: [],
      backlog: [],
      done: [],
      paused: [],
    };
    filteredTasks.forEach((t) => {
      if (map[t.status]) map[t.status].push(t);
    });
    return map;
  }, [filteredTasks]);

  const taskTimeAffinityMap = useMemo(() => {
    const [y, m, d] = todayStr.split('-').map(Number);
    const evalTime = new Date(y, m - 1, d, currentHour, 0, 0, 0);
    const map = new Map<string, TaskTimeSlotAffinity>();
    tasks.forEach((task) => {
      map.set(task.id, computeTaskTimeSlotAffinity(getLogsForTask(task.id), evalTime));
    });
    return map;
  }, [tasks, getLogsForTask, todayStr, currentHour]);

  const activeInProgressTasks = useMemo(
    () => tasks.filter((t) => t.status === 'in_progress'),
    [tasks]
  );

  const prioritizedInProgressTasks = useMemo(() => {
    const indexMap = new Map<string, number>();
    const unchecked: TaskItem[] = [];
    const checked: TaskItem[] = [];

    activeInProgressTasks.forEach((t, idx) => {
      indexMap.set(t.id, idx);
      if (getLog(t.id, todayStr)) {
        checked.push(t);
      } else {
        unchecked.push(t);
      }
    });

    const compareByAffinity = (a: TaskItem, b: TaskItem) => {
      const affA = taskTimeAffinityMap.get(a.id)?.score ?? 0;
      const affB = taskTimeAffinityMap.get(b.id)?.score ?? 0;
      if (Math.abs(affB - affA) > 0.001) {
        return affB - affA;
      }
      return (indexMap.get(a.id) ?? 0) - (indexMap.get(b.id) ?? 0);
    };

    unchecked.sort(compareByAffinity);
    checked.sort(compareByAffinity);
    return [...unchecked, ...checked];
  }, [activeInProgressTasks, getLog, todayStr, taskTimeAffinityMap]);

  const pinnedActiveTasks = useMemo(() => {
    const MAX_PINNED = 5;
    const topTasks = prioritizedInProgressTasks.slice(0, MAX_PINNED);
    if (topTasks.length === 0) return topTasks;

    let latestCheckedTask: TaskItem | null = null;
    let latestTimestamp = -1;
    let latestEndMin = -1;

    for (const task of activeInProgressTasks) {
      const todayLog = getLog(task.id, todayStr);
      if (!todayLog) continue;

      let ts = todayLog.createdAt ? Date.parse(todayLog.createdAt) : NaN;
      if (isNaN(ts)) ts = 0;

      let endMin = -1;
      if (Array.isArray(todayLog.workSessions) && todayLog.workSessions.length > 0) {
        for (const ws of todayLog.workSessions) {
          const wsTs = ws.recordedAt ? Date.parse(ws.recordedAt) : NaN;
          const wsEndMin = ws.endTime ? parseHHMMToMinutes(ws.endTime) : -1;
          if (!isNaN(wsTs) && (wsTs > ts || (wsTs === ts && wsEndMin > endMin))) {
            ts = wsTs;
            endMin = wsEndMin;
          }
        }
      }

      if (ts > latestTimestamp || (ts === latestTimestamp && endMin > latestEndMin)) {
        latestTimestamp = ts;
        latestEndMin = endMin;
        latestCheckedTask = task;
      }
    }

    if (!latestCheckedTask || topTasks.some((t) => t.id === latestCheckedTask.id)) {
      return topTasks;
    }

    return [latestCheckedTask, ...topTasks.slice(0, MAX_PINNED - 1)];
  }, [prioritizedInProgressTasks, activeInProgressTasks, getLog, todayStr]);

  const pinnedPeriodMatchLabel = useMemo(() => {
    for (const task of pinnedActiveTasks) {
      const affinity = taskTimeAffinityMap.get(task.id);
      if (affinity?.isCurrentPeriodMatch) {
        return affinity.matchedPeriodLabel ?? affinity.topPeriodLabel ?? null;
      }
    }
    return null;
  }, [pinnedActiveTasks, taskTimeAffinityMap]);

  // ── Navigation & Dialogue Flow Actions ─────────────────────────────────────
  const switchSection = useCallback(
    (next: OverlayMode) => {
      setActiveOverlay(next);
      setShowPortraitCompanion(false);
      if (next === 'gantt') {
        setViewMode('gantt');
        setDialogueMode('hub');
        speak(
          `已为你展开「时序卷轴」！点击任意方格即可登记或修改当天的打卡详情，也可以使用右上角的周/月/全景进行翻页~`,
          'thinking'
        );
      } else if (next === 'stats') {
        setViewMode('stats');
        setDialogueMode('hub');
        speak(
          `欢迎来到「战绩圣殿」！截至目前你已累计投入 ${formatHours(
            guildStats.totalHours
          )}，共达成了 ${guildStats.completedCount} 份公会委托！`,
          'cheer'
        );
      } else if (next === 'ledger') {
        setViewMode('kanban');
        setDialogueMode('hub');
        speak(
          `已摊开「公会委托账本」！共有 ${filteredTasks.length} 份委托记录在册，拖拽卡片至顶部书签即可快速调动状态哦~`,
          'normal'
        );
      } else {
        const now = new Date();
        setViewMode('kanban');
        setDialogueMode('hub');
        const fresh = getTimeGreeting(guildStats, now);
        lastGreetingPeriodRef.current = fresh.periodKey;
        speak(fresh.greeting, fresh.expression);
      }
    },
    [setActiveOverlay, setViewMode, setDialogueMode, speak, guildStats, filteredTasks.length]
  );

  const returnToHub = useCallback(() => {
    const now = new Date();
    setActiveOverlay('none');
    setViewMode('kanban');
    setDialogueMode('hub');
    setSelectedTaskId(null);
    setShowPortraitCompanion(false);
    const fresh = getTimeGreeting(guildStats, now);
    lastGreetingPeriodRef.current = fresh.periodKey;
    speak(fresh.greeting, fresh.expression);
  }, [setActiveOverlay, setViewMode, setDialogueMode, setSelectedTaskId, guildStats, speak]);

  const handleOpenPomodoro = useCallback(() => {
    const isAlreadyInPomodoro = activeOverlay === 'none' && dialogueMode === 'pomodoro';
    const isFromTaskContext =
      activeOverlay === 'none' &&
      (dialogueMode === 'inspect_task' || dialogueMode === 'checkin_form') &&
      selectedTask !== null;
    const autoBindTask =
      !isAlreadyInPomodoro && isFromTaskContext ? selectedTask : null;

    prepareOpenPanel(autoBindTask, isAlreadyInPomodoro);
    setActiveOverlay('none');
    setViewMode('kanban');
    setDialogueMode('pomodoro');
  }, [
    activeOverlay,
    dialogueMode,
    selectedTask,
    prepareOpenPanel,
    setActiveOverlay,
    setViewMode,
    setDialogueMode,
  ]);

  const openInspectTask = useCallback(
    (task: TaskItem) => {
      setActiveOverlay('none');
      setViewMode('kanban');
      setSelectedTaskId(task.id);
      setDialogueMode('inspect_task');

      const latest = getLatestLogForTask(task.id);
      const totalHours = getTaskTotalHours(task.id);
      const progressDays = getLogsForTask(task.id).filter(
        (l) => l.progressType === 'progress' || l.progressType === 'completed'
      ).length;

      const statusLabel = RPG_STATUS_META[task.status].rpgLabel;
      const latestStr = latest
        ? `最近记录在 ${getRelativeTimeString(latest.date)}${latest.note ? `（“${latest.note}”）` : ''}`
        : '还没有打卡记录';

      speak(
        `让我看看《${task.title}》的卷宗~ 目前处于【${statusLabel}】状态，累计投入 ${formatHours(
          totalHours
        )}（推进 ${progressDays} 天），${latestStr}。接下来要怎么处理呢？`,
        task.status === 'done' ? 'cheer' : 'thinking'
      );
    },
    [
      setActiveOverlay,
      setViewMode,
      setSelectedTaskId,
      setDialogueMode,
      getLatestLogForTask,
      getTaskTotalHours,
      getLogsForTask,
      speak,
    ]
  );

  const openCheckInForTask = useCallback(
    (task: TaskItem, date: string = todayStr, preferredMode?: 'append' | 'replace') => {
      setActiveOverlay('none');
      setViewMode('kanban');
      setSelectedTaskId(task.id);
      setCheckInDate(date);
      const existing = getLog(task.id, date);
      const nextMode: 'append' | 'replace' = existing
        ? preferredMode ?? (date === todayStr ? 'append' : 'replace')
        : 'replace';
      setCheckInPreferredMode(nextMode);
      setDialogueMode('checkin_form');

      if (existing) {
        speak(
          nextMode === 'append'
            ? `《${task.title}》在 ${date} 已经有打卡记录啦~ 可以在这里继续追加一条独立备注、时长与休息时间的记录哦！`
            : `已调出《${task.title}》在 ${date} 的打卡记录，可以直接修改当日汇总或切换为「追加新记录」！`,
          'thinking'
        );
      } else {
        speak(
          `准备好记录《${task.title}》的进展了吗？选好状态、投入时长、休息时间与心得，我来为你盖上公会印章！`,
          'happy'
        );
      }
    },
    [setActiveOverlay, setViewMode, setSelectedTaskId, setDialogueMode, todayStr, getLog, speak]
  );

  const startCheckInFlow = useCallback(() => {
    setActiveOverlay('none');
    setViewMode('kanban');
    if (activeInProgressTasks.length === 1 && !showAllCheckinStatuses) {
      openCheckInForTask(activeInProgressTasks[0], todayStr);
      return;
    }
    setDialogueMode('select_checkin_task');
    if (activeInProgressTasks.length === 0) {
      setShowAllCheckinStatuses(true);
      speak(
        `目前「攻略中」列表是空的呢~ 我帮你把其他状态的委托也列出来啦，点选一个就能直接打卡！`,
        'thinking'
      );
    } else {
      speak(
        `今天推进了哪一份委托呢？当前有 ${activeInProgressTasks.length} 项正在攻略中，点选一项就能立刻汇报！`,
        'normal'
      );
    }
  }, [
    setActiveOverlay,
    setViewMode,
    activeInProgressTasks,
    showAllCheckinStatuses,
    openCheckInForTask,
    todayStr,
    setDialogueMode,
    speak,
  ]);

  const startCreateTask = useCallback(
    (defaultStatus: TaskStatus = 'in_progress') => {
      setActiveOverlay('none');
      setViewMode('kanban');
      setCreateTaskDefaultStatus(defaultStatus);
      setDialogueMode('create_task');
      speak(
        `又有新目标了吗？告诉我委托名称和分类标签，我立刻在公会账本上为你立项登记！`,
        'thinking'
      );
    },
    [setActiveOverlay, setViewMode, setDialogueMode, speak]
  );

  const startEditTask = useCallback(
    (task: TaskItem) => {
      setActiveOverlay('none');
      setViewMode('kanban');
      setSelectedTaskId(task.id);
      setDialogueMode('edit_task');
      speak(`要调整《${task.title}》的档案内容吗？改好后点击保存就行啦~`, 'thinking');
    },
    [setActiveOverlay, setViewMode, setSelectedTaskId, setDialogueMode, speak]
  );

  const triggerRandomPick = useCallback(
    (excludeId?: string) => {
      setActiveOverlay('none');
      setViewMode('kanban');
      const backlogPool = tasks.filter((t) => t.status === 'backlog');
      if (backlogPool.length === 0) {
        setDialogueMode('hub');
        speak(
          `「待接取」书架上目前空空如也呢！不如先登记几个想玩的游戏或想看的书进去？`,
          'thinking'
        );
        return;
      }
      const candidates =
        backlogPool.length > 1 && excludeId
          ? backlogPool.filter((t) => t.id !== excludeId)
          : backlogPool;
      const chosen = candidates[Math.floor(Math.random() * candidates.length)];
      setRandomPickedId(chosen.id);
      setSelectedTaskId(chosen.id);
      setDialogueMode('random_pick');

      const cat = getQuestCategoryBadge(chosen.tags);
      speak(
        `命运的骰子停在了 ${cat.icon}《${chosen.title}》！这份待接取委托一直在等你开启呢，要现在就把它移入「攻略中」正式开坑吗？`,
        'happy'
      );
    },
    [setActiveOverlay, setViewMode, tasks, setDialogueMode, setSelectedTaskId, speak]
  );

  const startStaleReview = useCallback(() => {
    setActiveOverlay('none');
    setViewMode('kanban');
    if (staleList.length === 0) {
      const chatter = getRandomChatter(guildStats, tasks, staleList, new Date());
      speak(chatter.text, chatter.expression);
      return;
    }
    setStaleIndex(0);
    const first = staleList[0];
    setSelectedTaskId(first.task.id);
    setDialogueMode('stale_review');
    speak(
      `我巡检账本时发现《${first.task.title}》已经 ${first.daysSinceLastActive} 天没有推进记录啦（${first.lastDateLabel}）。今天要推一把，还是先帮它移到「搁置区」？`,
      'sleepy'
    );
  }, [
    setActiveOverlay,
    setViewMode,
    staleList,
    guildStats,
    tasks,
    setSelectedTaskId,
    setDialogueMode,
    speak,
  ]);

  const handleOpenSyncMenu = useCallback(() => {
    setActiveOverlay('none');
    setViewMode('kanban');
    setDialogueMode('sync_menu');
    speak(`需要同步云端卷宗还是备份到本地文件夹呢？可以在右侧同步中心直接操作~`, 'thinking');
  }, [setActiveOverlay, setViewMode, setDialogueMode, speak]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const content = event.target?.result as string;
        if (content) {
          const success = importData(content);
          if (success) {
            showToast('数据导入成功！', 'success', true);
            speak(`已成功将备份卷宗导入公会账本！所有委托与记录都已就绪~`, 'happy');
          } else {
            showToast('导入失败：文件格式不符合要求', 'error');
            speak(
              `唔…这份卷宗的格式好像不太对呢，请确认是本公会导出的 JSON 备份文件哦。`,
              'thinking'
            );
          }
        }
      };
      reader.readAsText(file);
    }
    e.target.value = '';
  };

  const handleChatterClick = useCallback(() => {
    onAddAffection(1);
    if (dialogueMode === 'hub') {
      const chatter = getRandomChatter(guildStats, tasks, staleList, new Date());
      speak(chatter.text, chatter.expression);
    }
  }, [onAddAffection, dialogueMode, guildStats, tasks, staleList, speak]);

  const handleCheckInSubmitParsed = (date: string, parsed: ParsedCheckInSubmission) => {
    if (!selectedTask) return;

    const savedLog = addOrUpdateLog({
      taskId: selectedTask.id,
      date,
      progressType: parsed.effectiveType,
      hours: parsed.validHours,
      note: parsed.trimmedNote,
      isBackfill: parsed.isBackfill,
      markTaskAsCompleted: parsed.isCompleted,
      mode: parsed.submitMode,
      restMinutes: parsed.validRest,
    });

    const latestSession = savedLog.workSessions?.[savedLog.workSessions.length - 1];
    const latestSessionRest =
      latestSession?.restSessions?.[latestSession.restSessions.length - 1] ?? null;

    setLastCheckInResult({
      taskTitle: selectedTask.title,
      date,
      progressType: parsed.effectiveType,
      hours: parsed.validHours,
      wasCompleted: parsed.isCompleted,
    });

    onAddAffection(parsed.isCompleted ? 5 : 2);

    if (parsed.shouldOfferRest && parsed.validHours !== undefined) {
      const info: RestTaskInfo = {
        taskId: selectedTask.id,
        taskTitle: selectedTask.title,
        date,
        sessionId: latestSession?.id,
      };
      restTaskRef.current = info;
      setRestTaskInfo(info);
      setLastRecordedRest(null);
      setRestDurationMinutes(5);
      setDialogueMode('rest_prompt');

      const toastMsg = parsed.isCompleted
        ? `🎉 通关达成！已归档「${selectedTask.title}」`
        : parsed.submitMode === 'append'
          ? `已为「${selectedTask.title}」(${date}) 追加一条新记录`
          : `已登记「${selectedTask.title}」(${date}) 推进打卡`;
      showToast(toastMsg, 'success', true);

      speak(
        parsed.isCompleted
          ? `恭喜正式通关《${selectedTask.title}》！刚刚投入了 ${formatHours(
              parsed.validHours
            )} 呢，要不要趁机休息放松一下？我可以为你开启表盘倒计时（默认 5 分钟）~`
          : `收到！《${selectedTask.title}》本次${
              parsed.submitMode === 'append' ? '追加的 ' : '推进 '
            }${formatHours(parsed.validHours)} 已经盖章入账啦！连续专注超过 0.3 小时辛苦了，需要休息一下吗？我准备了休息表盘（默认 5 分钟）哦~`,
        parsed.isCompleted ? 'cheer' : 'happy'
      );
      return;
    }

    setLastRecordedRest(
      latestSessionRest && parsed.validRest
        ? {
            startTime: latestSessionRest.startTime,
            endTime: latestSessionRest.endTime,
            durationMinutes: latestSessionRest.durationMinutes,
          }
        : null
    );
    setDialogueMode('checkin_done');

    const restNotice = parsed.validRest ? `（含 ${parsed.validRest} 分钟事后休息）` : '';
    if (parsed.isCompleted) {
      speak(
        `太棒啦！恭喜正式通关《${selectedTask.title}》！！${restNotice}我已经帮你加盖了「已达成」金印并归档，冒险者大人真是太可靠了！`,
        'cheer'
      );
      showToast(`🎉 通关达成！已归档「${selectedTask.title}」`, 'success', true);
    } else if (parsed.effectiveType === 'rest') {
      speak(
        `偶尔在营地休整也是冒险的重要一环！已经把《${selectedTask.title}》在 ${date} 的休整记录${restNotice}登记妥当啦~`,
        'normal'
      );
      showToast(`已登记「${selectedTask.title}」(${date}) 休整记录`, 'info', true);
    } else {
      const hoursText =
        parsed.validHours && parsed.validHours > 0
          ? `（投入 ${formatHours(parsed.validHours)}）`
          : '';
      speak(
        `收到！《${selectedTask.title}》在 ${date} 的${
          parsed.submitMode === 'append' ? '追加记录' : '推进成果'
        }${hoursText}${restNotice}已经盖章入账！`,
        'happy'
      );
      showToast(
        parsed.submitMode === 'append'
          ? `已为「${selectedTask.title}」(${date}) 追加新记录`
          : `已登记「${selectedTask.title}」(${date}) 推进打卡`,
        'success',
        true
      );
    }
  };

  const handleDeleteCurrentCheckIn = (logId: string, date: string) => {
    if (!selectedTask) return;
    deleteLog(logId);
    showToast(`已清空 ${date} 的打卡记录`, 'info', true);
    speak(`已经帮你擦除了《${selectedTask.title}》在 ${date} 的那笔记录。`, 'normal');
    setDialogueMode('inspect_task');
  };

  const handleTaskFormSubmitPayload = (payload: {
    title: string;
    status: TaskStatus;
    tags: string[];
  }) => {
    if (dialogueMode === 'edit_task' && selectedTask) {
      updateTask(selectedTask.id, payload);
      setDialogueMode('inspect_task');
      speak(`已经帮你将《${payload.title}》的委托档案修改妥当啦！`, 'happy');
    } else {
      const created = addTask(payload);
      setSelectedTaskId(created.id);
      setDialogueMode('inspect_task');
      onAddAffection(2);
      speak(
        `好耶！新委托《${created.title}》已正式写入公会账本的「${RPG_STATUS_META[created.status].rpgLabel}」名录！要顺便为它打第一卡吗？`,
        'happy'
      );
    }
  };

  const handleDeleteSelectedTask = async () => {
    if (!selectedTask) return;
    const title = selectedTask.title;
    const confirmed = await requestConfirm({
      title: '销毁委托档案',
      message: `确定要将「${title}」及其所有打卡记录从公会账本中移除吗？移除后可通过顶部「撤销」恢复。`,
      confirmText: '确认销毁',
      cancelText: '再想想',
      variant: 'danger',
    });
    if (confirmed) {
      deleteTask(selectedTask.id);
      showToast(`已移除委托「${title}」`, 'info', true);
      setSelectedTaskId(null);
      setDialogueMode('hub');
      speak(
        `已经将《${title}》的委托卷宗妥善清理掉了。如果有后悔，还可以用顶部的「撤销」找回哦~`,
        'normal'
      );
    }
  };

  const handleQuickMoveStatus = useCallback(
    (task: TaskItem, targetStatus: TaskStatus) => {
      if (task.status === targetStatus) return;
      moveTaskStatus(task.id, targetStatus);
      if (targetStatus === 'done') {
        speak(`恭喜！《${task.title}》已光荣归入「已达成」殿堂！`, 'cheer');
      } else if (targetStatus === 'in_progress') {
        speak(`《${task.title}》已转为「攻略中」状态，祝你冒险愉快！`, 'happy');
      } else if (targetStatus === 'paused') {
        speak(
          `好，先把《${task.title}》放入「冻结书架」保存起来，想继续时随时唤醒它~`,
          'normal'
        );
      } else {
        speak(`已将《${task.title}》放回「待接取」名录。`, 'normal');
      }
    },
    [moveTaskStatus, speak]
  );

  const handleSaveNpcConfig = (next: NpcConfig) => {
    setLoadedRawSrcs({});
    setFailedRawSrcs({});
    setLastReadyRawSrc('');
    setNpcConfig(next);
    saveNpcConfig(next);
    refreshNpcConfigImageCache(next, expression, () => {
      setCacheVersion((v) => v + 1);
    });
    showToast(`已更新看板娘「${next.name}」的设定`, 'success');
  };

  const handleResetNpcConfig = () => {
    const def = resetNpcConfig();
    setLoadedRawSrcs({});
    setFailedRawSrcs({});
    setLastReadyRawSrc('');
    setNpcConfig(def);
    refreshNpcConfigImageCache(def, expression, () => {
      setCacheVersion((v) => v + 1);
    });
    showToast('已恢复默认公会看板娘立绘与设定', 'info');
  };

  const randomPickedTask = randomPickedId
    ? tasks.find((t) => t.id === randomPickedId) ?? null
    : null;
  const isSplitStage = activeOverlay !== 'none' || dialogueMode !== 'hub';
  const showLeftNpcStage = !isSplitStage
    ? true
    : isPortraitOrCompact
      ? showPortraitCompanion
      : activeOverlay === 'none' || !wideOverlayMode;

  const counterPanelHeader = useMemo(() => {
    switch (dialogueMode) {
      case 'select_checkin_task':
        return {
          title: '选择今日要汇报的委托',
          subtitle: '点击任意委托即可登记或更新今日推进与时长',
        };
      case 'inspect_task':
        return {
          title: selectedTask ? `委托卷宗 · ${selectedTask.title}` : '委托卷宗详情',
          subtitle: '查看进度统计、调动委托状态或快捷汇报打卡',
        };
      case 'checkin_form':
        return {
          title: selectedTask ? `进度汇报柜台 · ${selectedTask.title}` : '进度汇报柜台',
          subtitle: '填写当日状态、投入时长与心得体会并盖章入账',
        };
      case 'pomodoro':
        return {
          title: pomodoroBoundTask
            ? `公会番茄怀表 · ${pomodoroBoundTask.title}`
            : '公会番茄怀表 · 专注与休整',
          subtitle: '专注倒计时自动盖章记入今日打卡，轮休结束后自动记录休息时段',
        };
      case 'rest_prompt':
        return {
          title: '营地茶歇关怀 · 休息确认',
          subtitle: '今日专注推进超过 0.3h，可启用公会怀表开启事后休息并归档时段',
        };
      case 'rest_dial':
        return {
          title: '公会怀表 · 表盘确认休息时长',
          subtitle: '拖拽或点选表盘指针（默认 5 分钟），确认后进入倒计时并自动入账',
        };
      case 'rest_countdown':
        return {
          title: restTaskInfo
            ? `事后休息倒计时 · ${restTaskInfo.taskTitle}`
            : '事后休息倒计时',
          subtitle: '休息结束后将自动把时段与时长记入对应的任务数据内',
        };
      case 'checkin_done':
        return {
          title: '公会印章已盖妥',
          subtitle: '本笔冒险推进成果已正式写入公会账本',
        };
      case 'create_task':
        return {
          title: '登记新的公会委托',
          subtitle: '填入目标标题、初始状态与分类标签即可正式立项',
        };
      case 'edit_task':
        return {
          title: selectedTask ? `修订委托档案 · ${selectedTask.title}` : '修订委托档案',
          subtitle: '调整标题、当前状态或分类标签',
        };
      case 'random_pick':
        return {
          title: '命运骰子 · 抽坑开玩',
          subtitle: '从「待接取」书架抽取下一场冒险',
        };
      case 'stale_review':
        return {
          title: '公会账本 · 催更巡检',
          subtitle: '梳理超过 3 天未推进的「攻略中」委托',
        };
      case 'sync_menu':
        return {
          title: '卷宗同步与备份中心',
          subtitle: '管理 GitHub Gist 云端自动同步、本地目录实时同步或 JSON 备份',
        };
      default:
        return {
          title: '公会接待柜台',
          subtitle: '随时在此办理日常委托事务',
        };
    }
  }, [dialogueMode, selectedTask, pomodoroBoundTask, restTaskInfo]);

  const renderCompanionToggle = (tone: 'parchment' | 'dark') => {
    if (isPortraitOrCompact) {
      return (
        <button
          type="button"
          onClick={() => setShowPortraitCompanion((p) => !p)}
          className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
            showPortraitCompanion
              ? 'bg-amber-500 text-amber-950 border-amber-300'
              : tone === 'parchment'
                ? 'bg-amber-900/10 dark:bg-white/10 hover:bg-amber-900/20 dark:hover:bg-white/15 text-amber-950 dark:text-amber-100 border-amber-700/25 dark:border-amber-500/35'
                : 'bg-black/40 hover:bg-white/10 border-amber-500/35 text-amber-100'
          }`}
        >
          <MessageCircle className="w-3.5 h-3.5" />
          <span>{showPortraitCompanion ? '收起伴随' : '看板娘伴随'}</span>
        </button>
      );
    }

    if (activeOverlay === 'none') return null;

    return (
      <button
        type="button"
        onClick={() => setWideOverlayMode((p) => !p)}
        className={`hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
          tone === 'parchment'
            ? 'rounded-xl bg-amber-900/10 dark:bg-white/10 hover:bg-amber-900/20 dark:hover:bg-white/15 text-amber-950 dark:text-amber-100'
            : 'rounded-lg bg-black/40 hover:bg-white/10 border border-amber-500/35 text-amber-100'
        }`}
      >
        {wideOverlayMode ? (
          <>
            <Minimize2 className="w-3.5 h-3.5" />
            <span>▶ 看板娘伴随</span>
          </>
        ) : (
          <>
            <Maximize2 className="w-3.5 h-3.5" />
            <span>◀ 宽屏视图</span>
          </>
        )}
      </button>
    );
  };

  return (
    <div
      className={`relative flex flex-col w-full h-full flex-1 min-h-0 bg-[#1a130e] overflow-hidden overflow-x-hidden select-none ${
        isStandalonePwa
          ? ''
          : 'xl:rounded-2xl xl:border-2 xl:border-amber-800/70 dark:xl:border-amber-700/50 xl:shadow-2xl'
      }`}
    >
      {/* Hidden JSON Import Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json"
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* ── Layer 0: Unified Guild Primary Navigation & Top HUD ── */}
      <GuildHudBar
        guildStats={guildStats}
        affection={affection}
        todayStr={todayStr}
        activeOverlay={activeOverlay}
        dialogueMode={dialogueMode}
        restTargetEndMs={restTargetEndMs}
        hasPwaUpdate={hasPwaUpdate}
        isCheckingPwaUpdate={isCheckingPwaUpdate}
        onCheckPwaUpdate={onCheckPwaUpdate}
        onApplyPwaUpdate={onApplyPwaUpdate}
        onSwitchSection={switchSection}
        onOpenPomodoro={handleOpenPomodoro}
        onOpenRestCountdown={() => {
          setActiveOverlay('none');
          setViewMode('kanban');
          setDialogueMode('rest_countdown');
        }}
        onOpenNpcModal={() => setNpcModalOpen(true)}
        onTriggerImportFile={() => fileInputRef.current?.click()}
      />

      {/* ── Layer 1: Dynamic Center Reception / Left-Right Split Interactive Stage ── */}
      <div
        className={`relative flex-1 min-h-0 flex flex-col ${
          isPortraitMode ? '' : 'lg:flex-row'
        } overflow-hidden overflow-x-hidden bg-[#1a110b]`}
      >
        {npcConfig.displayMode === 'sprite' && (
          <div
            className="absolute inset-0 bg-cover bg-center transition-all duration-500 pointer-events-none"
            style={{ backgroundImage: `url(${resolvedBgSrc})` }}
          >
            <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-black/45" />
          </div>
        )}

        {showLeftNpcStage && (
          <NpcStageBackdrop
            isSplitStage={isSplitStage}
            activeOverlay={activeOverlay}
            dialogueMode={dialogueMode}
            todayStr={todayStr}
            npcConfig={npcConfig}
            expression={expression}
            dialogueText={dialogueText}
            affection={affection}
            guildStats={guildStats}
            staleList={staleList}
            activeInProgressTasks={activeInProgressTasks}
            pinnedActiveTasks={pinnedActiveTasks}
            pinnedPeriodMatchLabel={pinnedPeriodMatchLabel}
            taskTimeAffinityMap={taskTimeAffinityMap}
            uniqueExpressionRawUrls={uniqueExpressionRawUrls}
            resolvedExpressionSrcMap={resolvedExpressionSrcMap}
            displayRawSrc={displayRawSrc}
            activeImgFailed={activeImgFailed}
            onImgLoad={handleNpcImgLoad}
            onImgError={handleNpcImgError}
            onChatterClick={handleChatterClick}
            onReturnToHub={returnToHub}
            onCollapseCompanion={() => setShowPortraitCompanion(false)}
            onSwitchSection={switchSection}
            onOpenLedgerTab={setActiveLedgerTab}
            onStartCheckInFlow={startCheckInFlow}
            onStartCreateTask={startCreateTask}
            onTriggerRandomPick={() => triggerRandomPick()}
            onStartStaleReview={startStaleReview}
            onOpenSyncMenu={handleOpenSyncMenu}
            onInspectTask={openInspectTask}
            onOpenCheckInForTask={openCheckInForTask}
            onTriggerImportFile={() => fileInputRef.current?.click()}
          />
        )}

        {/* ── Right Side Information & Interactive Workspace (Split-Stage Mode) ── */}
        {isSplitStage && (
          <div
            className={`relative z-10 flex-1 min-w-0 h-full min-h-0 flex flex-col overflow-hidden overflow-x-hidden ${
              npcConfig.displayMode === 'sprite'
                ? 'bg-[#140e0a]/65 backdrop-blur-md'
                : 'bg-[#140e0a]/95'
            }`}
            style={{
              paddingBottom: 'env(safe-area-inset-bottom, 0px)',
              paddingLeft: 'env(safe-area-inset-left, 0px)',
              paddingRight: 'env(safe-area-inset-right, 0px)',
            }}
          >
            <div className="flex-1 min-h-0 flex flex-col p-1.5 sm:p-3 xl:p-5 overflow-hidden overflow-x-hidden">
              {activeOverlay === 'ledger' && (
                <Suspense
                  fallback={
                    <div className="flex-1 flex items-center justify-center text-sm text-amber-200/80">
                      正在翻开委托账本...
                    </div>
                  }
                >
                  <QuestLedgerOverlay
                    activeLedgerTab={activeLedgerTab}
                    setActiveLedgerTab={setActiveLedgerTab}
                    tasksByStatus={tasksByStatus}
                    todayStr={todayStr}
                    showLeftNpcStage={showLeftNpcStage}
                    companionToggle={renderCompanionToggle('parchment')}
                    onStartCreateTask={startCreateTask}
                    onCloseLedger={() => switchSection('none')}
                    onInspectTask={openInspectTask}
                    onCheckInTask={openCheckInForTask}
                    onQuickMoveStatus={handleQuickMoveStatus}
                  />
                </Suspense>
              )}

              {activeOverlay === 'gantt' && (
                <div className="flex-1 min-h-0 flex flex-col gap-2.5 overflow-hidden">
                  <div className="flex items-center justify-between gap-2 px-3 sm:px-4 py-2 rounded-xl bg-[#231811] border border-amber-600/35 shrink-0 flex-wrap">
                    <div className="flex items-center gap-2 text-amber-100 font-extrabold text-sm sm:text-base">
                      <ScrollText className="w-4 h-4 text-amber-400" />
                      <span>时序卷轴 · 冒险轨迹视图</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {renderCompanionToggle('dark')}
                      <button
                        type="button"
                        onClick={() => switchSection('none')}
                        className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-xs sm:text-sm font-bold cursor-pointer"
                      >
                        返回大厅
                      </button>
                    </div>
                  </div>
                  <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
                    <Suspense
                      fallback={
                        <div className="flex-1 flex items-center justify-center text-sm text-amber-200/80">
                          正在展开时序卷轴...
                        </div>
                      }
                    >
                      <GanttView />
                    </Suspense>
                  </div>
                </div>
              )}

              {activeOverlay === 'stats' && (
                <div className="flex-1 min-h-0 flex flex-col gap-2.5 overflow-hidden">
                  <div className="flex items-center justify-between gap-2 px-3 sm:px-4 py-2 rounded-xl bg-[#231811] border border-amber-600/35 shrink-0 flex-wrap">
                    <div className="flex items-center gap-2 text-amber-100 font-extrabold text-sm sm:text-base">
                      <BarChart3 className="w-4 h-4 text-emerald-400" />
                      <span>战绩圣殿 · 时光分布与统计</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {renderCompanionToggle('dark')}
                      <button
                        type="button"
                        onClick={() => switchSection('none')}
                        className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-xs sm:text-sm font-bold cursor-pointer"
                      >
                        返回大厅
                      </button>
                    </div>
                  </div>
                  <div className="flex-1 min-h-0 guild-parchment rounded-2xl border-2 border-amber-700/60 dark:border-amber-600/50 shadow-2xl overflow-y-auto overflow-x-hidden p-4 sm:p-6">
                    <Suspense
                      fallback={
                        <div className="h-full min-h-[200px] flex items-center justify-center text-sm text-amber-800 dark:text-amber-200/80">
                          正在整理战绩卷宗...
                        </div>
                      }
                    >
                      <StatsView />
                    </Suspense>
                  </div>
                </div>
              )}

              {activeOverlay === 'none' && (
                <div className="flex-1 min-h-0 guild-parchment rounded-2xl border-2 border-amber-700/60 dark:border-amber-600/50 shadow-2xl flex flex-col overflow-hidden overflow-x-hidden text-stone-900 dark:text-stone-100">
                  {/* Counter Header */}
                  <div className="px-4 sm:px-5 py-3 sm:py-4 border-b border-amber-800/20 dark:border-amber-700/30 bg-[#f3e6c8]/90 dark:bg-[#2a221a]/95 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
                    <div className="min-w-0">
                      <h3 className="text-base sm:text-lg xl:text-xl font-extrabold text-amber-950 dark:text-amber-100 truncate">
                        {counterPanelHeader.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-amber-800/80 dark:text-amber-300/80 mt-0.5 truncate">
                        {counterPanelHeader.subtitle}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                      {renderCompanionToggle('parchment')}
                      <button
                        type="button"
                        onClick={returnToHub}
                        className="px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-amber-900/10 dark:bg-white/10 hover:bg-amber-900/20 dark:hover:bg-white/15 text-amber-950 dark:text-amber-100 text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                      >
                        <ChevronLeft className="w-4 h-4" />
                        <span>返回大厅中央</span>
                      </button>
                    </div>
                  </div>

                  {/* Counter Scrollable Body */}
                  <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-6 space-y-5">
                    {dialogueMode === 'select_checkin_task' && (
                      <SelectCheckInTaskPanel
                        todayStr={todayStr}
                        showAllCheckinStatuses={showAllCheckinStatuses}
                        setShowAllCheckinStatuses={setShowAllCheckinStatuses}
                        activeInProgressTasks={activeInProgressTasks}
                        prioritizedInProgressTasks={prioritizedInProgressTasks}
                        taskTimeAffinityMap={taskTimeAffinityMap}
                        onOpenLedger={() => switchSection('ledger')}
                        onStartCreateTask={startCreateTask}
                        onSelectTaskForCheckIn={(t, d) => openCheckInForTask(t, d)}
                      />
                    )}

                    {dialogueMode === 'inspect_task' && selectedTask && (
                      <InspectTaskPanel
                        task={selectedTask}
                        todayStr={todayStr}
                        onOpenCheckIn={openCheckInForTask}
                        onStartEditTask={startEditTask}
                        onDeleteTask={handleDeleteSelectedTask}
                        onQuickMoveStatus={handleQuickMoveStatus}
                      />
                    )}

                    {dialogueMode === 'checkin_form' && selectedTask && (
                      <CheckInFormPanel
                        task={selectedTask}
                        todayStr={todayStr}
                        yesterdayStr={yesterdayStr}
                        checkInDate={checkInDate}
                        onChangeDate={setCheckInDate}
                        preferredMode={checkInPreferredMode}
                        activeInProgressTasks={activeInProgressTasks}
                        onSwitchTask={(t, d) => openCheckInForTask(t, d)}
                        onOpenRestDial={openRestDial}
                        onSubmitParsed={handleCheckInSubmitParsed}
                        onDeleteLog={handleDeleteCurrentCheckIn}
                        onCancel={() => setDialogueMode('inspect_task')}
                      />
                    )}

                    {dialogueMode === 'rest_prompt' && (
                      <RestPromptPanel
                        todayStr={todayStr}
                        npcName={npcConfig.name}
                        lastCheckInResult={lastCheckInResult}
                        restTaskTitle={restTaskInfo?.taskTitle}
                        onOpenRestDial={() => openRestDial()}
                        onSkipRest={() => {
                          setDialogueMode('checkin_done');
                          speak(
                            `好呀，看来冒险者大人精力依然充沛呢！不过也别太勉强自己哦，随时都可以来汇报新进度~`,
                            'happy'
                          );
                        }}
                      />
                    )}

                    {dialogueMode === 'rest_dial' && (
                      <RestDialPanel
                        restDurationMinutes={restDurationMinutes}
                        setRestDurationMinutes={setRestDurationMinutes}
                        onStartCountdown={startRestCountdown}
                        onSkip={() => {
                          setDialogueMode('checkin_done');
                          speak(`好哦，先不休息啦~ 需要的时候随时打开公会怀表！`, 'normal');
                        }}
                      />
                    )}

                    {dialogueMode === 'rest_countdown' && (
                      <RestCountdownPanel
                        restStartTimeStr={restStartTimeStr}
                        restDurationMinutes={restDurationMinutes}
                        restTargetEndMs={restTargetEndMs}
                        taskTitle={restTaskInfo?.taskTitle || selectedTask?.title || '委托'}
                        onFinishEarly={() => finalizeRestSession(false)}
                        onExtend={extendRestCountdown}
                        onCancel={cancelRestCountdown}
                      />
                    )}

                    {dialogueMode === 'pomodoro' && (
                      <PomodoroPanel
                        todayStr={todayStr}
                        prioritizedInProgressTasks={prioritizedInProgressTasks}
                        onSelectTaskId={setSelectedTaskId}
                      />
                    )}

                    {dialogueMode === 'checkin_done' && (
                      <CheckInDonePanel
                        todayStr={todayStr}
                        selectedTask={selectedTask}
                        lastCheckInResult={lastCheckInResult}
                        lastRecordedRest={lastRecordedRest}
                        restSessionId={restTaskInfo?.sessionId}
                        onStartCheckInFlow={startCheckInFlow}
                        onAppendToday={(t) => openCheckInForTask(t, todayStr, 'append')}
                        onOpenRestDial={openRestDial}
                        onInspectTask={openInspectTask}
                        onOpenLedger={() => switchSection('ledger')}
                        onReturnToHub={returnToHub}
                      />
                    )}

                    {(dialogueMode === 'create_task' || dialogueMode === 'edit_task') && (
                      <TaskFormPanel
                        isEdit={dialogueMode === 'edit_task'}
                        task={dialogueMode === 'edit_task' ? selectedTask ?? undefined : undefined}
                        defaultStatus={createTaskDefaultStatus}
                        onSubmitPayload={handleTaskFormSubmitPayload}
                        onCancel={returnToHub}
                      />
                    )}

                    {dialogueMode === 'random_pick' && randomPickedTask && (
                      <RandomPickPanel
                        pickedTask={randomPickedTask}
                        todayStr={todayStr}
                        onAcceptQuest={(t) => {
                          moveTaskStatus(t.id, 'in_progress');
                          openInspectTask({ ...t, status: 'in_progress' });
                        }}
                        onCheckInNow={(t, d) => openCheckInForTask(t, d)}
                        onReroll={(id) => triggerRandomPick(id)}
                        onInspectTask={openInspectTask}
                      />
                    )}

                    {dialogueMode === 'stale_review' && staleList[staleIndex] && (
                      <StaleReviewPanel
                        staleList={staleList}
                        staleIndex={staleIndex}
                        todayStr={todayStr}
                        onCheckIn={(t, d) => openCheckInForTask(t, d)}
                        onPauseCurrent={(current) => {
                          moveTaskStatus(current.task.id, 'paused');
                          if (staleIndex + 1 < staleList.length) {
                            const nextItem = staleList[staleIndex + 1];
                            setStaleIndex(staleIndex + 1);
                            setSelectedTaskId(nextItem.task.id);
                            speak(
                              `好，已将刚才那项冻结~ 下一项《${nextItem.task.title}》也 ${nextItem.daysSinceLastActive} 天没动静了，要怎么处理？`,
                              'thinking'
                            );
                          } else {
                            setDialogueMode('hub');
                            speak(`巡检完成啦！账本看起来清爽多啦~`, 'happy');
                          }
                        }}
                        onNext={() => {
                          const nextItem = staleList[staleIndex + 1];
                          setStaleIndex(staleIndex + 1);
                          setSelectedTaskId(nextItem.task.id);
                          speak(
                            `跳过这一项~ 再看下一项《${nextItem.task.title}》，已经 ${nextItem.daysSinceLastActive} 天没有进展了哦。`,
                            'sleepy'
                          );
                        }}
                        onSelectIndex={(idx, id) => {
                          setStaleIndex(idx);
                          setSelectedTaskId(id);
                        }}
                      />
                    )}

                    {dialogueMode === 'sync_menu' && (
                      <SyncMenuPanel onTriggerImportFile={() => fileInputRef.current?.click()} />
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Tab Bar (<640px small phones; hidden when soft keyboard is open) */}
      <MobileTabBar activeOverlay={activeOverlay} onSwitchSection={switchSection} />

      {/* Task Detail Drawer scoped inside main view container */}
      {hasMountedTaskDetail && (
        <Suspense fallback={null}>
          <TaskDetailDrawer />
        </Suspense>
      )}

      {/* NPC Customizer Modal */}
      {npcModalOpen && (
        <Suspense fallback={null}>
          <NpcConfigModal
            isOpen={npcModalOpen}
            config={npcConfig}
            onClose={() => setNpcModalOpen(false)}
            onSave={handleSaveNpcConfig}
            onReset={handleResetNpcConfig}
          />
        </Suspense>
      )}
    </div>
  );
};

export const KanbanView: React.FC<KanbanViewProps> = (props) => {
  const { tasks, logs } = useTaskData();
  const { viewMode, setViewMode } = useTaskUi();
  const { todayStr, yesterdayStr, currentHour, periodKey, wakeCounter } = useDayPeriod();

  const initialGreetingRef = useRef<{ greeting: string; expression: NpcExpression } | null>(null);
  if (initialGreetingRef.current === null) {
    initialGreetingRef.current = getTimeGreeting(calculateGuildRank(tasks, logs, todayStr), new Date());
  }

  const [affection, setAffection] = useState<number>(() => loadAffectionPoints());
  const [activeOverlay, setActiveOverlay] = useState<OverlayMode>(() => {
    if (viewMode === 'gantt') return 'gantt';
    if (viewMode === 'stats') return 'stats';
    return 'none';
  });
  const [dialogueMode, setDialogueMode] = useState<DialogueMode>('hub');
  const [expression, setExpression] = useState<NpcExpression>(
    initialGreetingRef.current.expression
  );
  const [dialogueText, setDialogueText] = useState<string>(initialGreetingRef.current.greeting);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  const speak = useCallback((text: string, nextExpr: NpcExpression) => {
    setExpression(nextExpr);
    setDialogueText(text);
  }, []);

  const addAffection = useCallback((delta: number) => {
    setAffection((prev) => {
      const next = prev + delta;
      saveAffectionPoints(next);
      return next;
    });
  }, []);

  const handleReturnFromPip = useCallback(() => {
    setActiveOverlay('none');
    setViewMode('kanban');
    setDialogueMode('pomodoro');
  }, [setViewMode]);

  return (
    <PomodoroProvider
      todayStr={todayStr}
      onSpeak={speak}
      onAddAffection={addAffection}
      onReturnFromPip={handleReturnFromPip}
    >
      <KanbanStageContent
        {...props}
        todayStr={todayStr}
        yesterdayStr={yesterdayStr}
        currentHour={currentHour}
        periodKey={periodKey}
        wakeCounter={wakeCounter}
        affection={affection}
        onAddAffection={addAffection}
        dialogueMode={dialogueMode}
        setDialogueMode={setDialogueMode}
        activeOverlay={activeOverlay}
        setActiveOverlay={setActiveOverlay}
        expression={expression}
        dialogueText={dialogueText}
        speak={speak}
        selectedTaskId={selectedTaskId}
        setSelectedTaskId={setSelectedTaskId}
      />
    </PomodoroProvider>
  );
};
