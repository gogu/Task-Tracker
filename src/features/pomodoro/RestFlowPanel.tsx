import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Coffee, Play, RotateCcw, Timer } from 'lucide-react';
import { formatHours } from '../../utils/date';
import { addMinutesToTimeHHMM, formatTimeHHMM } from '../../utils/timeDistribution';
import { clientPointToDialMinutes, PocketWatchDialSvg } from './PocketWatchDialSvg';

export interface RestTaskInfo {
  taskId: string;
  taskTitle: string;
  date: string;
  sessionId?: string;
}

export interface LastCheckInSummary {
  taskTitle: string;
  date: string;
  progressType: string;
  hours?: number;
  wasCompleted: boolean;
}

interface RestPromptPanelProps {
  todayStr: string;
  npcName: string;
  lastCheckInResult: LastCheckInSummary | null;
  restTaskTitle?: string;
  onOpenRestDial: () => void;
  onSkipRest: () => void;
}

export const RestPromptPanel: React.FC<RestPromptPanelProps> = ({
  todayStr,
  npcName,
  lastCheckInResult,
  restTaskTitle,
  onOpenRestDial,
  onSkipRest,
}) => {
  return (
    <div className="space-y-5">
      <div className="p-5 rounded-2xl guild-card border-2 border-emerald-500/45 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-base sm:text-lg font-extrabold text-stone-900 dark:text-amber-50">
            《{lastCheckInResult?.taskTitle || restTaskTitle}》
          </span>
          <span className="px-3 py-1 rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-extrabold guild-stamp-slam">
            {lastCheckInResult?.wasCompleted ? '🏆 CLEARED!' : '✅ 今日已盖章入账'}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-stone-600 dark:text-amber-200/80">
          <span>日期: {lastCheckInResult?.date || todayStr}</span>
          <span>
            今日推进投入:{' '}
            <strong className="text-amber-700 dark:text-amber-300">
              {lastCheckInResult?.hours ? formatHours(lastCheckInResult.hours) : '> 0.3h'}
            </strong>
          </span>
          <span className="text-rose-600 dark:text-rose-300 font-bold">
            看板娘默契度 +{lastCheckInResult?.wasCompleted ? 5 : 2}
          </span>
        </div>
      </div>

      <div className="p-5 rounded-2xl guild-subpanel border border-amber-500/35 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
            <Coffee className="w-6 h-6" />
          </div>
          <div>
            <h4 className="text-sm sm:text-base font-extrabold text-amber-950 dark:text-amber-100">
              {npcName} 的茶歇邀约：现在需要开启一段休息吗？
            </h4>
            <p className="text-xs sm:text-sm text-stone-600 dark:text-amber-200/80 mt-1">
              触发条件已满足（当日非补记汇报且投入超过 0.3 小时）。开启休息后可通过表盘确认时长（默认
              5 分钟），结束后休息时段与总时长会自动写入该委托档案。
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onOpenRestDial}
            className="guild-choice-btn p-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm sm:text-base text-left flex items-center justify-between gap-2 shadow-md cursor-pointer"
          >
            <span>☕ 需要休息 · 打开表盘定个时</span>
            <span className="text-xs px-2 py-0.5 rounded-lg bg-white/20 shrink-0">默认 5m</span>
          </button>

          <button
            type="button"
            onClick={onSkipRest}
            className="guild-choice-btn p-4 rounded-2xl guild-card border font-bold text-sm sm:text-base text-left cursor-pointer"
          >
            ⚡ 暂时不用，完成本次汇报
          </button>
        </div>
      </div>
    </div>
  );
};

interface RestDialPanelProps {
  restDurationMinutes: number;
  setRestDurationMinutes: React.Dispatch<React.SetStateAction<number>>;
  onStartCountdown: (minutes: number) => void;
  onSkip: () => void;
}

