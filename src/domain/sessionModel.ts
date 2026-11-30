import { DailyLog, ProgressType, RestSession, WorkSession } from '../types';
import { addMinutesToTimeHHMM, computeWorkSessionFromNow } from '../utils/timeDistribution';

export function recalcTaskMetricsFromLogs(taskLogs: DailyLog[]): {
  totalHours: number;
  totalRestMinutes: number;
} {
  const totalHours =
    Math.round(
      taskLogs.reduce(
        (sum, l) => sum + (typeof l.hours === 'number' && !isNaN(l.hours) ? l.hours : 0),
        0
      ) * 10
    ) / 10;
  const totalRestMinutes = taskLogs.reduce((sum, l) => {
    if (typeof l.totalRestMinutes === 'number' && !isNaN(l.totalRestMinutes)) {
      return sum + l.totalRestMinutes;
    }
    if (Array.isArray(l.restSessions)) {
      return sum + l.restSessions.reduce((s, r) => s + r.durationMinutes, 0);
    }
    return sum;
  }, 0);
  return { totalHours, totalRestMinutes };
}

/**
 * Normalizes an explicit non-empty `log.workSessions` array and attaches any
 * log-level `restSessions` without duplicating IDs.
 */
export function normalizeExistingWorkSessions(log: DailyLog): WorkSession[] {
  const flatRests = Array.isArray(log.restSessions) ? log.restSessions : [];
  if (!Array.isArray(log.workSessions) || log.workSessions.length === 0) {
    return [];
  }

  const ownedElsewhere = new Set<string>();
  log.workSessions.forEach((ws) => {
    (ws.restSessions || []).forEach((rs) => ownedElsewhere.add(rs.id));
  });
  flatRests.forEach((rs) => {
    if (rs.sessionId) ownedElsewhere.add(rs.id);
  });

  const isSingle = log.workSessions.length === 1;
  return log.workSessions.map((ws, idx) => {
    const merged = new Map<string, RestSession>();
    (ws.restSessions || []).forEach((rs) => merged.set(rs.id, { ...rs, sessionId: ws.id }));
    flatRests.forEach((rs) => {
      if (rs.sessionId === ws.id) {
        merged.set(rs.id, { ...rs, sessionId: ws.id });
      } else if (idx === 0 && !rs.sessionId && !ownedElsewhere.has(rs.id)) {
        merged.set(rs.id, { ...rs, sessionId: ws.id });
      }
    });
    const restSessions = Array.from(merged.values());
    return {
      ...ws,
      note: ws.note !== undefined ? ws.note : isSingle ? log.note : undefined,
      progressType: ws.progressType ?? (isSingle ? log.progressType : 'progress'),
      isBackfill: ws.isBackfill ?? (isSingle ? log.isBackfill : undefined),
      restSessions: restSessions.length > 0 ? restSessions : undefined,
      totalRestMinutes: restSessions.reduce((s, r) => s + r.durationMinutes, 0) || undefined,
    };
  });
}

export function normalizeWorkSessions(
  log: DailyLog,
  options: { legacyFallbackMode?: 'estimated' | 'deterministic-zero' } = {}
): WorkSession[] {
  if (Array.isArray(log.workSessions) && log.workSessions.length > 0) {
    return normalizeExistingWorkSessions(log);
  }

  const flatRests = Array.isArray(log.restSessions) ? log.restSessions : [];
  const wsId = 'ws-init-' + log.id;
  const attachedRests = flatRests.map((rs) => ({ ...rs, sessionId: wsId }));
  const totalRestMinutes = attachedRests.reduce((s, r) => s + r.durationMinutes, 0);
  const mode = options.legacyFallbackMode ?? 'estimated';

  if (mode === 'deterministic-zero') {
    const prevHours =
      typeof log.hours === 'number' && !isNaN(log.hours) ? Math.round(log.hours * 100) / 100 : 0;
    return [
      {
        id: wsId,
        startTime: '00:00',
        endTime: '00:00',
        hours: prevHours,
        note: log.note,
        progressType: log.progressType,
        isBackfill: log.isBackfill || undefined,
        restSessions: attachedRests.length > 0 ? attachedRests : undefined,
        totalRestMinutes: totalRestMinutes > 0 ? totalRestMinutes : undefined,
        recordedAt: log.createdAt || new Date().toISOString(),
      },
    ];
  }

  const prevHours =
    typeof log.hours === 'number' && !isNaN(log.hours) ? Math.round(log.hours * 10) / 10 : 0;
  const created = log.createdAt ? new Date(log.createdAt) : new Date();
  const calc = computeWorkSessionFromNow(prevHours > 0 ? prevHours : 0.1, created);

  return [
    {
      id: wsId,
      startTime: prevHours > 0 ? calc.startTime : calc.endTime,
      endTime: calc.endTime,
      hours: prevHours,
      note: log.note,
      progressType: log.progressType,
      isBackfill: log.isBackfill || undefined,
      restSessions: attachedRests.length > 0 ? attachedRests : undefined,
      totalRestMinutes: totalRestMinutes > 0 ? totalRestMinutes : undefined,
      recordedAt: log.createdAt || created.toISOString(),
    },
  ];
}

