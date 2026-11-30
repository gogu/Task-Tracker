import { MutableRefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DailyLog, TaskItem } from '../types';
import {
  GIST_AUTO_SYNC_KEY,
  GIST_BASE_SNAPSHOT_KEY,
  GIST_HTML_URL_KEY,
  GIST_ID_KEY,
  GIST_LAST_SYNC_HASH_KEY,
  GIST_LAST_SYNC_KEY,
  GIST_PASSPHRASE_KEY,
  GIST_TOKEN_KEY,
  GIST_USER_KEY,
} from '../constants/storageKeys';
import { buildSyncPayload, computeContentHash } from '../services/sync/payload';
import {
  DriveSyncPayload,
  GistErrorCode,
  GistFileInfo,
  GistSyncError,
  GistUser,
} from '../services/sync/types';

type GistEngine = typeof import('../services/sync/engine');
let gistEnginePromise: Promise<GistEngine> | null = null;
function loadGistEngine(): Promise<GistEngine> {
  if (!gistEnginePromise) {
    gistEnginePromise = import('../services/sync/engine');
  }
  return gistEnginePromise;
}
import {
  ConfirmDialogOptions,
  SyncChoiceDialogOptions,
  SyncChoiceResult,
} from '../context/FeedbackContext';
import { CloudSyncStatus } from '../services/sync/adapter';

interface UseGistSyncParams {
  tasks: TaskItem[];
  logs: DailyLog[];
  ganttGroupOrder: string[];
  latestStateRef: MutableRefObject<{
    tasks: TaskItem[];
    logs: DailyLog[];
    ganttGroupOrder: string[];
  }>;
  applyPayload: (payload: DriveSyncPayload) => void;
  pushHistory: (description: string) => void;
  requestConfirm: (options: ConfirmDialogOptions) => Promise<boolean>;
  requestSyncChoice: (options: SyncChoiceDialogOptions) => Promise<SyncChoiceResult>;
  showToast: (message: string, type?: 'success' | 'error' | 'info', allowUndo?: boolean) => void;
}

