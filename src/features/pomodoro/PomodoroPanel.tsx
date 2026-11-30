import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  SkipForward,
  Timer,
  X,
} from 'lucide-react';
import { TaskItem } from '../../types';
import { addMinutesToTimeHHMM, formatTimeHHMM } from '../../utils/timeDistribution';
import { getQuestCategoryBadge, RPG_STATUS_META } from '../../utils/guildNpc';
import { useTaskData } from '../../context/TaskDataContext';
import { clientPointToDialMinutes, PocketWatchDialSvg } from './PocketWatchDialSvg';
import { formatCountdownMMSS } from './pomodoroAudio';
import { PomodoroPhase, usePomodoroControl, usePomodoroTick } from './PomodoroContext';

interface PomodoroPanelProps {
  todayStr: string;
  prioritizedInProgressTasks: TaskItem[];
  onSelectTaskId: (taskId: string) => void;
}

export const PomodoroPanel: React.FC<PomodoroPanelProps> = ({
  todayStr,
  prioritizedInProgressTasks,
  onSelectTaskId,
}) => {
  const { tasks } = useTaskData();
  const {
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
    dailyStats,
    showAllTasks,
    setShowAllTasks,
    lastSummary,
    setLastSummary,
    isPipSupported,
    isPipOpen,
    togglePip,
    setActivePhaseMinutes,
    switchPhaseTab,
    startPhase,
    pause,
    resume,
    reset,
    extend,
    completePhase,
  } = usePomodoroControl();
  const { remainingSeconds, targetEndMs } = usePomodoroTick();

  const [isDraggingDial, setIsDraggingDial] = useState(false);
  const dialSvgRef = useRef<SVGSVGElement | null>(null);

  const selectableTasks = useMemo(() => {
    const base = showAllTasks
      ? tasks.filter((t) => t.status !== 'done')
      : prioritizedInProgressTasks;
    if (boundTask && !base.some((t) => t.id === boundTask.id)) {
      return [boundTask, ...base];
    }
    return base;
  }, [showAllTasks, tasks, prioritizedInProgressTasks, boundTask]);

  const updateDialFromClientPoint = useCallback(
    (clientX: number, clientY: number) => {
      if (runState !== 'idle') return;
      const mins = clientPointToDialMinutes(dialSvgRef.current, clientX, clientY, 60);
      if (mins !== null) {
        setActivePhaseMinutes(mins);
      }
    },
    [runState, setActivePhaseMinutes]
  );

  return (
    <div className="space-y-4">
      {/* Top Daily Harvest Stats + Phase Switcher Bar */}
      <div className="p-4 rounded-2xl guild-card border flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-lg">🍅</span>
            <div>
              <div className="text-xs sm:text-sm font-extrabold text-stone-900 dark:text-amber-50">
                今日已收获 {dailyStats.date === todayStr ? dailyStats.count : 0} 颗番茄
                <span className="text-stone-500 dark:text-amber-200/75 font-semibold ml-1.5">
                  （累计 {dailyStats.date === todayStr ? dailyStats.minutes : 0} 分钟）
                </span>
              </div>
              <div className="flex items-center gap-1.5 mt-1 text-[11px] text-stone-600 dark:text-amber-200/75">
                <span>本轮长休周期：</span>
                {(() => {
                  const todayCnt = dailyStats.date === todayStr ? dailyStats.count : 0;
                  const filled = todayCnt > 0 && todayCnt % 4 === 0 ? 4 : todayCnt % 4;
                  return (
                    <span className="inline-flex items-center gap-1">
                      {[0, 1, 2, 3].map((pip) => (
                        <span
                          key={pip}
                          className={`inline-block w-2.5 h-2.5 rounded-full border ${
                            pip < filled
                              ? 'bg-rose-500 border-rose-600 dark:border-rose-400'
                              : 'bg-amber-900/10 dark:bg-white/10 border-amber-800/25 dark:border-white/20'
                          }`}
                          title={`第 ${pip + 1}/4 轮专注`}
                        />
                      ))}
                      <span className="font-mono font-bold ml-1 text-rose-700 dark:text-rose-300">
                        {filled}/4
                      </span>
                      {todayCnt > 0 && todayCnt % 4 === 0 && (
                        <span className="text-emerald-700 dark:text-emerald-300 font-bold ml-1">
                          · 建议长休整
                        </span>
                      )}
                    </span>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              {
                id: 'focus' as PomodoroPhase,
                label: `🍅 专注 (${focusMinutes}m)`,
                activeCls: 'bg-rose-600 text-white border-rose-500 shadow-sm',
              },
              {
                id: 'short_break' as PomodoroPhase,
                label: `☕ 短休 (${shortBreakMinutes}m)`,
                activeCls: 'bg-emerald-600 text-white border-emerald-500 shadow-sm',
              },
              {
                id: 'long_break' as PomodoroPhase,
                label: `🏕️ 长休 (${longBreakMinutes}m)`,
                activeCls: 'bg-teal-600 text-white border-teal-500 shadow-sm',
              },
            ] as const
          ).map((tab) => {
            const isActive = phase === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                disabled={runState === 'running' && !isActive}
                onClick={() => switchPhaseTab(tab.id)}
                title={
                  runState === 'running' && !isActive
                    ? '计时进行中，请先暂停或重置后再切换阶段'
                    : undefined
                }
                className={`px-3 py-1.5 rounded-xl border text-xs sm:text-sm font-bold transition-all ${
                  isActive
                    ? tab.activeCls
                    : runState === 'running'
                      ? 'bg-amber-900/5 dark:bg-white/5 text-stone-400 dark:text-stone-500 border-amber-800/10 dark:border-white/10 cursor-not-allowed'
                      : 'bg-white/75 dark:bg-black/25 text-stone-700 dark:text-amber-100 border-amber-800/20 dark:border-white/15 hover:border-amber-500 cursor-pointer'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={togglePip}
            title={isPipOpen ? '关闭桌面置顶小窗' : '在桌面独立小窗置顶显示时钟'}
            className={`px-3 py-1.5 rounded-xl border text-xs sm:text-sm font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              isPipOpen
                ? 'bg-amber-600 text-white border-amber-500 shadow-sm'
                : 'bg-white/75 dark:bg-black/25 text-stone-700 dark:text-amber-100 border-amber-800/20 dark:border-white/15 hover:border-amber-500'
            }`}
          >
            <PictureInPicture2 className="w-4 h-4 shrink-0" />
            <span>{isPipOpen ? '收回小窗' : '小窗置顶'}</span>
          </button>
        </div>
      </div>

      {/* Last Completed Phase Banner */}
      {lastSummary && (
        <div className="p-4 rounded-2xl bg-emerald-500/15 border-2 border-emerald-500/45 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="text-sm sm:text-base font-extrabold text-emerald-900 dark:text-emerald-200 flex items-center gap-2 flex-wrap">
              <span>
                {lastSummary.phase === 'focus'
                  ? `🎉 专注冲刺完成（${lastSummary.minutes} 分钟）`
                  : `☕ 休整恢复完成（${lastSummary.minutes} 分钟）`}
              </span>
              <span className="text-xs font-mono px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-500/35">
                {lastSummary.startTime} ~ {lastSummary.endTime}
              </span>
            </div>
            <div className="text-xs sm:text-sm text-emerald-800/90 dark:text-emerald-200/85">
              {lastSummary.taskTitle ? (
                lastSummary.autoRecorded ? (
                  <span>已自动记入《{lastSummary.taskTitle}》的今日时间档案。</span>
                ) : (
                  <span>关联委托：《{lastSummary.taskTitle}》（仅计时，未写入打卡）。</span>
                )
              ) : (
                <span>本次为自由纯计时，未绑定具体委托。</span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {runState === 'idle' && (
              <button
                type="button"
                onClick={() => startPhase()}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold shadow-sm cursor-pointer"
              >
                {phase === 'focus'
                  ? `🍅 开启下一轮 (${focusMinutes}m)`
                  : phase === 'long_break'
                    ? `🏕️ 开始长休整 (${longBreakMinutes}m)`
                    : `☕ 开始短休整 (${shortBreakMinutes}m)`}
              </button>
            )}
            <button
              type="button"
              onClick={() => setLastSummary(null)}
              className="p-1.5 rounded-lg text-emerald-800 dark:text-emerald-200 hover:bg-emerald-500/20 cursor-pointer"
              title="关闭提示"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Quest Binding & Optional Note Card */}
      <div className="p-4 rounded-2xl guild-card border space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-xs sm:text-sm font-extrabold text-amber-950 dark:text-amber-100 flex items-center gap-1.5">
            <span>📌 绑定攻略委托</span>
            {boundTask && (
              <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-400/35">
                {getQuestCategoryBadge(boundTask.tags).icon} {boundTask.title}
              </span>
            )}
          </label>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setShowAllTasks((prev) => !prev)}
              className="text-xs px-2.5 py-1 rounded-lg bg-white/75 dark:bg-black/25 border border-amber-800/20 dark:border-white/15 text-stone-700 dark:text-amber-200 hover:border-amber-500 font-semibold cursor-pointer"
            >
              {showAllTasks
                ? `仅看攻略中 (${prioritizedInProgressTasks.length})`
                : `展开全部未完成 (${tasks.filter((t) => t.status !== 'done').length})`}
            </button>
            <label className="inline-flex items-center gap-1.5 text-xs font-bold text-stone-700 dark:text-amber-200 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoRecord}
                onChange={(e) => setAutoRecord(e.target.checked)}
                className="rounded border-amber-600 text-rose-600 focus:ring-rose-500 cursor-pointer"
              />
              <span>完成自动记入今日打卡</span>
            </label>
            {isPipSupported && (
              <label className="hidden sm:inline-flex items-center gap-1.5 text-xs font-bold text-stone-700 dark:text-amber-200 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoPip}
                  onChange={(e) => setAutoPip(e.target.checked)}
                  className="rounded border-amber-600 text-amber-600 focus:ring-amber-500 cursor-pointer"
                />
                <span>开始自动小窗置顶</span>
              </label>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          <select
            value={taskId ?? ''}
            onChange={(e) => {
              const nextId = e.target.value || null;
              setTaskId(nextId);
              if (nextId) onSelectTaskId(nextId);
            }}
            className="w-full px-3 py-2 text-xs sm:text-sm bg-white dark:bg-[#1a140f] border border-amber-800/25 dark:border-amber-600/40 rounded-xl text-stone-900 dark:text-amber-50 focus:outline-none focus:border-rose-500"
          >
            <option value="">不绑定特定委托（纯番茄计时）</option>
            {selectableTasks.map((t) => (
              <option key={t.id} value={t.id}>
                {getQuestCategoryBadge(t.tags).icon} {t.title}（{RPG_STATUS_META[t.status].rpgLabel}）
              </option>
            ))}
          </select>

          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="本次专注目标 / 备注（可选，专注结束时写入记录）"
            className="w-full px-3 py-2 text-xs sm:text-sm bg-white dark:bg-[#1a140f] border border-amber-800/25 dark:border-amber-600/40 rounded-xl text-stone-900 dark:text-amber-50 placeholder-stone-400 focus:outline-none focus:border-rose-500"
          />
        </div>
      </div>

      {/* Main Interactive Pocket-Watch Dial & Controls */}
      <div className="p-5 rounded-2xl guild-card border">
        <div className="flex flex-col lg:flex-row items-center gap-6 justify-center">
          {/* Left: Interactive / Live SVG Pocket-Watch Dial */}
          <div className="flex flex-col items-center gap-2 shrink-0">
            <PocketWatchDialSvg
              dialRef={dialSvgRef}
              dialAngle={
                runState === 'idle'
                  ? Math.min(360, Math.max(6, activeTotalMinutes * 6))
                  : Math.min(
                      360,
                      Math.max(
                        0.5,
                        (remainingSeconds / Math.max(1, activeTotalMinutes * 60)) * 360
                      )
                    )
              }
              activeMinuteMarker={runState === 'idle' ? activeTotalMinutes : null}
              accent={phase === 'focus' ? 'rose' : 'emerald'}
              interactive={runState === 'idle'}
              isDragging={isDraggingDial}
              onDraggingChange={setIsDraggingDial}
              onUpdatePoint={updateDialFromClientPoint}
            />
            <span className="text-[11px] text-stone-500 dark:text-amber-300/70">
              {runState === 'idle'
                ? '拖动或点击表盘刻度可快速调节 1 ~ 60 分钟'
                : runState === 'running'
                  ? '怀表运转中 · 扇区随剩余时间实时收拢'
                  : '已暂停 · 点击继续或提前完成入账'}
            </span>
          </div>

          {/* Right: Countdown Readout, Presets & Action Controls */}
          <div className="flex-1 w-full max-w-md space-y-4">
            <div className="p-4 rounded-2xl guild-subpanel border text-center space-y-2">
              <div className="flex items-center justify-center gap-2">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${
                    phase === 'focus'
                      ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35'
                      : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35'
                  }`}
                >
                  {runState === 'running'
                    ? phase === 'focus'
                      ? '🔥 专注冲刺中'
                      : phase === 'long_break'
                        ? '🏕️ 长休整恢复中'
                        : '☕ 短休整恢复中'
                    : runState === 'paused'
                      ? '⏸ 计时已暂停'
                      : phase === 'focus'
                        ? '🍅 专注准备就绪'
                        : phase === 'long_break'
                          ? '🏕️ 长休整准备就绪'
                          : '☕ 短休整准备就绪'}
                </span>
              </div>

              <div className="flex items-center justify-center gap-3">
                {runState === 'idle' && (
                  <button
                    type="button"
                    onClick={() => setActivePhaseMinutes(activeTotalMinutes - 1)}
                    className="w-9 h-9 rounded-xl bg-amber-900/10 dark:bg-white/10 hover:bg-amber-900/20 text-lg font-extrabold cursor-pointer"
                    title="减少 1 分钟"
                  >
                    -
                  </button>
                )}
                <div
                  className={`text-4xl sm:text-5xl font-mono font-extrabold tabular-nums tracking-tight min-w-[140px] ${
                    phase === 'focus'
                      ? 'text-rose-700 dark:text-rose-300'
                      : 'text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {formatCountdownMMSS(remainingSeconds)}
                </div>
                {runState === 'idle' && (
                  <button
                    type="button"
                    onClick={() => setActivePhaseMinutes(activeTotalMinutes + 1)}
                    className="w-9 h-9 rounded-xl bg-amber-900/10 dark:bg-white/10 hover:bg-amber-900/20 text-lg font-extrabold cursor-pointer"
                    title="增加 1 分钟"
                  >
                    +
                  </button>
                )}
              </div>

              <div className="text-xs font-mono text-stone-600 dark:text-stone-300">
                {runState === 'idle' ? (
                  (() => {
                    const nowStr = formatTimeHHMM(new Date());
                    const endStr = addMinutesToTimeHHMM(nowStr, activeTotalMinutes);
                    return `预计时段：${nowStr} ~ ${endStr}（${activeTotalMinutes} 分钟）`;
                  })()
                ) : runState === 'running' && targetEndMs ? (
                  <span>
                    开始于 {startedAtStr || '--:--'} · 预计 {formatTimeHHMM(new Date(targetEndMs))}{' '}
                    完成
                  </span>
                ) : (
                  <span>开始于 {startedAtStr || '--:--'} · 已暂停等待恢复</span>
                )}
              </div>
            </div>

            {runState === 'idle' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-stone-600 dark:text-amber-200/80">
                  <span>快捷时长预设：</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setActivePhaseMinutes(activeTotalMinutes - 5)}
                      className="px-2 py-0.5 rounded-md bg-amber-900/10 dark:bg-white/10 hover:bg-amber-900/20 font-mono cursor-pointer"
                    >
                      -5m
                    </button>
                    <button
                      type="button"
                      onClick={() => setActivePhaseMinutes(activeTotalMinutes + 5)}
                      className="px-2 py-0.5 rounded-md bg-amber-900/10 dark:bg-white/10 hover:bg-amber-900/20 font-mono cursor-pointer"
                    >
                      +5m
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(phase === 'focus'
                    ? [15, 25, 35, 45, 60]
                    : phase === 'short_break'
                      ? [3, 5, 10, 15]
                      : [10, 15, 20, 30]
                  ).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setActivePhaseMinutes(preset)}
                      className={`flex-1 min-w-[54px] py-2 px-2 rounded-xl border text-xs sm:text-sm font-mono font-bold transition-all cursor-pointer ${
                        activeTotalMinutes === preset
                          ? phase === 'focus'
                            ? 'bg-rose-600 text-white border-rose-500 shadow-sm'
                            : 'bg-emerald-600 text-white border-emerald-500 shadow-sm'
                          : 'bg-white/75 dark:bg-black/25 text-stone-700 dark:text-amber-100 border-amber-800/20 dark:border-white/15 hover:border-amber-500'
                      }`}
                    >
                      {preset}m
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Action Controls */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {runState === 'idle' ? (
                <>
                  <button
                    type="button"
                    onClick={() => startPhase()}
                    className={`flex-1 min-w-[180px] px-5 py-3 rounded-xl text-white text-sm sm:text-base font-extrabold shadow-md flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                      phase === 'focus'
                        ? 'bg-rose-600 hover:bg-rose-700'
                        : 'bg-emerald-600 hover:bg-emerald-700'
                    }`}
                  >
                    <Play className="w-4 h-4" />
                    <span>
                      {phase === 'focus'
                        ? `🍅 开始专注计时 (${activeTotalMinutes}m)`
                        : phase === 'long_break'
                          ? `🏕️ 开始长休整 (${activeTotalMinutes}m)`
                          : `☕ 开始短休整 (${activeTotalMinutes}m)`}
                    </span>
                  </button>
                  {phase !== 'focus' && (
                    <button
                      type="button"
                      onClick={() => switchPhaseTab('focus')}
                      className="px-4 py-3 rounded-xl guild-card border text-xs sm:text-sm font-bold text-stone-700 dark:text-amber-100 hover:border-amber-500 flex items-center gap-1.5 cursor-pointer"
                    >
                      <SkipForward className="w-4 h-4" />
                      <span>跳过休整</span>
                    </button>
                  )}
                </>
              ) : (
                <>
                  {runState === 'running' ? (
                    <button
                      type="button"
                      onClick={pause}
                      className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-extrabold shadow-sm flex items-center gap-1.5 cursor-pointer"
                    >
                      <Pause className="w-4 h-4" />
                      <span>暂停</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={resume}
                      className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-extrabold shadow-sm flex items-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-4 h-4" />
                      <span>继续</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => completePhase(true)}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold shadow-sm flex items-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{phase === 'focus' ? '提前完成并入账' : '结束休整并入账'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => extend(5)}
                    className="px-3.5 py-2.5 rounded-xl guild-card border text-xs sm:text-sm font-bold text-amber-800 dark:text-amber-200 hover:border-amber-500 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Timer className="w-4 h-4" />
                    <span>+5 分钟</span>
                  </button>

                  <button
                    type="button"
                    onClick={reset}
                    className="px-3.5 py-2.5 rounded-xl bg-rose-100/80 dark:bg-rose-950/60 hover:bg-rose-200 text-rose-800 dark:text-rose-200 border border-rose-300/70 dark:border-rose-700/50 text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>重置</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
