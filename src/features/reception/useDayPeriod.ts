import { useCallback, useEffect, useRef, useState } from 'react';
import { addDays, formatDate } from '../../utils/date';
import { getTimePeriodInfo, TimePeriodInfo, TimePeriodKey } from '../../utils/guildNpc';

interface DayPeriodSnapshot {
  todayStr: string;
  yesterdayStr: string;
  currentHour: number;
  periodKey: TimePeriodKey;
  periodInfo: TimePeriodInfo;
  wakeCounter: number;
}

function readSnapshot(now: Date, wakeCounter: number): DayPeriodSnapshot {
  const todayStr = formatDate(now);
  const periodInfo = getTimePeriodInfo(now);
  return {
    todayStr,
    yesterdayStr: addDays(todayStr, -1),
    currentHour: now.getHours(),
    periodKey: periodInfo.key,
    periodInfo,
    wakeCounter,
  };
}

/**
 * Low-frequency day/hour/period state hook.
 * Only triggers parent re-renders on midnight rollover, hour change, period shift,
 * or tab wake after >= 60s hidden (NOT every 15s clock minute).
 */
export function useDayPeriod() {
  const [snapshot, setSnapshot] = useState<DayPeriodSnapshot>(() =>
    readSnapshot(new Date(), 0)
  );
  const hiddenAtMsRef = useRef<number | null>(null);

  const syncIfChanged = useCallback((forceWakeIncrement: boolean = false) => {
    const now = new Date();
    setSnapshot((prev) => {
      const next = readSnapshot(now, forceWakeIncrement ? prev.wakeCounter + 1 : prev.wakeCounter);
      if (
        !forceWakeIncrement &&
        prev.todayStr === next.todayStr &&
        prev.currentHour === next.currentHour &&
        prev.periodKey === next.periodKey
      ) {
        return prev;
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const refreshOnReturn = () => {
      const hiddenAt = hiddenAtMsRef.current;
      const shouldWake = hiddenAt !== null && Date.now() - hiddenAt >= 60_000;
      hiddenAtMsRef.current = null;
      syncIfChanged(shouldWake);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        if (hiddenAtMsRef.current === null) {
          hiddenAtMsRef.current = Date.now();
        }
      } else {
        refreshOnReturn();
      }
    };

    const handleBlur = () => {
      if (hiddenAtMsRef.current === null) {
        hiddenAtMsRef.current = Date.now();
      }
    };

    const timer = window.setInterval(() => {
      syncIfChanged(false);
    }, 15_000);

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', refreshOnReturn);
    window.addEventListener('pageshow', refreshOnReturn);
    window.addEventListener('blur', handleBlur);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', refreshOnReturn);
      window.removeEventListener('pageshow', refreshOnReturn);
      window.removeEventListener('blur', handleBlur);
    };
  }, [syncIfChanged]);

  return {
    ...snapshot,
    refreshDayPeriod: () => syncIfChanged(false),
  };
}
