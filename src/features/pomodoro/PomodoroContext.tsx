import React, {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { DailyLog, TaskItem } from '../../types';
import { POMODORO_AUTO_PIP_KEY } from '../../constants/storageKeys';
import { formatHours } from '../../utils/date';
import { formatTimeHHMM } from '../../utils/timeDistribution';
import { NpcExpression } from '../../utils/guildNpc';
import { usePomodoroPip } from '../../hooks/usePomodoroPip';
import {
  PomodoroPipClock,
  PomodoroPipCompletedNotice,
} from '../../components/PomodoroPipClock';
import { useTaskData } from '../../context/TaskDataContext';
import { useFeedback } from '../../context/FeedbackContext';
import {
  DailyPomodoroStats,
  formatCountdownMMSS,
  loadDailyPomodoroStats,
  playPomodoroChime,
  saveDailyPomodoroStats,
} from './pomodoroAudio';

export type PomodoroPhase = 'focus' | 'short_break' | 'long_break';
export type PomodoroRunState = 'idle' | 'running' | 'paused';

export interface PomodoroLastSummary {
  phase: PomodoroPhase;
  minutes: number;
  taskTitle?: string;
  startTime: string;
  endTime: string;
  autoRecorded: boolean;
}

export interface PomodoroControlContextType {
  phase: PomodoroPhase;
  runState: PomodoroRunState;
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  activeTotalMinutes: number;
  taskId: string | null;
  setTaskId: (id: string | null) => void;
  boundTask: TaskItem | null;
  note: string;
  setNote: (note: string) => void;
  autoRecord: boolean;
  setAutoRecord: (v: boolean) => void;
  autoPip: boolean;
  setAutoPip: (v: boolean) => void;
  startedAtStr: string;
  lastWorkSessionId: string | undefined;
  dailyStats: DailyPomodoroStats;
  showAllTasks: boolean;
  setShowAllTasks: React.Dispatch<React.SetStateAction<boolean>>;
  lastSummary: PomodoroLastSummary | null;
  setLastSummary: (s: PomodoroLastSummary | null) => void;
  isPipSupported: boolean;
  isPipOpen: boolean;
  pipCompletedNotice: PomodoroPipCompletedNotice | null;
  togglePip: () => void;
  setActivePhaseMinutes: (mins: number) => void;
  switchPhaseTab: (nextPhase: PomodoroPhase) => void;
  prepareOpenPanel: (autoBindTask: TaskItem | null, isAlreadyInPomodoro: boolean) => void;
  startPhase: (overridePhase?: PomodoroPhase, overrideMinutes?: number) => void;
  pause: () => void;
  resume: () => void;
  reset: () => void;
  extend: (extraMinutes: number) => void;
  completePhase: (isEarlySettlement?: boolean) => void;
}

export interface PomodoroTickContextType {
  remainingSeconds: number;
  targetEndMs: number | null;
}

const PomodoroControlContext = createContext<PomodoroControlContextType | undefined>(undefined);
const PomodoroTickContext = createContext<PomodoroTickContextType | undefined>(undefined);

interface PomodoroProviderProps {
  todayStr: string;
  onSpeak: (text: string, expr: NpcExpression) => void;
  onAddAffection: (delta: number) => void;
  onReturnFromPip: () => void;
  children: ReactNode;
}

export const PomodoroProvider: React.FC<PomodoroProviderProps> = ({
  todayStr,
  onSpeak,
  onAddAffection,
  onReturnFromPip,
  children,
}) => {
  const { tasks, indexes, addOrUpdateLog, addRestSession } = useTaskData();
  const { showToast } = useFeedback();

  const [phase, setPhase] = useState<PomodoroPhase>('focus');
  const [runState, setRunState] = useState<PomodoroRunState>('idle');
  const [focusMinutes, setFocusMinutes] = useState<number>(25);
  const [shortBreakMinutes, setShortBreakMinutes] = useState<number>(5);
  const [longBreakMinutes, setLongBreakMinutes] = useState<number>(15);
  const [taskId, setTaskId] = useState<string | null>(null);
  const [note, setNote] = useState<string>('');
  const [autoRecord, setAutoRecord] = useState<boolean>(true);
  const [autoPip, setAutoPipState] = useState<boolean>(() => {
    try {
      return localStorage.getItem(POMODORO_AUTO_PIP_KEY) !== '0';
    } catch {
      return true;
    }
  });
  const [targetEndMs, setTargetEndMs] = useState<number | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(25 * 60);
  const [startedAtStr, setStartedAtStr] = useState<string>('');
  const [startedAtMs, setStartedAtMs] = useState<number | null>(null);
  const [elapsedCarryMs, setElapsedCarryMs] = useState<number>(0);
  const [lastWorkSessionId, setLastWorkSessionId] = useState<string | undefined>(undefined);
  const [dailyStats, setDailyStats] = useState<DailyPomodoroStats>(() =>
    loadDailyPomodoroStats(todayStr)
  );
  const [showAllTasks, setShowAllTasks] = useState<boolean>(false);
  const [lastSummary, setLastSummary] = useState<PomodoroLastSummary | null>(null);
  const [pipCompletedNotice, setPipCompletedNotice] = useState<PomodoroPipCompletedNotice | null>(
    null
  );
  const completedGuardRef = useRef<boolean>(false);

  // Sync midnight rollover for daily pomodoro stats
  useEffect(() => {
    setDailyStats((prev) => {
      if (prev.date === todayStr) return prev;
      const fresh = loadDailyPomodoroStats(todayStr);
      saveDailyPomodoroStats(fresh);
      return fresh;
    });
  }, [todayStr]);

  const setAutoPip = useCallback((next: boolean) => {
    setAutoPipState(next);
    try {
      localStorage.setItem(POMODORO_AUTO_PIP_KEY, next ? '1' : '0');
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const {
    isSupported: isPipSupported,
    isPipOpen,
    pipWindow,
    pipContainer,
    openPip,
    closePip,
    togglePip,
  } = usePomodoroPip({
    width: 240,
    height: 220,
    onOpen: () => setPipCompletedNotice(null),
    onClose: () => setPipCompletedNotice(null),
    onUnsupported: () =>
      showToast('当前浏览器不支持小窗置顶，请使用桌面版 Chrome 或 Edge', 'info'),
  });

  const activeTotalMinutes =
    phase === 'focus'
      ? focusMinutes
      : phase === 'short_break'
        ? shortBreakMinutes
        : longBreakMinutes;

  const boundTask = useMemo(
    () => (taskId ? (indexes.taskById.get(taskId) ?? tasks.find((t) => t.id === taskId) ?? null) : null),
    [taskId, indexes.taskById, tasks]
  );

  // Mutable refs so timer ticks and callbacks NEVER tear down the 250ms interval every second
  const latestRef = useRef({
    phase,
    runState,
    focusMinutes,
    shortBreakMinutes,
    longBreakMinutes,
    activeTotalMinutes,
    boundTask,
    note,
    autoRecord,
    autoPip,
    targetEndMs,
    remainingSeconds,
    startedAtStr,
    startedAtMs,
    elapsedCarryMs,
    lastWorkSessionId,
    dailyStats,
    todayStr,
    isPipSupported,
    isPipOpen,
    onSpeak,
    onAddAffection,
    addOrUpdateLog,
    addRestSession,
    showToast,
    openPip,
    closePip,
    onReturnFromPip,
  });
  latestRef.current = {
    phase,
    runState,
    focusMinutes,
    shortBreakMinutes,
    longBreakMinutes,
    activeTotalMinutes,
    boundTask,
    note,
    autoRecord,
    autoPip,
    targetEndMs,
    remainingSeconds,
    startedAtStr,
    startedAtMs,
    elapsedCarryMs,
    lastWorkSessionId,
    dailyStats,
    todayStr,
    isPipSupported,
    isPipOpen,
    onSpeak,
    onAddAffection,
    addOrUpdateLog,
    addRestSession,
    showToast,
    openPip,
    closePip,
    onReturnFromPip,
  };

  const setActivePhaseMinutes = useCallback((mins: number) => {
    const s = latestRef.current;
    const maxMins = s.phase === 'focus' ? 90 : 60;
    const clamped = Math.max(1, Math.min(maxMins, Math.round(mins)));
    if (s.phase === 'focus') {
      setFocusMinutes(clamped);
    } else if (s.phase === 'short_break') {
      setShortBreakMinutes(clamped);
    } else {
      setLongBreakMinutes(clamped);
    }
    if (s.runState === 'idle') {
      setRemainingSeconds(clamped * 60);
    }
  }, []);

  const switchPhaseTab = useCallback((nextPhase: PomodoroPhase) => {
    const s = latestRef.current;
    if (s.runState === 'running') {
      s.showToast('计时进行中，请先暂停或重置后再切换阶段', 'info');
      return;
    }
    completedGuardRef.current = true;
    setPipCompletedNotice(null);
    setRunState('idle');
    setTargetEndMs(null);
    setStartedAtMs(null);
    setElapsedCarryMs(0);
    setPhase(nextPhase);
    const nextMins =
      nextPhase === 'focus'
        ? s.focusMinutes
        : nextPhase === 'short_break'
          ? s.shortBreakMinutes
          : s.longBreakMinutes;
    setRemainingSeconds(nextMins * 60);
  }, []);

  const prepareOpenPanel = useCallback(
    (autoBindTask: TaskItem | null, isAlreadyInPomodoro: boolean) => {
      const s = latestRef.current;
      if (s.runState === 'idle' && !isAlreadyInPomodoro) {
        if (autoBindTask) {
          setTaskId(autoBindTask.id);
          if (autoBindTask.id !== taskId) {
            setLastWorkSessionId(undefined);
          }
        } else {
          setTaskId(null);
          setLastWorkSessionId(undefined);
        }
      }

      if (s.runState === 'running') {
        s.onSpeak(
          `番茄怀表正在滴答走动呢！当前${
            s.phase === 'focus' ? '专注冲刺' : '休整休息'
          }还剩 ${formatCountdownMMSS(s.remainingSeconds)}，保持节奏加油~`,
          s.phase === 'focus' ? 'happy' : 'sleepy'
        );
      } else if (autoBindTask) {
        s.onSpeak(
          `欢迎来到「公会番茄怀表」台前！已为你默认绑定委托《${autoBindTask.title}》，默认 25 分钟专注搭配 5 分钟短休，准备好随时开启吧~`,
          'happy'
        );
      } else {
        s.onSpeak(
          `欢迎来到「公会番茄怀表」台前！默认 25 分钟专注搭配 5 分钟短休，每满 4 颗番茄还会解锁一次 15 分钟长休整哦~`,
          'happy'
        );
      }
    },
    [taskId]
  );

  const startPhase = useCallback((overridePhase?: PomodoroPhase, overrideMinutes?: number) => {
    const s = latestRef.current;
    const targetPhase = overridePhase ?? s.phase;
    const baseMins =
      targetPhase === 'focus'
        ? s.focusMinutes
        : targetPhase === 'short_break'
          ? s.shortBreakMinutes
          : s.longBreakMinutes;
    const safeMins = Math.max(
      1,
      Math.min(targetPhase === 'focus' ? 90 : 60, Math.round(overrideMinutes ?? baseMins))
    );

    if (overridePhase) {
      setPhase(targetPhase);
    }
    if (overrideMinutes !== undefined) {
      if (targetPhase === 'focus') setFocusMinutes(safeMins);
      else if (targetPhase === 'short_break') setShortBreakMinutes(safeMins);
      else setLongBreakMinutes(safeMins);
    }

    const nowMs = Date.now();
    const nowStr = formatTimeHHMM(new Date(nowMs));
    completedGuardRef.current = false;
    setStartedAtStr(nowStr);
    setStartedAtMs(nowMs);
    setElapsedCarryMs(0);
    setRemainingSeconds(safeMins * 60);
    setTargetEndMs(nowMs + safeMins * 60_000);
    setRunState('running');
    setLastSummary(null);
    setPipCompletedNotice(null);

    // Must run synchronously inside user-gesture stack (no preceding await)
    const isDesktopPointer =
      typeof window !== 'undefined' &&
      (!window.matchMedia || window.matchMedia('(pointer: fine)').matches);
    if (s.autoPip && s.isPipSupported && isDesktopPointer && !s.isPipOpen) {
      s.openPip({ silent: true });
    }

    if (targetPhase === 'focus') {
      s.onSpeak(
        s.boundTask
          ? `🍅 专注计时启动（${safeMins} 分钟）！本次目标委托：《${s.boundTask.title}》，全神贯注冲刺吧，结束时我会为你盖章记账~`
          : `🍅 专注计时启动（${safeMins} 分钟）！心无旁骛地投入这段时光吧，倒计时归零时我会敲响提醒钟~`,
        'happy'
      );
    } else {
      s.onSpeak(
        `☕ 开始${targetPhase === 'long_break' ? '长休整' : '短休整'}倒计时（${safeMins} 分钟）~ 起身伸展一下、补充些水分，让精力满格恢复吧！`,
        'sleepy'
      );
    }
  }, []);

  const pause = useCallback(() => {
    const s = latestRef.current;
    if (s.runState !== 'running') return;
    const remSec =
      s.targetEndMs !== null
        ? Math.max(1, Math.ceil((s.targetEndMs - Date.now()) / 1000))
        : s.remainingSeconds;
    const legMs = s.startedAtMs !== null ? Math.max(0, Date.now() - s.startedAtMs) : 0;
    setElapsedCarryMs((prev) => prev + legMs);
    setStartedAtMs(null);
    setTargetEndMs(null);
    setRemainingSeconds(remSec);
    setRunState('paused');
    s.onSpeak(
      `已按住怀表表冠暂停计时（剩余 ${formatCountdownMMSS(remSec)}），准备好随时继续~`,
      'thinking'
    );
  }, []);

  const resume = useCallback(() => {
    const s = latestRef.current;
    if (s.runState !== 'paused') return;
    const nowMs = Date.now();
    completedGuardRef.current = false;
    setStartedAtMs(nowMs);
    setTargetEndMs(nowMs + s.remainingSeconds * 1000);
    setRunState('running');
    s.onSpeak(
      `怀表重新走字啦！还剩 ${formatCountdownMMSS(s.remainingSeconds)}，继续稳步推进吧~`,
      s.phase === 'focus' ? 'happy' : 'sleepy'
    );
  }, []);

  const reset = useCallback(() => {
    const s = latestRef.current;
    completedGuardRef.current = true;
    setPipCompletedNotice(null);
    setRunState('idle');
    setTargetEndMs(null);
    setStartedAtMs(null);
    setElapsedCarryMs(0);
    setRemainingSeconds(s.activeTotalMinutes * 60);
    s.onSpeak(
      `已将番茄怀表拨回 ${s.activeTotalMinutes} 分钟刻度，随时可以重新起步~`,
      'normal'
    );
  }, []);

  const extend = useCallback((extraMinutes: number) => {
    const s = latestRef.current;
    const addSec = extraMinutes * 60;
    setRemainingSeconds((prev) => prev + addSec);
    if (s.runState === 'running') {
      setTargetEndMs((prev) => (prev ?? Date.now()) + addSec * 1000);
    }
    s.onSpeak(`已为当前计时追加 ${extraMinutes} 分钟，保持好手感继续加油~`, 'happy');
  }, []);

  const completePhase = useCallback((isEarlySettlement: boolean = false) => {
    if (completedGuardRef.current) return;
    completedGuardRef.current = true;

    const s = latestRef.current;
    const currentLegMs = s.startedAtMs !== null ? Math.max(0, Date.now() - s.startedAtMs) : 0;
    const totalElapsedMs = s.elapsedCarryMs + currentLegMs;
    const elapsedMinutesExact = Math.round(totalElapsedMs / 60_000);
    const actualMinutes = isEarlySettlement
      ? Math.max(
          1,
          elapsedMinutesExact ||
            Math.round((s.activeTotalMinutes * 60 - s.remainingSeconds) / 60)
        )
      : Math.max(s.activeTotalMinutes, elapsedMinutesExact || s.activeTotalMinutes);

    const now = new Date();
    const endStr = formatTimeHHMM(now);
    const startStr =
      s.startedAtStr || formatTimeHHMM(new Date(now.getTime() - actualMinutes * 60_000));

    setRunState('idle');
    setTargetEndMs(null);
    setStartedAtMs(null);
    setElapsedCarryMs(0);

    playPomodoroChime(s.phase === 'focus' ? 'focus_done' : 'break_done');

    if (s.phase === 'focus') {
      const currentDaily =
        s.dailyStats.date === s.todayStr
          ? s.dailyStats
          : { date: s.todayStr, count: 0, minutes: 0 };
      const nextCount = currentDaily.count + 1;
      const nextStats: DailyPomodoroStats = {
        date: s.todayStr,
        count: nextCount,
        minutes: currentDaily.minutes + actualMinutes,
      };
      setDailyStats(nextStats);
      saveDailyPomodoroStats(nextStats);
      s.onAddAffection(3);

      let didAutoRecord = false;
      if (s.boundTask && s.autoRecord) {
        const hoursVal = Math.max(0.1, Math.round((actualMinutes / 60) * 100) / 100);
        const trimmedNote = s.note.trim();
        const noteText = trimmedNote
          ? `🍅 番茄专注 ${actualMinutes}m：${trimmedNote}`
          : `🍅 番茄专注 ${actualMinutes} 分钟`;

        const savedLog: DailyLog = s.addOrUpdateLog({
          taskId: s.boundTask.id,
          date: s.todayStr,
          progressType: 'progress',
          hours: hoursVal,
          note: noteText,
          mode: 'append',
          sessionStartTime: startStr,
          sessionEndTime: endStr,
        });
        const latestWs = savedLog.workSessions?.[savedLog.workSessions.length - 1];
        setLastWorkSessionId(latestWs?.id);
        setNote('');
        didAutoRecord = true;
        s.showToast(
          `🍅 番茄专注完成！已为「${s.boundTask.title}」记入 ${actualMinutes} 分钟 (${formatHours(hoursVal)})`,
          'success',
          true
        );
      } else {
        s.showToast(
          `🍅 番茄专注完成（${actualMinutes} 分钟）！今日第 ${nextCount} 颗番茄已收获`,
          'success',
          true
        );
      }

      const isLongBreakTurn = nextCount % 4 === 0;
      const nextBreakPhase: PomodoroPhase = isLongBreakTurn ? 'long_break' : 'short_break';
      const nextBreakMins = isLongBreakTurn ? s.longBreakMinutes : s.shortBreakMinutes;

      setPhase(nextBreakPhase);
      setRemainingSeconds(nextBreakMins * 60);
      setLastSummary({
        phase: 'focus',
        minutes: actualMinutes,
        taskTitle: s.boundTask?.title,
        startTime: startStr,
        endTime: endStr,
        autoRecorded: didAutoRecord,
      });
      if (s.isPipOpen) {
        setPipCompletedNotice({
          phase: 'focus',
          minutes: actualMinutes,
          taskTitle: s.boundTask?.title,
          autoRecorded: didAutoRecord,
        });
      }

      s.onSpeak(
        isLongBreakTurn
          ? `叮咚🎉！第 ${nextCount} 颗番茄收割完毕（本轮专注 ${actualMinutes} 分钟）！今天已经攒满整整 4 轮啦，我为你切好了 ${nextBreakMins} 分钟长休整表盘，彻底放松一下吧~`
          : `叮铃~ 番茄专注圆满达成（${actualMinutes} 分钟，今日第 ${nextCount} 颗）！${
              didAutoRecord && s.boundTask
                ? `已经自动写入《${s.boundTask.title}》今日打卡并盖章入账。`
                : ''
            }现在切到 ${nextBreakMins} 分钟短休整啦，按下「开始短休整」喘口气吧！`,
        'cheer'
      );
    } else {
      if (s.boundTask) {
        s.addRestSession(s.boundTask.id, s.todayStr, {
          startTime: startStr,
          endTime: endStr,
          durationMinutes: actualMinutes,
          sessionId: s.lastWorkSessionId,
        });
        s.showToast(
          `☕ 休整结束！已将 ${actualMinutes} 分钟休息记入「${s.boundTask.title}」`,
          'info',
          true
        );
      } else {
        s.showToast(`☕ 休整结束（${actualMinutes} 分钟），准备好迎接下一轮专注啦！`, 'info', true);
      }

      setPhase('focus');
      setRemainingSeconds(s.focusMinutes * 60);
      setLastSummary({
        phase: s.phase,
        minutes: actualMinutes,
        taskTitle: s.boundTask?.title,
        startTime: startStr,
        endTime: endStr,
        autoRecorded: Boolean(s.boundTask),
      });
      if (s.isPipOpen) {
        setPipCompletedNotice({
          phase: s.phase,
          minutes: actualMinutes,
          taskTitle: s.boundTask?.title,
          autoRecorded: Boolean(s.boundTask),
        });
      }

      s.onSpeak(
        `休整时间到啦（共休息 ${actualMinutes} 分钟）~ 表盘已为你复位回 ${s.focusMinutes} 分钟专注模式，随时可以开启下一轮番茄冲刺！`,
        'happy'
      );
    }
  }, []);

  // Stable 250ms tick loop driven by wall-clock targetEndMs (never torn down every second)
  useEffect(() => {
    if (runState !== 'running' || targetEndMs === null) return;
    const tick = () => {
      const remSec = Math.max(0, Math.ceil((targetEndMs - Date.now()) / 1000));
      setRemainingSeconds((prev) => (prev === remSec ? prev : remSec));
      if (remSec <= 0) {
        completePhase(false);
      }
    };
    tick();
    const timer = window.setInterval(tick, 250);
    const pipTimer =
      pipWindow && !pipWindow.closed ? pipWindow.setInterval(tick, 250) : undefined;
    return () => {
      window.clearInterval(timer);
      if (pipTimer !== undefined && pipWindow && !pipWindow.closed) {
        pipWindow.clearInterval(pipTimer);
      }
    };
  }, [runState, targetEndMs, completePhase, pipWindow]);

  // Sync Document Picture-in-Picture window title
  useEffect(() => {
    if (!pipWindow || pipWindow.closed) return;
    if (pipCompletedNotice && runState === 'idle') {
      pipWindow.document.title = '🎉 计时结束 · 时序公会';
      return;
    }
    const icon = phase === 'focus' ? '🍅' : '☕';
    pipWindow.document.title = `${icon} ${formatCountdownMMSS(remainingSeconds)} · 时序公会`;
  }, [pipWindow, pipCompletedNotice, runState, phase, remainingSeconds]);

  const handleReturnFromPip = useCallback(() => {
    window.focus();
    setPipCompletedNotice(null);
    closePip();
    onReturnFromPip();
  }, [closePip, onReturnFromPip]);

  const controlValue = useMemo<PomodoroControlContextType>(
    () => ({
      phase,
      runState,
      focusMinutes,
      shortBreakMinutes,
      longBreakMinutes,
      activeTotalMinutes,
      taskId,
      setTaskId,
      boundTask,
      note,
      setNote,
      autoRecord,
      setAutoRecord,
      autoPip,
      setAutoPip,
      startedAtStr,
      lastWorkSessionId,
      dailyStats,
      showAllTasks,
      setShowAllTasks,
      lastSummary,
      setLastSummary,
      isPipSupported,
      isPipOpen,
      pipCompletedNotice,
      togglePip,
      setActivePhaseMinutes,
      switchPhaseTab,
      prepareOpenPanel,
      startPhase,
      pause,
      resume,
      reset,
      extend,
      completePhase,
    }),
    [
      phase,
      runState,
      focusMinutes,
      shortBreakMinutes,
      longBreakMinutes,
      activeTotalMinutes,
      taskId,
      boundTask,
      note,
      autoRecord,
      autoPip,
      setAutoPip,
      startedAtStr,
      lastWorkSessionId,
      dailyStats,
      showAllTasks,
      lastSummary,
      isPipSupported,
      isPipOpen,
      pipCompletedNotice,
      togglePip,
      setActivePhaseMinutes,
      switchPhaseTab,
      prepareOpenPanel,
      startPhase,
      pause,
      resume,
      reset,
      extend,
      completePhase,
    ]
  );

  const tickValue = useMemo<PomodoroTickContextType>(
    () => ({ remainingSeconds, targetEndMs }),
    [remainingSeconds, targetEndMs]
  );

  return (
    <PomodoroControlContext.Provider value={controlValue}>
      <PomodoroTickContext.Provider value={tickValue}>
        {children}
        {pipContainer &&
          createPortal(
            <PomodoroPipClock
              phase={phase}
              runState={runState}
              remainingSeconds={remainingSeconds}
              totalMinutes={activeTotalMinutes}
              targetEndMs={targetEndMs}
              boundTaskTitle={boundTask?.title ?? null}
              completedNotice={pipCompletedNotice}
              onReturnToMain={handleReturnFromPip}
            />,
            pipContainer
          )}
      </PomodoroTickContext.Provider>
    </PomodoroControlContext.Provider>
  );
};

export const usePomodoroControl = (): PomodoroControlContextType => {
  const ctx = useContext(PomodoroControlContext);
  if (!ctx) {
    throw new Error('usePomodoroControl must be used within a PomodoroProvider');
  }
  return ctx;
};

export const usePomodoroTick = (): PomodoroTickContextType => {
  const ctx = useContext(PomodoroTickContext);
  if (!ctx) {
    throw new Error('usePomodoroTick must be used within a PomodoroProvider');
  }
  return ctx;
};
