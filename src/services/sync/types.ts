import { DailyLog, TaskItem } from '../../types';

export const GIST_DATA_FILENAME = 'media-tracker-data.json';
export const SHARD_SUMMARY_FILENAME = '00-summary.md';
export const SHARD_META_FILENAME = 'meta.json';
export const SHARD_TASKS_FILENAME = 'tasks.json';

export interface DriveSyncPayload {
  version: number;
  appName: string;
  updatedAt: string;
  tasks: TaskItem[];
  logs: DailyLog[];
  ganttGroupOrder?: string[];
}

export interface GistUser {
  uid: string;
  login: string;
  displayName: string;
  photoURL: string | null;
  htmlUrl: string;
}

export interface GistFileInfo {
  id: string;
  description: string;
  updatedAt: string;
  htmlUrl: string;
  payload: DriveSyncPayload | null;
  shardCount?: number;
  isEncrypted?: boolean;
  needsShardMigration?: boolean;
  needsEncryptionMigration?: boolean;
}

export type GistErrorCode =
  | 'E2EE_PASSPHRASE_REQUIRED'
  | 'E2EE_WRONG_PASSPHRASE'
  | 'E2EE_UNSUPPORTED'
  | 'API_ERROR';

export class GistSyncError extends Error {
  code: GistErrorCode;

  constructor(message: string, code: GistErrorCode = 'API_ERROR') {
    super(message);
    this.name = 'GistSyncError';
    this.code = code;
  }
}

export interface SyncConflictItem {
  id: string;
  kind: 'task' | 'log';
  title: string;
  detail: string;
}

export interface MergeAnalysisResult {
  status: 'identical' | 'local-ahead' | 'cloud-ahead' | 'auto-merged' | 'conflict';
  mergedPayload: DriveSyncPayload;
  conflicts: SyncConflictItem[];
  summary: {
    addedTasksFromCloud: number;
    updatedTasksFromCloud: number;
    addedLogsFromCloud: number;
    mergedLogsCount: number;
  };
}

export interface EncryptedShardEnvelope {
  __e2ee: 1;
  alg: string;
  iter: number;
  salt: string;
  iv: string;
  ct: string;
}