export function useGistSync({
  tasks,
  logs,
  ganttGroupOrder,
  latestStateRef,
  applyPayload,
  pushHistory,
  requestConfirm,
  requestSyncChoice,
  showToast,
}: UseGistSyncParams) {
  const [gistToken, setGistToken] = useState<string | null>(() => {
    try {
      return localStorage.getItem(GIST_TOKEN_KEY);
    } catch {
      return null;
    }
  });
  const [gistPassphrase, setGistPassphrase] = useState<string | null>(() => {
    try {
      return localStorage.getItem(GIST_PASSPHRASE_KEY);
    } catch {
      return null;
    }
  });
  const [user, setUser] = useState<GistUser | null>(() => {
    try {
      const raw = localStorage.getItem(GIST_USER_KEY);
      return raw ? (JSON.parse(raw) as GistUser) : null;
    } catch {
      return null;
    }
  });
  const [autoSyncEnabled, setAutoSyncEnabledState] = useState<boolean>(() => {
    try {
      return localStorage.getItem(GIST_AUTO_SYNC_KEY) !== '0';
    } catch {
      return true;
    }
  });
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>('idle');
  const [syncErrorMessage, setSyncErrorMessage] = useState<string | null>(null);
  const [syncErrorCode, setSyncErrorCode] = useState<GistErrorCode | null>(null);
  const [pendingConflictCount, setPendingConflictCount] = useState<number>(0);
  const [driveFileId, setDriveFileId] = useState<string | null>(() =>
    localStorage.getItem(GIST_ID_KEY)
  );
  const [gistHtmlUrl, setGistHtmlUrl] = useState<string | null>(() =>
    localStorage.getItem(GIST_HTML_URL_KEY)
  );
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(() =>
    localStorage.getItem(GIST_LAST_SYNC_KEY)
  );
  const [driveLastSyncHash, setDriveLastSyncHash] = useState<string | null>(() =>
    localStorage.getItem(GIST_LAST_SYNC_HASH_KEY)
  );

  const gistTokenRef = useRef<string | null>(gistToken);
  gistTokenRef.current = gistToken;
  const gistPassphraseRef = useRef<string | null>(gistPassphrase);
  gistPassphraseRef.current = gistPassphrase;
  const gistIdRef = useRef<string | null>(driveFileId);
  gistIdRef.current = driveFileId;
  const syncErrorCodeRef = useRef<GistErrorCode | null>(syncErrorCode);
  syncErrorCodeRef.current = syncErrorCode;
  const isSyncingRef = useRef<boolean>(false);
  const conflictModalActiveRef = useRef<boolean>(false);
  const lastAutoCheckAtRef = useRef<number>(0);
  const dismissedConflictKeyRef = useRef<string | null>(null);

  const setAutoSyncEnabled = useCallback((enabled: boolean) => {
    setAutoSyncEnabledState(enabled);
    try {
      localStorage.setItem(GIST_AUTO_SYNC_KEY, enabled ? '1' : '0');
    } catch {
      // ignore
    }
  }, []);

  const currentDataHash = useMemo(
    () => computeContentHash({ tasks, logs, ganttGroupOrder }),
    [tasks, logs, ganttGroupOrder]
  );

  const hasUnsyncedDriveChanges = useMemo(() => {
    if (!gistToken) return false;
    if (!driveLastSyncHash) return true;
    return currentDataHash !== driveLastSyncHash;
  }, [gistToken, driveLastSyncHash, currentDataHash]);

  // Refresh stored GitHub user profile quietly when a token is already present
  useEffect(() => {
    const token = gistTokenRef.current;
    if (!token || user) return;
    let cancelled = false;
    loadGistEngine()
      .then((engine) => engine.verifyGistToken(token))
      .then((profile) => {
        if (cancelled) return;
        setUser(profile);
        try {
          localStorage.setItem(GIST_USER_KEY, JSON.stringify(profile));
        } catch {
          // ignore
        }
      })
      .catch(() => {
        // Error will be surfaced on sync attempt if token is invalid
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadBaseSnapshot = useCallback((): DriveSyncPayload | null => {
    try {
      const raw = localStorage.getItem(GIST_BASE_SNAPSHOT_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.tasks) && Array.isArray(parsed.logs)) {
        return parsed as DriveSyncPayload;
      }
    } catch {
      // ignore
    }
    return null;
  }, []);

  const persistSyncSuccessState = useCallback(
    (gistInfo: { id: string; htmlUrl?: string }, syncedPayload: DriveSyncPayload) => {
      const normalizedPayload: DriveSyncPayload = {
        ...syncedPayload,
        ganttGroupOrder: Array.isArray(syncedPayload.ganttGroupOrder)
          ? syncedPayload.ganttGroupOrder
          : [],
      };
      const newHash = computeContentHash({
        tasks: normalizedPayload.tasks,
        logs: normalizedPayload.logs,
        ganttGroupOrder: normalizedPayload.ganttGroupOrder,
      });
      const nowIso = new Date().toISOString();

      gistIdRef.current = gistInfo.id;
      setDriveFileId(gistInfo.id);
      localStorage.setItem(GIST_ID_KEY, gistInfo.id);

      if (gistInfo.htmlUrl) {
        setGistHtmlUrl(gistInfo.htmlUrl);
        localStorage.setItem(GIST_HTML_URL_KEY, gistInfo.htmlUrl);
      }

      setLastSyncTime(nowIso);
      localStorage.setItem(GIST_LAST_SYNC_KEY, nowIso);
      setDriveLastSyncHash(newHash);
      localStorage.setItem(GIST_LAST_SYNC_HASH_KEY, newHash);

      try {
        localStorage.setItem(GIST_BASE_SNAPSHOT_KEY, JSON.stringify(normalizedPayload));
      } catch (e) {
        console.warn('Failed to save Gist base snapshot:', e);
      }

      dismissedConflictKeyRef.current = null;
      setPendingConflictCount(0);
      setSyncErrorMessage(null);
      setSyncErrorCode(null);
      setSyncStatus('success');
    },
    []
  );

  const applyGistPayloadToState = useCallback(
    (payload: DriveSyncPayload) => {
      applyPayload({
        ...payload,
        ganttGroupOrder: Array.isArray(payload.ganttGroupOrder) ? payload.ganttGroupOrder : [],
      });
    },
    [applyPayload]
  );

  const syncWithGist = useCallback(
    async (options?: {
      silent?: boolean;
      overrideToken?: string;
      overrideGistId?: string | null;
      overridePassphrase?: string;
    }): Promise<boolean> => {
      const silent = options?.silent ?? false;
      const token = (options?.overrideToken ?? gistTokenRef.current)?.trim() || '';
      const passphrase =
        options?.overridePassphrase !== undefined
          ? options.overridePassphrase.trim()
          : gistPassphraseRef.current?.trim() || '';

      if (!token) {
        if (!silent) {
          setSyncErrorMessage('尚未配置 GitHub Token，请先连接 GitHub Gist');
          setSyncErrorCode('API_ERROR');
          setSyncStatus('error');
        }
        return false;
      }

      if (isSyncingRef.current || conflictModalActiveRef.current) {
        return false;
      }

      isSyncingRef.current = true;
      lastAutoCheckAtRef.current = Date.now();
      setIsSyncing(true);
      if (!silent) {
        setSyncStatus('syncing');
      }
      setSyncErrorMessage(null);
      setSyncErrorCode(null);

      try {
        const engine = await loadGistEngine();
        const explicitGistId =
          options?.overrideGistId !== undefined ? options.overrideGistId : gistIdRef.current;

        let remoteGist: GistFileInfo | null = null;
        if (explicitGistId) {
          try {
            remoteGist = await engine.getGistById(token, explicitGistId, passphrase);
          } catch (err: any) {
            if (options?.overrideGistId) {
              throw err;
            }
            if (String(err?.message || '').includes('404')) {
              remoteGist = await engine.findExistingTrackerGist(token, passphrase);
            } else {
              throw err;
            }
          }
        } else {
          remoteGist = await engine.findExistingTrackerGist(token, passphrase);
        }

        if (!remoteGist || !remoteGist.payload) {
          const currentPayload = buildSyncPayload(latestStateRef.current);
          const created = remoteGist
            ? await engine.updateTrackerGist(token, remoteGist.id, currentPayload, passphrase)
            : await engine.createTrackerGist(token, currentPayload, passphrase);
          persistSyncSuccessState(created, currentPayload);
          showToast(
            silent ? '已自动初始化 GitHub Gist 云端存档' : '已在 GitHub Gist 创建并上传云端存档',
            'success'
          );
          return true;
        }

        const cloudPayload = remoteGist.payload;
        const baseSnapshot = loadBaseSnapshot();
        const localPayloadNow = buildSyncPayload(latestStateRef.current);
        const analysis = engine.mergeSyncPayloads(baseSnapshot, localPayloadNow, cloudPayload);

        if (analysis.status === 'identical') {
          if (remoteGist.needsShardMigration || remoteGist.needsEncryptionMigration) {
            const migrated = await engine.updateTrackerGist(
              token,
              remoteGist.id,
              localPayloadNow,
              passphrase
            );
            persistSyncSuccessState(migrated, localPayloadNow);
            showToast(
              remoteGist.needsEncryptionMigration
                ? '已将云端存档加密并完成同步'
                : '已将云端存档平滑升级为按月分片格式',
              'success'
            );
          } else {
            persistSyncSuccessState(remoteGist, localPayloadNow);
            if (!silent) {
              showToast('本地与 GitHub Gist 数据已是最新', 'success');
            }
          }
          return true;
        }

        if (analysis.status === 'local-ahead') {
          const updated = await engine.updateTrackerGist(
            token,
            remoteGist.id,
            localPayloadNow,
            passphrase
          );
          persistSyncSuccessState(updated, localPayloadNow);
          if (!silent) {
            showToast('已同步本地修改至 GitHub Gist', 'success');
          }
          return true;
        }

        if (analysis.status === 'cloud-ahead') {
          pushHistory('从 GitHub Gist 自动同步云端更新');
          if (remoteGist.needsShardMigration || remoteGist.needsEncryptionMigration) {
            const migrated = await engine.updateTrackerGist(
              token,
              remoteGist.id,
              cloudPayload,
              passphrase
            );
            persistSyncSuccessState(migrated, cloudPayload);
          } else {
            persistSyncSuccessState(remoteGist, cloudPayload);
          }
          applyGistPayloadToState(cloudPayload);
          showToast('已从 GitHub Gist 同步最新云端数据', 'success');
          return true;
        }

        if (analysis.status === 'auto-merged') {
          pushHistory('自动合并本地与 GitHub Gist 云端数据');
          const updated = await engine.updateTrackerGist(
            token,
            remoteGist.id,
            analysis.mergedPayload,
            passphrase
          );
          persistSyncSuccessState(updated, analysis.mergedPayload);
          applyGistPayloadToState(analysis.mergedPayload);
          showToast('已自动合并云端与本地变更并完成同步', 'success');
          return true;
        }

        const localHash = computeContentHash(localPayloadNow);
        const cloudHash = computeContentHash(cloudPayload);
        const conflictPairKey = `${localHash}__${cloudHash}`;

        setPendingConflictCount(analysis.conflicts.length);
        setSyncStatus('conflict');

        if (silent && dismissedConflictKeyRef.current === conflictPairKey) {
          return false;
        }

        const previewLines = analysis.conflicts
          .slice(0, 5)
          .map((c) => `• ${c.title}：${c.detail}`);
        if (analysis.conflicts.length > 5) {
          previewLines.push(`• ……另有 ${analysis.conflicts.length - 5} 项冲突记录`);
        }

        const cloudTimeText = remoteGist.updatedAt
          ? new Date(remoteGist.updatedAt).toLocaleString('zh-CN')
          : '未知时间';

        conflictModalActiveRef.current = true;
        let choice: SyncChoiceResult = 'cancel';
        try {
          choice = await requestSyncChoice({
            title: '检测到云端与本地同步冲突',
            message:
              `两端同时修改了以下 ${analysis.conflicts.length} 处记录：\n` +
              `${previewLines.join('\n')}\n\n` +
              `本地：${localPayloadNow.tasks.length} 项任务 · ${localPayloadNow.logs.length} 条打卡\n` +
              `云端：${cloudPayload.tasks.length} 项任务 · ${cloudPayload.logs.length} 条打卡（更新于 ${cloudTimeText}）\n\n` +
              `选择「智能合并」将保留两端所有无冲突的新增任务与打卡，冲突字段以最新修改时间为准。`,
            confirmText: '智能合并并同步（推荐）',
            altText: '用云端覆盖本地',
            secondaryAltText: '用本地覆盖云端',
            cancelText: '暂不处理',
          });
        } finally {
          conflictModalActiveRef.current = false;
        }

        const latestLocal = buildSyncPayload(latestStateRef.current);
        const latestAnalysis =
          computeContentHash(latestLocal) === localHash
            ? analysis
            : engine.mergeSyncPayloads(baseSnapshot, latestLocal, cloudPayload);

        if (choice === 'confirm') {
          pushHistory('智能合并云端与本地冲突数据');
          const updated = await engine.updateTrackerGist(
            token,
            remoteGist.id,
            latestAnalysis.mergedPayload,
            passphrase
          );
          persistSyncSuccessState(updated, latestAnalysis.mergedPayload);
          applyGistPayloadToState(latestAnalysis.mergedPayload);
          showToast('已完成智能合并并同步至 GitHub Gist', 'success');
          return true;
        }

        if (choice === 'alt') {
          pushHistory('以 GitHub Gist 云端数据覆盖本地');
          if (remoteGist.needsShardMigration || remoteGist.needsEncryptionMigration) {
            const migrated = await engine.updateTrackerGist(
              token,
              remoteGist.id,
              cloudPayload,
              passphrase
            );
            persistSyncSuccessState(migrated, cloudPayload);
          } else {
            persistSyncSuccessState(remoteGist, cloudPayload);
          }
          applyGistPayloadToState(cloudPayload);
          showToast('已使用云端数据覆盖本地', 'info');
          return true;
        }

        if (choice === 'secondary_alt') {
          const updated = await engine.updateTrackerGist(token, remoteGist.id, latestLocal, passphrase);
          persistSyncSuccessState(updated, latestLocal);
          showToast('已使用本地数据覆盖 GitHub Gist 云端', 'success');
          return true;
        }

        dismissedConflictKeyRef.current = conflictPairKey;
        setSyncStatus('conflict');
        return false;
      } catch (err: any) {
        console.error('GitHub Gist sync error:', err);
        const errCode: GistErrorCode = err instanceof GistSyncError ? err.code : 'API_ERROR';
        setSyncErrorCode(errCode);
        setSyncErrorMessage(err?.message || 'GitHub Gist 同步失败');
        setSyncStatus('error');
        if (!silent) {
          showToast(err?.message || 'GitHub Gist 同步失败', 'error');
        }
        return false;
      } finally {
        isSyncingRef.current = false;
        setIsSyncing(false);
      }
    },
    [
      latestStateRef,
      loadBaseSnapshot,
      persistSyncSuccessState,
      applyGistPayloadToState,
      pushHistory,
      requestSyncChoice,
      showToast,
    ]
  );

  const pushToDrive = useCallback(
    async (skipConfirm: boolean = false): Promise<boolean> => {
      const token = gistTokenRef.current?.trim();
      const passphrase = gistPassphraseRef.current?.trim() || '';
      if (!token) {
        setSyncErrorMessage('尚未配置 GitHub Token，请先连接 GitHub Gist');
        setSyncErrorCode('API_ERROR');
        setSyncStatus('error');
        return false;
      }

      const snapshot = buildSyncPayload(latestStateRef.current);

      if (!skipConfirm) {
        const confirmed = await requestConfirm({
          title: '上传并覆盖 GitHub Gist 云端数据',
          message: `确定要用当前本地数据强行覆盖 GitHub Gist 云端分片存档吗？\n当前本地包含：${snapshot.tasks.length} 项任务、${snapshot.logs.length} 条打卡日志。\n云端当前内容将被本地完整替换。`,
          confirmText: '确认上传覆盖',
          cancelText: '取消',
          variant: 'primary',
        });
        if (!confirmed) return false;
      }

      if (isSyncingRef.current) return false;
      isSyncingRef.current = true;
      setIsSyncing(true);
      setSyncStatus('syncing');
      setSyncErrorMessage(null);
      setSyncErrorCode(null);

      try {
        const engine = await loadGistEngine();
        const gistId = gistIdRef.current;
        let gistInfo: GistFileInfo;
        if (gistId) {
          gistInfo = await engine.updateTrackerGist(token, gistId, snapshot, passphrase);
        } else {
          const found = await engine.findExistingTrackerGist(token, passphrase).catch(() => null);
          if (found) {
            gistInfo = await engine.updateTrackerGist(token, found.id, snapshot, passphrase);
          } else {
            gistInfo = await engine.createTrackerGist(token, snapshot, passphrase);
          }
        }

        persistSyncSuccessState(gistInfo, snapshot);
        showToast('已将本地数据上传覆盖至 GitHub Gist', 'success');
        return true;
      } catch (err: any) {
        console.error('Push to GitHub Gist error:', err);
        setSyncErrorCode(err instanceof GistSyncError ? err.code : 'API_ERROR');
        setSyncErrorMessage(err?.message || '上传同步到 GitHub Gist 失败');
        setSyncStatus('error');
        return false;
      } finally {
        isSyncingRef.current = false;
        setIsSyncing(false);
      }
    },
    [latestStateRef, requestConfirm, persistSyncSuccessState, showToast]
  );

  const pullFromDrive = useCallback(
    async (skipConfirm: boolean = false): Promise<boolean> => {
      const token = gistTokenRef.current?.trim();
      const passphrase = gistPassphraseRef.current?.trim() || '';
      if (!token) {
        setSyncErrorMessage('尚未配置 GitHub Token，请先连接 GitHub Gist');
        setSyncErrorCode('API_ERROR');
        setSyncStatus('error');
        return false;
      }

      if (!skipConfirm) {
        const confirmed = await requestConfirm({
          title: '从 GitHub Gist 拉取并覆盖本地',
          message: `确定要从 GitHub Gist 云端存档拉取数据并强行覆盖当前本地数据吗？\n拉取后，本地尚未上传的修改将被云端完整覆盖（可通过 Ctrl+Z 撤销）。`,
          confirmText: '确认拉取覆盖',
          cancelText: '取消',
          variant: 'danger',
        });
        if (!confirmed) return false;
      }

      if (isSyncingRef.current) return false;
      isSyncingRef.current = true;
      setIsSyncing(true);
      setSyncStatus('syncing');
      setSyncErrorMessage(null);
      setSyncErrorCode(null);

      try {
        const engine = await loadGistEngine();
        let gistInfo: GistFileInfo | null = null;
        if (gistIdRef.current) {
          gistInfo = await engine.getGistById(token, gistIdRef.current, passphrase);
        } else {
          gistInfo = await engine.findExistingTrackerGist(token, passphrase);
        }

        if (!gistInfo || !gistInfo.payload) {
          throw new Error('GitHub Gist 中尚未找到本系统的数据存档，请先点击「上传本地覆盖云端」');
        }

        pushHistory('从 GitHub Gist 强行拉取覆盖本地');
        persistSyncSuccessState(gistInfo, gistInfo.payload);
        applyGistPayloadToState(gistInfo.payload);
        showToast('已从 GitHub Gist 拉取云端数据覆盖本地', 'success');
        return true;
      } catch (err: any) {
        console.error('Pull from GitHub Gist error:', err);
        setSyncErrorCode(err instanceof GistSyncError ? err.code : 'API_ERROR');
        setSyncErrorMessage(err?.message || '从 GitHub Gist 拉取数据失败');
        setSyncStatus('error');
        return false;
      } finally {
        isSyncingRef.current = false;
        setIsSyncing(false);
      }
    },
    [requestConfirm, pushHistory, persistSyncSuccessState, applyGistPayloadToState, showToast]
  );

  const connectWithGistToken = useCallback(
    async (
      tokenInput: string,
      customGistId?: string,
      passphraseInput?: string
    ): Promise<boolean> => {
      const trimmedToken = tokenInput.trim();
      const trimmedGistId = customGistId?.trim() || null;
      const trimmedPassphrase = passphraseInput?.trim() || '';

      setIsLoggingIn(true);
      setSyncErrorMessage(null);
      setSyncErrorCode(null);
      try {
        const engine = await loadGistEngine();
        const profile = await engine.verifyGistToken(trimmedToken);

        engine.clearRemoteGistCache();
        gistTokenRef.current = trimmedToken;
        setGistToken(trimmedToken);
        localStorage.setItem(GIST_TOKEN_KEY, trimmedToken);

        gistPassphraseRef.current = trimmedPassphrase || null;
        setGistPassphrase(trimmedPassphrase || null);
        if (trimmedPassphrase) {
          localStorage.setItem(GIST_PASSPHRASE_KEY, trimmedPassphrase);
        } else {
          localStorage.removeItem(GIST_PASSPHRASE_KEY);
        }

        setUser(profile);
        localStorage.setItem(GIST_USER_KEY, JSON.stringify(profile));

        if (trimmedGistId) {
          gistIdRef.current = trimmedGistId;
          setDriveFileId(trimmedGistId);
          localStorage.setItem(GIST_ID_KEY, trimmedGistId);
        } else {
          gistIdRef.current = null;
          setDriveFileId(null);
          localStorage.removeItem(GIST_ID_KEY);
          setGistHtmlUrl(null);
          localStorage.removeItem(GIST_HTML_URL_KEY);
        }

        localStorage.removeItem(GIST_BASE_SNAPSHOT_KEY);
        localStorage.removeItem(GIST_LAST_SYNC_HASH_KEY);
        setDriveLastSyncHash(null);

        showToast(`GitHub 账号已连接：${profile.displayName} (@${profile.login})`, 'success');

        await syncWithGist({
          silent: false,
          overrideToken: trimmedToken,
          overrideGistId: trimmedGistId,
          overridePassphrase: trimmedPassphrase,
        });
        return true;
      } catch (err: any) {
        console.error('Connect GitHub Gist failed:', err);
        setSyncErrorCode(err instanceof GistSyncError ? err.code : 'API_ERROR');
        setSyncErrorMessage(err?.message || '连接 GitHub Gist 失败');
        setSyncStatus('error');
        return false;
      } finally {
        setIsLoggingIn(false);
      }
    },
    [showToast, syncWithGist]
  );

  const updateEncryptionPassphrase = useCallback(
    async (nextPassphraseInput: string): Promise<boolean> => {
      const nextPassphrase = nextPassphraseInput.trim();
      const prevPassphrase = gistPassphraseRef.current?.trim() || '';
      const token = gistTokenRef.current?.trim();

      if (!token) {
        gistPassphraseRef.current = nextPassphrase || null;
        setGistPassphrase(nextPassphrase || null);
        try {
          if (nextPassphrase) localStorage.setItem(GIST_PASSPHRASE_KEY, nextPassphrase);
          else localStorage.removeItem(GIST_PASSPHRASE_KEY);
        } catch {
          // ignore
        }
        return true;
      }

      if (isSyncingRef.current || conflictModalActiveRef.current) {
        showToast('当前正在同步或有未处理的冲突，请稍后再试', 'info');
        return false;
      }

      if (prevPassphrase && prevPassphrase !== nextPassphrase && gistIdRef.current) {
        isSyncingRef.current = true;
        setIsSyncing(true);
        setSyncStatus('syncing');
        setSyncErrorMessage(null);
        setSyncErrorCode(null);
        let shouldRunConflictResolution = false;

        try {
          const engine = await loadGistEngine();
          const remotePrev = await engine.getGistById(token, gistIdRef.current, prevPassphrase);
          if (remotePrev.payload) {
            const base = loadBaseSnapshot();
            const localNow = buildSyncPayload(latestStateRef.current);
            const mergeRes = engine.mergeSyncPayloads(base, localNow, remotePrev.payload);
            if (mergeRes.status === 'conflict') {
              shouldRunConflictResolution = true;
            } else {
              const targetPayload =
                mergeRes.status === 'cloud-ahead'
                  ? remotePrev.payload
                  : mergeRes.status === 'local-ahead' || mergeRes.status === 'identical'
                    ? localNow
                    : mergeRes.mergedPayload;
              if (mergeRes.status === 'cloud-ahead' || mergeRes.status === 'auto-merged') {
                pushHistory('切换加密配置前合并云端数据');
                applyGistPayloadToState(targetPayload);
              }
              const rewritten = await engine.updateTrackerGist(
                token,
                remotePrev.id,
                targetPayload,
                nextPassphrase
              );
              gistPassphraseRef.current = nextPassphrase || null;
              setGistPassphrase(nextPassphrase || null);
              if (nextPassphrase) localStorage.setItem(GIST_PASSPHRASE_KEY, nextPassphrase);
              else localStorage.removeItem(GIST_PASSPHRASE_KEY);
              persistSyncSuccessState(rewritten, targetPayload);
              showToast(
                nextPassphrase
                  ? '已更新同步加密口令并重新加密云端存档'
                  : '已关闭端到端加密，云端已切换为明文存档',
                'success'
              );
              return true;
            }
          }
        } catch (err: any) {
          if (!(err instanceof GistSyncError && err.code === 'E2EE_WRONG_PASSPHRASE')) {
            setSyncErrorCode(err instanceof GistSyncError ? err.code : 'API_ERROR');
            setSyncErrorMessage(err?.message || '更新加密设置失败');
            setSyncStatus('error');
            showToast(err?.message || '更新加密设置失败', 'error');
            return false;
          }
        } finally {
          isSyncingRef.current = false;
          setIsSyncing(false);
        }

        if (shouldRunConflictResolution) {
          const resolved = await syncWithGist({ silent: false, overridePassphrase: prevPassphrase });
          if (!resolved || !gistIdRef.current) return false;
          const latestNow = buildSyncPayload(latestStateRef.current);
          isSyncingRef.current = true;
          setIsSyncing(true);
          try {
            const engine = await loadGistEngine();
            const rewritten = await engine.updateTrackerGist(
              token,
              gistIdRef.current,
              latestNow,
              nextPassphrase
            );
            gistPassphraseRef.current = nextPassphrase || null;
            setGistPassphrase(nextPassphrase || null);
            if (nextPassphrase) localStorage.setItem(GIST_PASSPHRASE_KEY, nextPassphrase);
            else localStorage.removeItem(GIST_PASSPHRASE_KEY);
            persistSyncSuccessState(rewritten, latestNow);
            showToast(
              nextPassphrase
                ? '已更新同步加密口令并重新加密云端存档'
                : '已关闭端到端加密，云端已切换为明文存档',
              'success'
            );
            return true;
          } catch (err: any) {
            setSyncErrorCode(err instanceof GistSyncError ? err.code : 'API_ERROR');
            setSyncErrorMessage(err?.message || '重写云端加密存档失败');
            setSyncStatus('error');
            return false;
          } finally {
            isSyncingRef.current = false;
            setIsSyncing(false);
          }
        }
      }

      const backupPrev = gistPassphraseRef.current;
      gistPassphraseRef.current = nextPassphrase || null;
      setGistPassphrase(nextPassphrase || null);
      try {
        if (nextPassphrase) localStorage.setItem(GIST_PASSPHRASE_KEY, nextPassphrase);
        else localStorage.removeItem(GIST_PASSPHRASE_KEY);
      } catch {
        // ignore
      }

      const ok = await syncWithGist({
        silent: false,
        overridePassphrase: nextPassphrase,
      });
      if (!ok && !nextPassphrase && backupPrev) {
        gistPassphraseRef.current = backupPrev;
        setGistPassphrase(backupPrev);
        try {
          localStorage.setItem(GIST_PASSPHRASE_KEY, backupPrev);
        } catch {
          // ignore
        }
      }
      return ok;
    },
    [
      latestStateRef,
      loadBaseSnapshot,
      pushHistory,
      applyGistPayloadToState,
      persistSyncSuccessState,
      syncWithGist,
      showToast,
    ]
  );

  const logoutFromGist = useCallback(async () => {
    if (gistEnginePromise) {
      try {
        const engine = await gistEnginePromise;
        engine.clearRemoteGistCache();
      } catch {
        // ignore if engine failed to load
      }
    }
    gistTokenRef.current = null;
    gistPassphraseRef.current = null;
    gistIdRef.current = null;
    dismissedConflictKeyRef.current = null;

    localStorage.removeItem(GIST_TOKEN_KEY);
    localStorage.removeItem(GIST_PASSPHRASE_KEY);
    localStorage.removeItem(GIST_ID_KEY);
    localStorage.removeItem(GIST_HTML_URL_KEY);
    localStorage.removeItem(GIST_USER_KEY);
    localStorage.removeItem(GIST_LAST_SYNC_KEY);
    localStorage.removeItem(GIST_LAST_SYNC_HASH_KEY);
    localStorage.removeItem(GIST_BASE_SNAPSHOT_KEY);

    setGistToken(null);
    setGistPassphrase(null);
    setUser(null);
    setDriveFileId(null);
    setGistHtmlUrl(null);
    setLastSyncTime(null);
    setDriveLastSyncHash(null);
    setPendingConflictCount(0);
    setSyncStatus('idle');
    setSyncErrorMessage(null);
    setSyncErrorCode(null);
    showToast('已断开 GitHub Gist 云端同步', 'info');
  }, [showToast]);

  // Auto-sync Trigger 1: Initial mount
  useEffect(() => {
    if (!gistTokenRef.current || !autoSyncEnabled) return;
    void syncWithGist({ silent: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-sync Trigger 2: Window focus / visibility return (15s throttle)
  useEffect(() => {
    if (!gistToken || !autoSyncEnabled) return;
    const handleResumeCheck = () => {
      if (document.visibilityState === 'hidden') return;
      if (isSyncingRef.current || conflictModalActiveRef.current) return;
      if (
        syncErrorCodeRef.current === 'E2EE_PASSPHRASE_REQUIRED' ||
        syncErrorCodeRef.current === 'E2EE_WRONG_PASSPHRASE'
      ) {
        return;
      }
      if (Date.now() - lastAutoCheckAtRef.current < 15_000) return;
      void syncWithGist({ silent: true });
    };

    window.addEventListener('focus', handleResumeCheck);
    document.addEventListener('visibilitychange', handleResumeCheck);
    return () => {
      window.removeEventListener('focus', handleResumeCheck);
      document.removeEventListener('visibilitychange', handleResumeCheck);
    };
  }, [gistToken, autoSyncEnabled, syncWithGist]);

  // Auto-sync Trigger 3: Debounced auto-sync 3s after local edits
  useEffect(() => {
    if (!gistToken || !autoSyncEnabled || !hasUnsyncedDriveChanges) return;
    const timer = window.setTimeout(() => {
      if (isSyncingRef.current || conflictModalActiveRef.current) return;
      if (
        syncErrorCodeRef.current === 'E2EE_PASSPHRASE_REQUIRED' ||
        syncErrorCodeRef.current === 'E2EE_WRONG_PASSPHRASE'
      ) {
        return;
      }
      void syncWithGist({ silent: true });
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [gistToken, autoSyncEnabled, hasUnsyncedDriveChanges, currentDataHash, syncWithGist]);

  return useMemo(
    () => ({
      user,
      gistToken,
      gistPassphrase,
      gistHtmlUrl,
      autoSyncEnabled,
      setAutoSyncEnabled,
      pendingConflictCount,
      isLoggingIn,
      isSyncing,
      lastSyncTime,
      syncStatus,
      hasUnsyncedDriveChanges,
      syncErrorMessage,
      syncErrorCode,
      driveFileId,
      connectWithGistToken,
      updateEncryptionPassphrase,
      logoutFromGist,
      syncWithGist,
      pushToDrive,
      pullFromDrive,
    }),
    [
      user,
      gistToken,
      gistPassphrase,
      gistHtmlUrl,
      autoSyncEnabled,
      setAutoSyncEnabled,
      pendingConflictCount,
      isLoggingIn,
      isSyncing,
      lastSyncTime,
      syncStatus,
      hasUnsyncedDriveChanges,
      syncErrorMessage,
      syncErrorCode,
      driveFileId,
      connectWithGistToken,
      updateEncryptionPassphrase,
      logoutFromGist,
      syncWithGist,
      pushToDrive,
      pullFromDrive,
    ]
  );
}
