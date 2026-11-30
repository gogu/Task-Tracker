import React, { createContext, ReactNode, useContext, useMemo } from 'react';
import type { GistErrorCode, GistUser } from '../services/sync/types';
import { LocalSyncInfo, useLocalSync } from '../hooks/useLocalSync';
import { useGistSync } from '../hooks/useGistSync';
import { CloudSyncAdapter, CloudSyncStatus } from '../services/sync/adapter';
import { useFeedback } from './FeedbackContext';
import { useTaskData } from './TaskDataContext';

export interface SyncContextType {
  // GitHub Gist Cloud Sync Integration
  user: GistUser | null;
  gistToken: string | null;
  gistPassphrase: string | null;
  gistHtmlUrl: string | null;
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
  driveFileId: string | null;
  connectWithGistToken: (
    token: string,
    customGistId?: string,
    passphrase?: string
  ) => Promise<boolean>;
  updateEncryptionPassphrase: (nextPassphrase: string) => Promise<boolean>;
  logoutFromGist: () => Promise<void>;
  syncWithGist: (options?: { silent?: boolean }) => Promise<boolean>;
  pushToDrive: (skipConfirm?: boolean) => Promise<boolean>;
  pullFromDrive: (skipConfirm?: boolean) => Promise<boolean>;
  cloudAdapter: CloudSyncAdapter;

  // Local folder sync
  localSync: LocalSyncInfo;
  enableLocalSync: () => Promise<boolean>;
  resumeLocalSync: () => Promise<boolean>;
  disableLocalSync: () => Promise<void>;
  writeLocalNow: () => Promise<boolean>;
  pullFromLocalFile: () => Promise<boolean>;
}

const SyncContext = createContext<SyncContextType | undefined>(undefined);

export const SyncProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const {
    tasks,
    logs,
    ganttGroupOrder,
    latestStateRef,
    applyPayload,
    pushHistory,
  } = useTaskData();
  const { requestConfirm, requestChoice, requestSyncChoice, showToast } = useFeedback();

  const gist = useGistSync({
    tasks,
    logs,
    ganttGroupOrder,
    latestStateRef,
    applyPayload,
    pushHistory,
    requestConfirm,
    requestSyncChoice,
    showToast,
  });

  const local = useLocalSync({
    tasks,
    logs,
    ganttGroupOrder,
    applyPayload,
    requestConfirm,
    requestChoice,
    showToast,
  });

  const cloudAdapter = useMemo<CloudSyncAdapter>(
    () => ({
      user: gist.user,
      autoSyncEnabled: gist.autoSyncEnabled,
      setAutoSyncEnabled: gist.setAutoSyncEnabled,
      pendingConflictCount: gist.pendingConflictCount,
      isLoggingIn: gist.isLoggingIn,
      isSyncing: gist.isSyncing,
      lastSyncTime: gist.lastSyncTime,
      syncStatus: gist.syncStatus,
      hasUnsyncedDriveChanges: gist.hasUnsyncedDriveChanges,
      syncErrorMessage: gist.syncErrorMessage,
      syncErrorCode: gist.syncErrorCode,
      syncNow: gist.syncWithGist,
      forcePush: gist.pushToDrive,
      forcePull: gist.pullFromDrive,
      disconnect: gist.logoutFromGist,
    }),
    [
      gist.user,
      gist.autoSyncEnabled,
      gist.setAutoSyncEnabled,
      gist.pendingConflictCount,
      gist.isLoggingIn,
      gist.isSyncing,
      gist.lastSyncTime,
      gist.syncStatus,
      gist.hasUnsyncedDriveChanges,
      gist.syncErrorMessage,
      gist.syncErrorCode,
      gist.syncWithGist,
      gist.pushToDrive,
      gist.pullFromDrive,
      gist.logoutFromGist,
    ]
  );

  const value = useMemo<SyncContextType>(
    () => ({
      ...gist,
      cloudAdapter,
      localSync: local.localSync,
      enableLocalSync: local.enableLocalSync,
      resumeLocalSync: local.resumeLocalSync,
      disableLocalSync: local.disableLocalSync,
      writeLocalNow: local.writeLocalNow,
      pullFromLocalFile: local.pullFromLocalFile,
    }),
    [
      gist,
      cloudAdapter,
      local.localSync,
      local.enableLocalSync,
      local.resumeLocalSync,
      local.disableLocalSync,
      local.writeLocalNow,
      local.pullFromLocalFile,
    ]
  );

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
};

export const useSync = (): SyncContextType => {
  const ctx = useContext(SyncContext);
  if (!ctx) {
    throw new Error('useSync must be used within a SyncProvider');
  }
  return ctx;
};