export function aggregateLogFromSessions(
  base: Omit<
    DailyLog,
    'progressType' | 'hours' | 'note' | 'isBackfill' | 'workSessions' | 'restSessions' | 'totalRestMinutes'
  >,
  sessions: WorkSession[],
  options: {
    extraUnlinkedRests?: RestSession[];
    sortByRecordedAt?: boolean;
    preserveZeroHours?: boolean;
  } = {}
): DailyLog {
  const { extraUnlinkedRests = [], sortByRecordedAt = false, preserveZeroHours = false } = options;
  const orderedSessions = sortByRecordedAt
    ? [...sessions].sort((a, b) => (a.recordedAt || '').localeCompare(b.recordedAt || ''))
    : sessions;

  const rawHoursSum = orderedSessions.reduce(
    (s, ws) => s + (typeof ws.hours === 'number' && !isNaN(ws.hours) ? ws.hours : 0),
    0
  );
  const roundedHours = Math.round(rawHoursSum * 10) / 10;
  const hasExplicitHours = orderedSessions.some(
    (ws) => typeof ws.hours === 'number' && !isNaN(ws.hours) && ws.hours > 0
  );
  const allBackfill =
    orderedSessions.length > 0 && orderedSessions.every((ws) => Boolean(ws.isBackfill));

  const noteParts = orderedSessions.map((ws) => ws.note?.trim()).filter(Boolean) as string[];
  const mergedNote = noteParts.length > 0 ? noteParts.join(' ｜ ') : undefined;

  let aggProgress: ProgressType = 'rest';
  if (orderedSessions.some((ws) => ws.progressType === 'completed')) {
    aggProgress = 'completed';
  } else if (orderedSessions.some((ws) => (ws.progressType ?? 'progress') === 'progress')) {
    aggProgress = 'progress';
  }

  const restMap = new Map<string, RestSession>();
  orderedSessions.forEach((ws) => {
    (ws.restSessions || []).forEach((rs) => restMap.set(rs.id, rs));
  });
  extraUnlinkedRests.forEach((rs) => {
    if (!restMap.has(rs.id)) restMap.set(rs.id, rs);
  });
  const allRests = Array.from(restMap.values());
  const totalRestMinutes = allRests.reduce((s, r) => s + r.durationMinutes, 0);

  return {
    ...base,
    progressType: aggProgress,
    hours: hasExplicitHours ? roundedHours : preserveZeroHours ? 0 : undefined,
    note: mergedNote,
    isBackfill: allBackfill ? true : undefined,
    workSessions: orderedSessions,
    restSessions: allRests.length > 0 ? allRests : undefined,
    totalRestMinutes: totalRestMinutes > 0 ? totalRestMinutes : undefined,
  };
}

export function createWorkSessionEntry(
  hoursVal: number | undefined,
  noteVal: string | undefined,
  progressType: ProgressType,
  restMinutesVal: number | undefined,
  sessionStartTime?: string,
  sessionEndTime?: string,
  isBackfill?: boolean,
  now: Date = new Date()
): WorkSession {
  const safeHours =
    typeof hoursVal === 'number' && !isNaN(hoursVal) && hoursVal >= 0
      ? Math.round(hoursVal * 100) / 100
      : 0;
  const calc = computeWorkSessionFromNow(safeHours > 0 ? safeHours : 0.1, now);
  const resolvedStartTime = sessionStartTime || (safeHours > 0 ? calc.startTime : calc.endTime);
  const resolvedEndTime = sessionEndTime || calc.endTime;
  const ts = now.getTime();
  const wsId = 'ws-' + ts + '-' + Math.random().toString(36).substring(2, 6);

  const parsedRest =
    typeof restMinutesVal === 'number' && !isNaN(restMinutesVal) && restMinutesVal > 0
      ? Math.round(restMinutesVal)
      : 0;
  const restSessions: RestSession[] | undefined =
    parsedRest > 0
      ? [
          {
            id: 'rest-' + ts + '-' + Math.random().toString(36).substring(2, 6),
            sessionId: wsId,
            startTime: resolvedEndTime,
            endTime: addMinutesToTimeHHMM(resolvedEndTime, parsedRest),
            durationMinutes: parsedRest,
            recordedAt: now.toISOString(),
          },
        ]
      : undefined;

  return {
    id: wsId,
    startTime: resolvedStartTime,
    endTime: resolvedEndTime,
    hours: safeHours,
    note: noteVal?.trim() || undefined,
    progressType,
    isBackfill: isBackfill ? true : undefined,
    restSessions,
    totalRestMinutes: parsedRest > 0 ? parsedRest : undefined,
    recordedAt: now.toISOString(),
  };
}
