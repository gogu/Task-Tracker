import React from 'react';
import { PictureInPicture2 } from 'lucide-react';
import { formatCountdownMMSS } from './pomodoroAudio';
import { usePomodoroControl, usePomodoroTick } from './PomodoroContext';

interface PomodoroHudPillProps {
  todayStr: string;
  isPomodoroViewActive: boolean;
  onOpenPomodoro: () => void;
}

/**
 * Isolated HUD pill subscribing to PomodoroTickContext so 1s countdown updates
 * never re-render the rest of the HUD bar or stage.
 */
export const PomodoroHudPill: React.FC<PomodoroHudPillProps> = ({
  todayStr,
  isPomodoroViewActive,
  onOpenPomodoro,
}) => {
  const { phase, runState, dailyStats, isPipOpen, togglePip } = usePomodoroControl();
  const { remainingSeconds } = usePomodoroTick();

  if (runState !== 'idle' && !isPomodoroViewActive) {
    return (
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onOpenPomodoro}
          className={`flex items-center gap-1.5 px-2 sm:px-2.5 xl:px-3 py-1.5 min-h-[36px] rounded-xl text-white border text-xs sm:text-sm font-extrabold shadow-sm cursor-pointer transition-colors whitespace-nowrap ${
            phase === 'focus'
              ? runState === 'running'
                ? 'bg-rose-600/95 hover:bg-rose-500 border-rose-300/70 animate-pulse'
                : 'bg-amber-700/90 hover:bg-amber-600 border-amber-300/60'
              : runState === 'running'
                ? 'bg-emerald-600/95 hover:bg-emerald-500 border-emerald-300/70 animate-pulse'
                : 'bg-teal-700/90 hover:bg-teal-600 border-teal-300/60'
          }`}
          title="点击打开番茄钟倒计时面板"
        >
          <span>{phase === 'focus' ? '🍅' : '☕'}</span>
          <span className="font-mono">{formatCountdownMMSS(remainingSeconds)}</span>
          {runState === 'paused' && (
            <span className="text-[10px] px-1 py-0.5 rounded bg-black/25">暂停</span>
          )}
        </button>
        <button
          type="button"
          onClick={togglePip}
          className={`p-2 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl border text-xs transition-colors cursor-pointer ${
            isPipOpen
              ? 'bg-amber-500/25 border-amber-300/70 text-amber-100'
              : 'bg-black/40 border-amber-600/30 text-amber-100/90 hover:bg-white/10'
          }`}
          title={isPipOpen ? '收回番茄钟置顶小窗' : '弹出番茄钟置顶小窗'}
        >
          <PictureInPicture2 className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onOpenPomodoro}
      className={`flex items-center gap-1.5 px-2 sm:px-2.5 xl:px-3 py-1.5 min-h-[36px] rounded-xl border text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
        isPomodoroViewActive
          ? 'bg-rose-600/90 text-white border-rose-300/70 shadow-sm'
          : 'bg-black/40 border-amber-600/30 text-amber-100/90 hover:bg-white/10'
      }`}
      title="打开公会番茄钟计时器"
    >
      <span>🍅</span>
      <span className="hidden xl:inline">番茄钟</span>
      {dailyStats.date === todayStr && dailyStats.count > 0 && (
        <span className="text-[11px] px-1.5 py-0.2 rounded-full bg-rose-500/25 text-rose-200 font-mono">
          ×{dailyStats.count}
        </span>
      )}
    </button>
  );
};
