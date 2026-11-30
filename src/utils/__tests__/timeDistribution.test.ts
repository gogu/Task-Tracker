import { describe, it, expect } from 'vitest';
import { DailyLog } from '../../types';
import {
  computeHourlyDistribution,
  computeTaskTimeSlotAffinity,
  extractLogWorkIntervals,
} from '../timeDistribution';

describe('timeDistribution', () => {
  it('excludes backfill sessions from hourly distribution while keeping normal sessions and rests', () => {
    const logs: DailyLog[] = [
      {
        id: 'l-backfill',
        taskId: 't1',
        date: '2026-11-29',
        progressType: 'progress',
        hours: 3,
        isBackfill: true,
        workSessions: [
          {
            id: 'ws-bf',
            startTime: '10:00',
            endTime: '13:00',
            hours: 3,
            progressType: 'progress',
            isBackfill: true,
            recordedAt: '2026-11-29T13:00:00.000Z',
          },
        ],
        createdAt: '2026-11-29T13:00:00.000Z',
      },
      {
        id: 'l-normal',
        taskId: 't1',
        date: '2026-11-30',
        progressType: 'progress',
        hours: 1,
        workSessions: [
          {
            id: 'ws-norm',
            startTime: '14:00',
            endTime: '15:00',
            hours: 1,
            progressType: 'progress',
            recordedAt: '2026-11-30T15:00:00.000Z',
          },
        ],
        restSessions: [
          {
            id: 'rs-1',
            sessionId: 'ws-norm',
            startTime: '15:00',
            endTime: '15:10',
            durationMinutes: 10,
            recordedAt: '2026-11-30T15:10:00.000Z',
          },
        ],
        totalRestMinutes: 10,
        createdAt: '2026-11-30T15:00:00.000Z',
      },
    ];

    const dist = computeHourlyDistribution(logs);
    expect(dist.totalWorkHours).toBe(1);
    expect(dist.hours[10].workHours).toBe(0);
    expect(dist.hours[14].workHours).toBe(1);
    expect(dist.hours[15].restMinutes).toBe(10);
    expect(dist.totalRestMinutes).toBe(10);
  });

  it('splits midnight-crossing intervals proportionally across hours 23 and 00', () => {
    const logs: DailyLog[] = [
      {
        id: 'l-mid',
        taskId: 't1',
        date: '2026-11-30',
        progressType: 'progress',
        hours: 1.5,
        workSessions: [
          {
            id: 'ws-mid',
            startTime: '23:30',
            endTime: '01:00',
            hours: 1.5,
            progressType: 'progress',
            recordedAt: '2026-11-30T23:59:00.000Z',
          },
        ],
        createdAt: '2026-11-30T23:59:00.000Z',
      },
    ];

    const dist = computeHourlyDistribution(logs);
    expect(dist.hours[23].workHours).toBe(0.5);
    expect(dist.hours[0].workHours).toBe(1);
    expect(dist.totalWorkHours).toBe(1.5);
  });

  it('marks explicit workSessions as isEstimated=false and legacy logs as isEstimated=true', () => {
    const explicit = extractLogWorkIntervals({
      id: 'l1',
      taskId: 't1',
      date: '2026-11-30',
      progressType: 'progress',
      hours: 1,
      workSessions: [
        {
          id: 'ws-1',
          startTime: '09:00',
          endTime: '10:00',
          hours: 1,
          progressType: 'progress',
          recordedAt: '2026-11-30T10:00:00.000Z',
        },
      ],
      createdAt: '2026-11-30T10:00:00.000Z',
    });
    expect(explicit[0].isEstimated).toBe(false);

    const legacy = extractLogWorkIntervals({
      id: 'l2',
      taskId: 't1',
      date: '2026-11-30',
      progressType: 'progress',
      hours: 2,
      createdAt: '2026-11-30T16:00:00.000Z',
    });
    expect(legacy).toHaveLength(1);
    expect(legacy[0].isEstimated).toBe(true);
    expect(legacy[0].hours).toBe(2);
  });

  it('excludes backfill logs from computeTaskTimeSlotAffinity', () => {
    const now = new Date(2026, 10, 30, 14, 30, 0);
    const backfillOnly: DailyLog[] = [
      {
        id: 'l-bf',
        taskId: 't1',
        date: '2026-11-30',
        progressType: 'progress',
        hours: 2,
        isBackfill: true,
        workSessions: [
          {
            id: 'ws-bf',
            startTime: '14:00',
            endTime: '16:00',
            hours: 2,
            progressType: 'progress',
            isBackfill: true,
            recordedAt: '2026-11-30T16:00:00.000Z',
          },
        ],
        createdAt: '2026-11-30T16:00:00.000Z',
      },
    ];

    const affinity = computeTaskTimeSlotAffinity(backfillOnly, now);
    expect(affinity.score).toBe(0);
    expect(affinity.isCurrentPeriodMatch).toBe(false);
  });
});