export const RestDialPanel: React.FC<RestDialPanelProps> = ({
  restDurationMinutes,
  setRestDurationMinutes,
  onStartCountdown,
  onSkip,
}) => {
  const [isDraggingDial, setIsDraggingDial] = useState(false);
  const dialSvgRef = useRef<SVGSVGElement | null>(null);

  const updateDialFromClientPoint = useCallback(
    (clientX: number, clientY: number) => {
      const mins = clientPointToDialMinutes(dialSvgRef.current, clientX, clientY, 60);
      if (mins !== null) {
        setRestDurationMinutes(mins);
      }
    },
    [setRestDurationMinutes]
  );

  return (
    <div className="space-y-5">
      <div className="p-5 rounded-2xl guild-card border space-y-5">
        <div className="flex flex-col lg:flex-row items-center gap-6 justify-center">
          <div className="flex flex-col items-center gap-2 shrink-0">
            <PocketWatchDialSvg
              dialRef={dialSvgRef}
              dialAngle={Math.min(360, Math.max(6, restDurationMinutes * 6))}
              activeMinuteMarker={restDurationMinutes}
              accent="emerald"
              interactive={true}
              isDragging={isDraggingDial}
              onDraggingChange={setIsDraggingDial}
              onUpdatePoint={updateDialFromClientPoint}
            />
            <span className="text-[11px] text-stone-500 dark:text-amber-300/70">
              拖动或点击表盘刻度可调节 1 ~ 60 分钟
            </span>
          </div>

          <div className="flex-1 w-full max-w-sm space-y-4">
            <div className="p-4 rounded-2xl guild-subpanel border text-center space-y-1.5">
              <div className="text-xs font-bold text-stone-500 dark:text-amber-300/75 uppercase tracking-wider">
                计划休息时长
              </div>
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setRestDurationMinutes((prev) => Math.max(1, prev - 1))}
                  className="w-9 h-9 rounded-xl bg-amber-900/10 dark:bg-white/10 hover:bg-amber-900/20 text-lg font-extrabold cursor-pointer"
                >
                  -
                </button>
                <div className="text-3xl sm:text-4xl font-mono font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums min-w-[110px]">
                  {restDurationMinutes}
                  <span className="text-base font-bold ml-1">分钟</span>
                </div>
                <button
                  type="button"
                  onClick={() => setRestDurationMinutes((prev) => Math.min(60, prev + 1))}
                  className="w-9 h-9 rounded-xl bg-amber-900/10 dark:bg-white/10 hover:bg-amber-900/20 text-lg font-extrabold cursor-pointer"
                >
                  +
                </button>
              </div>
              <div className="text-xs font-mono text-stone-600 dark:text-stone-300">
                {(() => {
                  const nowStr = formatTimeHHMM(new Date());
                  const endStr = addMinutesToTimeHHMM(nowStr, restDurationMinutes);
                  return `预计时段：${nowStr} ~ ${endStr}`;
                })()}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-bold text-stone-600 dark:text-amber-200/80">
                快捷刻度预设：
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[3, 5, 10, 15, 20, 30].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setRestDurationMinutes(preset)}
                    className={`py-2 px-2 rounded-xl border text-xs sm:text-sm font-mono font-bold transition-all cursor-pointer ${
                      restDurationMinutes === preset
                        ? 'bg-emerald-600 text-white border-emerald-500 shadow-sm'
                        : 'bg-white/75 dark:bg-black/25 text-stone-700 dark:text-amber-100 border-amber-800/20 hover:border-emerald-500'
                    }`}
                  >
                    {preset}m{preset === 5 ? ' (默认)' : ''}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onStartCountdown(restDurationMinutes)}
                className="flex-1 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm sm:text-base font-extrabold flex items-center justify-center gap-2 shadow-md cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>开始 {restDurationMinutes} 分钟倒计时</span>
              </button>
              <button
                type="button"
                onClick={onSkip}
                className="py-3 px-4 rounded-xl bg-black/5 dark:bg-white/10 hover:bg-black/10 text-stone-700 dark:text-amber-200 text-xs sm:text-sm font-bold cursor-pointer"
              >
                跳过
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

