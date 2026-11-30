import { DailyLog, TaskItem } from '../../types';
import { DriveSyncPayload } from './types';

/**
 * Builds the on-disk / on-cloud sync payload. Shared by GitHub Gist,
 * local folder sync and JSON export so every copy has the same structure.
 */
export function buildSyncPayload(data: {
  tasks: TaskItem[];
  logs: DailyLog[];
  ganttGroupOrder?: string[];
}): DriveSyncPayload {
  return {
    version: 1,
    appName: '个人数字媒体与任务时序跟踪系统',
    updatedAt: new Date().toISOString(),
    tasks: data.tasks,
    logs: data.logs,
    ganttGroupOrder: data.ganttGroupOrder,
  };
}

/**
 * Formats an array of records with one compact JSON item per line
 * so large task/log lists remain valid JSON without inflating line count.
 */
export function formatRecordArray(items: unknown[]): string {
  if (items.length === 0) return '[]';
  const lines = items.map((item) => `    ${JSON.stringify(item)}`);
  return `[\n${lines.join(',\n')}\n  ]`;
}

/**
 * Serializes a full DriveSyncPayload as standard JSON where each TaskItem
 * and DailyLog occupies a single line.
 */
export function formatCompactJsonPayload(payload: DriveSyncPayload): string {
  const fields: string[] = [
    `  "version": ${JSON.stringify(payload.version)}`,
    `  "appName": ${JSON.stringify(payload.appName)}`,
    `  "updatedAt": ${JSON.stringify(payload.updatedAt)}`,
    `  "tasks": ${formatRecordArray(payload.tasks)}`,
    `  "logs": ${formatRecordArray(payload.logs)}`,
  ];
  if (payload.ganttGroupOrder !== undefined) {
    fields.push(`  "ganttGroupOrder": ${JSON.stringify(payload.ganttGroupOrder)}`);
  }
  return `{\n${fields.join(',\n')}\n}`;
}

export function sortLogsDeterministically(logs: DailyLog[]): DailyLog[] {
  return [...logs].sort(
    (a, b) =>
      (a.date || '').localeCompare(b.date || '') ||
      a.taskId.localeCompare(b.taskId) ||
      a.id.localeCompare(b.id)
  );
}

export function quickStringHash(str: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c64e6d;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

/**
 * Fast deterministic hash for comparing task/log/order content
 * to detect unsynced local modifications compared to cloud state.
 */
export function computeContentHash(data: {
  tasks: TaskItem[];
  logs: DailyLog[];
  ganttGroupOrder?: string[];
}): string {
  const str = JSON.stringify({
    tasks: data.tasks,
    logs: sortLogsDeterministically(data.logs),
    ganttGroupOrder: data.ganttGroupOrder ?? [],
  });
  return quickStringHash(str);
}
