import React, { useEffect, useState } from 'react';
import { formatDate } from '../../utils/date';
import { getTimePeriodInfo } from '../../utils/guildNpc';

/**
 * Isolated wall-clock pill that ticks every 15s locally so the parent HUD
 * and stage never re-render when the minute changes.
 */
export const LiveClockBadge: React.FC = () => {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const update = () => setNow(new Date());
    const timer = window.setInterval(update, 15_000);
    const onVisible = () => {
      if (document.visibilityState !== 'hidden') update();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', update);
    };
  }, []);

  const periodInfo = getTimePeriodInfo(now);
  const todayStr = formatDate(now);

  return (
    <div
      className="hidden sm:flex items-center gap-1.5 px-2 xl:px-3 py-1.5 rounded-xl bg-black/45 border border-amber-500/30 text-xs sm:text-sm text-amber-100 whitespace-nowrap"
      title={`当前时间 ${periodInfo.clockText} · ${periodInfo.label}（${todayStr}）`}
    >
      <span>{periodInfo.icon}</span>
      <span className="font-mono font-bold text-amber-200">{periodInfo.clockText}</span>
      <span className="hidden xl:inline text-amber-400/50">·</span>
      <span className="hidden xl:inline text-amber-300 font-bold">{periodInfo.label}</span>
    </div>
  );
};
