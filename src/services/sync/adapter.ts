import type { DriveSyncPayload, GistErrorCode, GistUser } from './types';

export type CloudSyncStatus = 'idle' | 'syncing' | 'success' | 'error' | 'conflict';

/**
 * Extensible cloud sync adapter contract so future providers (e.g. WebDAV, S3)
 * can implement the same UI/context lifecycle as GitHub Gist.
 */
export interface CloudSyncAdapter {
  user: GistUser | null;
  autoSyncEnabled: boolean;
  setAutoSyncEnabled: (enabled: boolean) => void;
  pendingConflictCount: number;
  isLoggingIn: boolean;
  isSyncing: boolean;
  lastSyncTime: string | null;
  syncStatus: CloudSyncStatus;
  hasUnsyncedDriveChanges: boolean;
  syncErrorMessage: string | null;
  syncErrorCode: GistErrorCode | null;
  syncNow: (options?: { silent?: boolean }) => Promise<boolean>;
  forcePush: (skipConfirm?: boolean) => Promise<boolean>;
  forcePull: (skipConfirm?: boolean) => Promise<boolean>;
  disconnect: () => Promise<void>;
  buildSnapshot?: () => DriveSyncPayload;
}