function useLocalRemainingSeconds(targetEndMs: number | null): number {
  const [rem, setRem] = useState<number>(() =>
    targetEndMs !== null ? Math.max(0, Math.ceil((targetEndMs - Date.now()) / 1000)) : 0
  );

  useEffect(() => {
    if (targetEndMs === null) {
      setRem(0);
      return;
    }
    const tick = () => {
      const next = Math.max(0, Math.ceil((targetEndMs - Date.now()) / 1000));
      setRem((prev) => (prev === next ? prev : next));
    };
    tick();
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [targetEndMs]);

  return rem;
}

export const RestHudPill: React.FC<{
  targetEndMs: number;
  onClick: () => void;
}> = ({ targetEndMs, onClick }) => {
  const remSec = useLocalRemainingSeconds(targetEndMs);
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-1.5 px-2 sm:px-2.5 xl:px-3 py-1.5 min-h-[36px] rounded-xl bg-emerald-600/90 hover:bg-emerald-500 text-white border border-emerald-300/60 text-xs sm:text-sm font-extrabold shadow-sm animate-pulse cursor-pointer whitespace-nowrap"
      title="点击回到事后休息倒计时表盘"
    >
      <Coffee className="w-4 h-4" />
      <span className="font-mono">
        {String(Math.floor(remSec / 60)).padStart(2, '0')}:
        {String(remSec % 60).padStart(2, '0')}
      </span>
    </button>
  );
};

interface RestCountdownPanelProps {
  restStartTimeStr: string;
  restDurationMinutes: number;
  restTargetEndMs: number | null;
  taskTitle: string;
  onFinishEarly: () => void;
  onExtend: (extraMinutes: number) => void;
  onCancel: () => void;
}

export const RestCountdownPanel: React.FC<RestCountdownPanelProps> = ({
  restStartTimeStr,
  restDurationMinutes,
  restTargetEndMs,
  taskTitle,
  onFinishEarly,
  onExtend,
  onCancel,
}) => {
  const restRemainingSeconds = useLocalRemainingSeconds(restTargetEndMs);
  const totalSec = Math.max(1, restDurationMinutes * 60);
  const fraction = Math.min(1, Math.max(0, restRemainingSeconds / totalSec));
  const radius = 86;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - fraction);
  const mm = String(Math.floor(restRemainingSeconds / 60)).padStart(2, '0');
  const ss = String(restRemainingSeconds % 60).padStart(2, '0');

  return (
    <div className="space-y-5">
      <div className="p-6 rounded-2xl guild-card border-2 border-emerald-500/45 flex flex-col items-center text-center space-y-5">
        <div className="flex items-center gap-2 flex-wrap justify-center">
          <span className="px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35 text-xs font-extrabold flex items-center gap-1.5">
            <Timer className="w-3.5 h-3.5" />
            <span>茶歇倒计时进行中</span>
          </span>
          <span className="px-3 py-1 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-200 border border-amber-500/30 text-xs font-mono font-bold">
            时段 {restStartTimeStr} ~ {addMinutesToTimeHHMM(restStartTimeStr, restDurationMinutes)}（
            {restDurationMinutes} 分钟）
          </span>
        </div>

        <div className="relative w-52 h-52 flex items-center justify-center">
          <svg viewBox="0 0 210 210" className="w-full h-full -rotate-90">
            <circle
              cx={105}
              cy={105}
              r={radius}
              fill="none"
              className="stroke-amber-900/15 dark:stroke-white/10"
              strokeWidth={12}
            />
            <circle
              cx={105}
              cy={105}
              r={radius}
              fill="none"
              stroke="#10b981"
              strokeWidth={12}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              className="transition-[stroke-dashoffset] duration-300 ease-linear"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <div className="text-4xl font-mono font-extrabold text-stone-900 dark:text-amber-50 tabular-nums tracking-tight">
              {mm}:{ss}
            </div>
            <div className="text-xs text-stone-500 dark:text-amber-200/75 mt-1 font-semibold">
              《{taskTitle}》
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5 w-full max-w-lg">
          <button
            type="button"
            onClick={onFinishEarly}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold shadow-md flex items-center gap-1.5 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>结束休息并记入委托</span>
          </button>
          <button
            type="button"
            onClick={() => onExtend(5)}
            className="px-4 py-2.5 rounded-xl guild-card border text-xs sm:text-sm font-bold text-amber-800 dark:text-amber-200 hover:border-emerald-500 flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>+5 分钟</span>
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2.5 rounded-xl bg-rose-100/80 dark:bg-rose-950/60 hover:bg-rose-200 text-rose-800 dark:text-rose-200 border border-rose-300/70 dark:border-rose-700/50 text-xs sm:text-sm font-bold cursor-pointer"
          >
            取消休息（不计入）
          </button>
        </div>
      </div>
    </div>
  );
};
