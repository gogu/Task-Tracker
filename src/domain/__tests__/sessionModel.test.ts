import { describe, it, expect } from 'vitest';
import { DailyLog, WorkSession } from '../../types';
import {
  aggregateLogFromSessions,
  createWorkSessionEntry,
  normalizeWorkSessions,
  recalcTaskMetricsFromLogs,
} from '../sessionModel';

describe('sessionModel', () => {
  it('aggregates progressType with priority completed > progress > rest and rounds hours to 1 decimal', () => {
    const sessions: WorkSession[] = [
      {
        id: 'ws-1',
        startTime: '09:00',
        endTime: '09:30',
        hours: 0.55,
        note: '热身',
        progressType: 'rest',
        recordedAt: '2026-11-30T09:30:00.000Z',
      },
      {
        id: 'ws-2',
        startTime: '10:00',
        endTime: '11:00',
        hours: 1.0,
        note: '推进第2章',
        progressType: 'progress',
        recordedAt: '2026-11-30T11:00:00.000Z',
      },
      {
        id: 'ws-3',
        startTime: '14:00',
        endTime: '14:40',
        hours: 0.67,
        note: '  通关终章  ',
        progressType: 'completed',
        recordedAt: '2026-11-30T14:40:00.000Z',
      },
    ];

    const log = aggregateLogFromSessions(
      {
        id: 'log-1',
        taskId: 'task-1',
        date: '2026-11-30',
        createdAt: '2026-11-30T09:30:00.000Z',
      },
      sessions
    );

    expect(log.progressType).toBe('completed');
    expect(log.hours).toBe(2.2); // 0.55 + 1.0 + 0.67 = 2.22 -> 2.2
    expect(log.note).toBe('热身 ｜ 推进第2章 ｜ 通关终章');
    expect(log.isBackfill).toBeUndefined();
  });

  it('sets isBackfill true only when ALL sessions are backfill', () => {
    const base = {
      id: 'log-2',
      taskId: 'task-1',
      date: '2026-11-29',
      createdAt: '2026-11-30T10:00:00.000Z',
    };

    const allBackfill = aggregateLogFromSessions(base, [
      {
        id: 'ws-a',
        startTime: '10:00',
        endTime: '11:00',
        hours: 1,
        progressType: 'progress',
        isBackfill: true,
        recordedAt: '2026-11-30T10:00:00.000Z',
      },
      {
        id: 'ws-b',
        startTime: '11:00',
        endTime: '12:00',
        hours: 1,
        progressType: 'progress',
        isBackfill: true,
        recordedAt: '2026-11-30T11:00:00.000Z',
      },
    ]);
    expect(allBackfill.isBackfill).toBe(true);

    const mixed = aggregateLogFromSessions(base, [
      {
        id: 'ws-a',
        startTime: '10:00',
        endTime: '11:00',
        hours: 1,
        progressType: 'progress',
        isBackfill: true,
        recordedAt: '2026-11-30T10:00:00.000Z',
      },
      {
        id: 'ws-b',
        startTime: '11:00',
        endTime: '12:00',
        hours: 1,
        progressType: 'progress',
        isBackfill: false,
        recordedAt: '2026-11-30T11:00:00.000Z',
      },
    ]);
    expect(mixed.isBackfill).toBeUndefined();
  });

  it('deduplicates rest sessions across workSessions and extraUnlinkedRests', () => {
    const rest1 = {
      id: 'rest-1',
      sessionId: 'ws-1',
      startTime: '11:00',
      endTime: '11:05',
      durationMinutes: 5,
      recordedAt: '2026-11-30T11:05:00.000Z',
    };
    const rest2 = {
      id: 'rest-2',
      startTime: '15:00',
      endTime: '15:10',
      durationMinutes: 10,
      recordedAt: '2026-11-30T15:10:00.000Z',
    };

    const log = aggregateLogFromSessions(
      {
        id: 'log-r',
        taskId: 'task-1',
        date: '2026-11-30',
        createdAt: '2026-11-30T10:00:00.000Z',
      },
      [
        {
          id: 'ws-1',
          startTime: '10:00',
          endTime: '11:00',
          hours: 1,
          progressType: 'progress',
          restSessions: [rest1],
          totalRestMinutes: 5,
          recordedAt: '2026-11-30T11:00:00.000Z',
        },
      ],
      { extraUnlinkedRests: [rest1, rest2] }
    );

    expect(log.restSessions).toHaveLength(2);
    expect(log.totalRestMinutes).toBe(15);
  });

  it('normalizes legacy logs without workSessions in both estimated and deterministic-zero modes', () => {
    const legacyLog: DailyLog = {
      id: 'legacy-1',
      taskId: 'task-1',
      date: '2026-11-20',
      progressType: 'progress',
      hours: 1.25,
      note: '旧版日志',
      restSessions: [
        {
          id: 'r-legacy',
          startTime: '12:00',
          endTime: '12:05',
          durationMinutes: 5,
          recordedAt: '2026-11-20T12:05:00.000Z',
        },
      ],
      createdAt: '2026-11-20T12:00:00.000Z',
    };

    const detSessions = normalizeWorkSessions(legacyLog, {
      legacyFallbackMode: 'deterministic-zero',
    });
    expect(detSessions).toHaveLength(1);
    expect(detSessions[0]).toMatchObject({
      id: 'ws-init-legacy-1',
      startTime: '00:00',
      endTime: '00:00',
      hours: 1.25,
      note: '旧版日志',
      progressType: 'progress',
      totalRestMinutes: 5,
    });
    expect(detSessions[0].restSessions?.[0].sessionId).toBe('ws-init-legacy-1');

    const estSessions = normalizeWorkSessions(legacyLog, { legacyFallbackMode: 'estimated' });
    expect(estSessions).toHaveLength(1);
    expect(estSessions[0].id).toBe('ws-init-legacy-1');
    expect(estSessions[0].hours).toBe(1.3);
    expect(estSessions[0].startTime).toMatch(/^\d{2}:\d{2}$/);
    expect(estSessions[0].endTime).toMatch(/^\d{2}:\d{2}$/);
    expect(estSessions[0].totalRestMinutes).toBe(5);
  });

  it('calculates totalHours and totalRestMinutes from task logs including NaN/missing guards', () => {
    const metrics = recalcTaskMetricsFromLogs([
      {
        id: 'l1',
        taskId: 't1',
        date: '2026-11-28',
        progressType: 'progress',
        hours: 1.35,
        totalRestMinutes: 10,
        createdAt: '2026-11-28T10:00:00.000Z',
      },
      {
        id: 'l2',
        taskId: 't1',
        date: '2026-11-29',
        progressType: 'rest',
        hours: Number.NaN,
        restSessions: [
          {
            id: 'r1',
            startTime: '10:00',
            endTime: '10:07',
            durationMinutes: 7,
            recordedAt: '2026-11-29T10:07:00.000Z',
          },
        ],
        createdAt: '2026-11-29T10:00:00.000Z',
      },
    ]);

    expect(metrics).toEqual({ totalHours: 1.4, totalRestMinutes: 17 });
  });

  it('creates a work session entry with linked rest session', () => {
    const fixedNow = new Date(2026, 10, 30, 14, 30, 0);
    const entry = createWorkSessionEntry(
      1.5,
      '  打磨模块  ',
      'progress',
      10,
      undefined,
      undefined,
      false,
      fixedNow
    );
    expect(entry.startTime).toBe('13:00');
    expect(entry.endTime).toBe('14:30');
    expect(entry.hours).toBe(1.5);
    expect(entry.note).toBe('打磨模块');
    expect(entry.totalRestMinutes).toBe(10);
    expect(entry.restSessions?.[0]).toMatchObject({
      sessionId: entry.id,
      startTime: '14:30',
      endTime: '14:40',
      durationMinutes: 10,
    });
  });
});
