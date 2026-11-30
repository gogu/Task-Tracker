import { describe, it, expect } from 'vitest';
import { DailyLog, TaskItem } from '../../types';
import {
  buildSyncPayload,
  computeContentHash,
  decryptEnvelope,
  encryptShardText,
  GistSyncError,
  mergeSyncPayloads,
} from '../githubGist';

const makeTask = (overrides: Partial<TaskItem> = {}): TaskItem => ({
  id: 'task-1',
  title: '艾尔登法环',
  tags: ['游戏', 'RPG'],
  status: 'in_progress',
  order: 1000,
  startDate: '2026-11-01',
  completedDate: null,
  createdAt: '2026-11-01T10:00:00.000Z',
  updatedAt: '2026-11-01T10:00:00.000Z',
  ...overrides,
});

const makeLog = (overrides: Partial<DailyLog> = {}): DailyLog => ({
  id: 'log-1',
  taskId: 'task-1',
  date: '2026-11-10',
  progressType: 'progress',
  hours: 2,
  note: '推进王城',
  workSessions: [
    {
      id: 'ws-1',
      startTime: '19:00',
      endTime: '21:00',
      hours: 2,
      note: '推进王城',
      progressType: 'progress',
      recordedAt: '2026-11-10T21:00:00.000Z',
    },
  ],
  createdAt: '2026-11-10T21:00:00.000Z',
  ...overrides,
});

describe('githubGist sync & E2EE', () => {
  it('computes identical content hash regardless of logs ordering or timestamps', () => {
    const t1 = makeTask({ id: 't1' });
    const l1 = makeLog({ id: 'l1', taskId: 't1', date: '2026-11-01' });
    const l2 = makeLog({ id: 'l2', taskId: 't1', date: '2026-11-02' });

    const h1 = computeContentHash({ tasks: [t1], logs: [l1, l2], ganttGroupOrder: ['游戏'] });
    const h2 = computeContentHash({ tasks: [t1], logs: [l2, l1], ganttGroupOrder: ['游戏'] });
    const h3 = computeContentHash({ tasks: [t1], logs: [l1, l2], ganttGroupOrder: ['书籍'] });

    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
  });

  it('detects identical, local-ahead, and cloud-ahead states', () => {
    const baseTask = makeTask();
    const baseLog = makeLog();
    const base = buildSyncPayload({
      tasks: [baseTask],
      logs: [baseLog],
      ganttGroupOrder: ['游戏'],
    });

    const identical = mergeSyncPayloads(base, base, buildSyncPayload({
      tasks: [baseTask],
      logs: [baseLog],
      ganttGroupOrder: ['游戏'],
    }));
    expect(identical.status).toBe('identical');

    const localEdited = buildSyncPayload({
      tasks: [baseTask, makeTask({ id: 'task-2', title: '新任务' })],
      logs: [baseLog],
      ganttGroupOrder: ['游戏'],
    });
    expect(mergeSyncPayloads(base, localEdited, base).status).toBe('local-ahead');
    expect(mergeSyncPayloads(base, base, localEdited).status).toBe('cloud-ahead');
  });

  it('auto-merges disjoint task edits and disjoint same-day workSessions cleanly', () => {
    const t1 = makeTask({ id: 't1', title: '任务A' });
    const sharedLog = makeLog({ id: 'l1', taskId: 't1', date: '2026-11-10' });

    const base = buildSyncPayload({ tasks: [t1], logs: [sharedLog], ganttGroupOrder: ['游戏'] });

    const localSession = {
      id: 'ws-local',
      startTime: '09:00',
      endTime: '10:00',
      hours: 1,
      note: '本地追加',
      progressType: 'progress' as const,
      recordedAt: '2026-11-10T10:00:00.000Z',
    };
    const cloudSession = {
      id: 'ws-cloud',
      startTime: '22:00',
      endTime: '22:30',
      hours: 0.5,
      note: '云端追加',
      progressType: 'progress' as const,
      recordedAt: '2026-11-10T22:30:00.000Z',
    };

    const local = buildSyncPayload({
      tasks: [t1, makeTask({ id: 't-local', title: '本地新增' })],
      logs: [
        makeLog({
          ...sharedLog,
          hours: 3,
          workSessions: [...(sharedLog.workSessions ?? []), localSession],
        }),
      ],
      ganttGroupOrder: ['游戏'],
    });

    const cloud = buildSyncPayload({
      tasks: [t1, makeTask({ id: 't-cloud', title: '云端新增' })],
      logs: [
        makeLog({
          ...sharedLog,
          hours: 2.5,
          workSessions: [...(sharedLog.workSessions ?? []), cloudSession],
        }),
      ],
      ganttGroupOrder: ['游戏'],
    });

    const result = mergeSyncPayloads(base, local, cloud);
    expect(result.status).toBe('auto-merged');
    expect(result.conflicts).toHaveLength(0);
    expect(result.mergedPayload.tasks.map((t) => t.id).sort()).toEqual(['t-cloud', 't-local', 't1']);

    const mergedDayLog = result.mergedPayload.logs.find((l) => l.taskId === 't1' && l.date === '2026-11-10');
    expect(mergedDayLog?.workSessions?.map((s) => s.id).sort()).toEqual([
      'ws-1',
      'ws-cloud',
      'ws-local',
    ]);
    expect(mergedDayLog?.hours).toBe(3.5);
  });

  it('flags conflict when same task core fields are modified differently on both sides', () => {
    const t1 = makeTask({ id: 't1', title: '原标题', updatedAt: '2026-11-01T10:00:00.000Z' });
    const base = buildSyncPayload({ tasks: [t1], logs: [] });
    const local = buildSyncPayload({
      tasks: [{ ...t1, title: '本地标题', updatedAt: '2026-11-02T10:00:00.000Z' }],
      logs: [],
    });
    const cloud = buildSyncPayload({
      tasks: [{ ...t1, title: '云端标题', updatedAt: '2026-11-03T10:00:00.000Z' }],
      logs: [],
    });

    const res = mergeSyncPayloads(base, local, cloud);
    expect(res.status).toBe('conflict');
    expect(res.conflicts.some((c) => c.kind === 'task' && c.id === 't1')).toBe(true);
  });

  it('encrypts and decrypts E2EE shard text via Web Crypto and rejects wrong passphrase', async () => {
    const plain = JSON.stringify({ tasks: [makeTask()], hello: '公会委托账本' });
    const saltBytes = new Uint8Array(16).fill(7);
    const saltB64 = Buffer.from(saltBytes).toString('base64');

    const cipherJson = await encryptShardText(plain, 'correct-secret-123', saltB64);
    const envelope = JSON.parse(cipherJson);
    expect(envelope.__e2ee).toBe(1);
    expect(envelope.alg).toBe('PBKDF2-SHA256-AES256-GCM');

    const decrypted = await decryptEnvelope(envelope, 'correct-secret-123');
    expect(decrypted).toBe(plain);

    await expect(decryptEnvelope(envelope, 'wrong-secret')).rejects.toThrowError(GistSyncError);
    try {
      await decryptEnvelope(envelope, 'wrong-secret');
    } catch (err) {
      expect((err as GistSyncError).code).toBe('E2EE_WRONG_PASSPHRASE');
    }
  });
});
