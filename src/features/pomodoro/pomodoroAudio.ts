import { POMODORO_DAILY_STORAGE_KEY } from '../../constants/storageKeys';

export interface DailyPomodoroStats {
  date: string;
  count: number;
  minutes: number;
}

export function loadDailyPomodoroStats(today: string): DailyPomodoroStats {
  try {
    const raw = localStorage.getItem(POMODORO_DAILY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DailyPomodoroStats>;
      if (
        parsed.date === today &&
        typeof parsed.count === 'number' &&
        typeof parsed.minutes === 'number'
      ) {
        return {
          date: today,
          count: Math.max(0, parsed.count),
          minutes: Math.max(0, parsed.minutes),
        };
      }
    }
  } catch {
    // Ignore storage read failures
  }
  return { date: today, count: 0, minutes: 0 };
}

export function saveDailyPomodoroStats(stats: DailyPomodoroStats): void {
  try {
    localStorage.setItem(POMODORO_DAILY_STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage write failures
  }
}

export function playPomodoroChime(kind: 'focus_done' | 'break_done'): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes =
      kind === 'focus_done'
        ? [523.25, 659.25, 783.99, 1046.5]
        : [392.0, 493.88, 587.33, 783.99];
    const startAt = ctx.currentTime + 0.02;

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === 'focus_done' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, startAt + idx * 0.12);

      gain.gain.setValueAtTime(0.0001, startAt + idx * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.14, startAt + idx * 0.12 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + idx * 0.12 + 0.42);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startAt + idx * 0.12);
      osc.stop(startAt + idx * 0.12 + 0.45);
    });

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1500);
  } catch {
    // Ignore audio context errors when autoplay is restricted
  }
}

export function formatCountdownMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
