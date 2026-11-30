import { DailyLog, TaskItem, WorkSession } from '../../types';
import {
  aggregateLogFromSessions,
  normalizeWorkSessions,
} from '../../domain/sessionModel';
import { buildSyncPayload, computeContentHash } from './payload';
import {
  DriveSyncPayload,
  MergeAnalysisResult,
  SyncConflictItem,
} from './types';

/* ───────────── Three-Way Smart Merge & Conflict Detection ───────────── */

function normalizeSessionsForMerge(log: DailyLog): WorkSession[] {
  return normalizeWorkSessions(log, { legacyFallbackMode: 'deterministic-zero' });
}

function wsSignature(ws: WorkSession): string {
  const rests = (ws.restSessions || [])
    .map((r) => `${r.id}|${r.startTime}|${r.endTime}|${r.durationMinutes}`)
    .sort();
  return JSON.stringify({
    id: ws.id,
    startTime: ws.startTime,
    endTime: ws.endTime,
    hours: ws.hours ?? 0,
    note: ws.note?.trim() ?? '',
    progressType: ws.progressType ?? 'progress',
    isBackfill: Boolean(ws.isBackfill),
    totalRestMinutes: ws.totalRestMinutes ?? 0,
    rests,
  });
}

function logSignature(log: DailyLog): string {
  const sessions = normalizeSessionsForMerge(log).map(wsSignature);
  return JSON.stringify({
    progressType: log.progressType,
    hours: log.hours ?? 0,
    note: log.note?.trim() ?? '',
    isBackfill: Boolean(log.isBackfill),
    totalRestMinutes: log.totalRestMinutes ?? 0,
    sessions,
  });
}

function aggregateMergedLog(
  baseMeta: { id: string; taskId: string; date: string; createdAt: string },
  sessions: WorkSession[],
  preserveZeroHours: boolean
): DailyLog {
  return aggregateLogFromSessions(baseMeta, sessions, {
    sortByRecordedAt: true,
    preserveZeroHours,
  });
}

function taskCoreEquals(a: TaskItem, b: TaskItem): boolean {
  return (
    a.title === b.title &&
    JSON.stringify(a.tags) === JSON.stringify(b.tags) &&
    a.status === b.status &&
    (a.startDate ?? null) === (b.startDate ?? null) &&
    (a.completedDate ?? null) === (b.completedDate ?? null)
  );
}

function mergeTaskOrders(
  baseOrder: string[] | undefined,
  localOrder: string[] | undefined,
  cloudOrder: string[] | undefined,
  localUpdatedAt: string,
  cloudUpdatedAt: string
): string[] | undefined {
  const b = baseOrder ?? [];
  const l = localOrder ?? [];
  const c = cloudOrder ?? [];
  if (l.length === 0 && c.length === 0) return undefined;

  const bStr = JSON.stringify(b);
  const lStr = JSON.stringify(l);
  const cStr = JSON.stringify(c);
  if (lStr === cStr) return l;
  if (b.length > 0 && lStr === bStr) return c;
  if (b.length > 0 && cStr === bStr) return l;

  const primary = localUpdatedAt >= cloudUpdatedAt ? l : c;
  const secondary = localUpdatedAt >= cloudUpdatedAt ? c : l;
  const result = [...primary];
  const seen = new Set(primary);
  for (const item of secondary) {
    if (!seen.has(item)) {
      result.push(item);
      seen.add(item);
    }
  }
  return result;
}

export function mergeSyncPayloads(
  base: DriveSyncPayload | null,
  local: DriveSyncPayload,
  cloud: DriveSyncPayload
): MergeAnalysisResult {
  const localHash = computeContentHash(local);
  const cloudHash = computeContentHash(cloud);
  const baseHash = base ? computeContentHash(base) : null;

  const emptySummary = {
    addedTasksFromCloud: 0,
    updatedTasksFromCloud: 0,
    addedLogsFromCloud: 0,
    mergedLogsCount: 0,
  };

  if (localHash === cloudHash) {
    return {
      status: 'identical',
      mergedPayload: local,
      conflicts: [],
      summary: emptySummary,
    };
  }

  if (baseHash !== null) {
    if (localHash === baseHash && cloudHash !== baseHash) {
      return {
        status: 'cloud-ahead',
        mergedPayload: cloud,
        conflicts: [],
        summary: emptySummary,
      };
    }
    if (cloudHash === baseHash && localHash !== baseHash) {
      return {
        status: 'local-ahead',
        mergedPayload: local,
        conflicts: [],
        summary: emptySummary,
      };
    }
  } else {
    if (
      local.tasks.length === 0 &&
      local.logs.length === 0 &&
      (cloud.tasks.length > 0 || cloud.logs.length > 0)
    ) {
      return {
        status: 'cloud-ahead',
        mergedPayload: cloud,
        conflicts: [],
        summary: emptySummary,
      };
    }
    if (
      cloud.tasks.length === 0 &&
      cloud.logs.length === 0 &&
      (local.tasks.length > 0 || local.logs.length > 0)
    ) {
      return {
        status: 'local-ahead',
        mergedPayload: local,
        conflicts: [],
        summary: emptySummary,
      };
    }
  }

  const conflicts: SyncConflictItem[] = [];
  const summary = { ...emptySummary };

  const baseTaskMap = new Map<string, TaskItem>((base?.tasks ?? []).map((t) => [t.id, t]));
  const localTaskMap = new Map<string, TaskItem>(local.tasks.map((t) => [t.id, t]));
  const cloudTaskMap = new Map<string, TaskItem>(cloud.tasks.map((t) => [t.id, t]));

  const taskTitleLookup = (taskId: string): string =>
    localTaskMap.get(taskId)?.title ||
    cloudTaskMap.get(taskId)?.title ||
    baseTaskMap.get(taskId)?.title ||
    '未命名任务';

  const logKey = (l: DailyLog) => `${l.taskId}__${l.date}`;
  const baseLogMap = new Map<string, DailyLog>((base?.logs ?? []).map((l) => [logKey(l), l]));
  const localLogMap = new Map<string, DailyLog>(local.logs.map((l) => [logKey(l), l]));
  const cloudLogMap = new Map<string, DailyLog>(cloud.logs.map((l) => [logKey(l), l]));

  // Track whether each task had log modifications relative to base on local or cloud
  const localTaskLogsModified = new Set<string>();
  const cloudTaskLogsModified = new Set<string>();
  const allLogKeys = new Set<string>([
    ...baseLogMap.keys(),
    ...localLogMap.keys(),
    ...cloudLogMap.keys(),
  ]);

  for (const key of allLogKeys) {
    const bLog = baseLogMap.get(key);
    const lLog = localLogMap.get(key);
    const cLog = cloudLogMap.get(key);
    const taskId = lLog?.taskId || cLog?.taskId || bLog?.taskId || '';
    if (!taskId) continue;
    if ((lLog && !bLog) || (lLog && bLog && logSignature(lLog) !== logSignature(bLog))) {
      localTaskLogsModified.add(taskId);
    }
    if ((cLog && !bLog) || (cLog && bLog && logSignature(cLog) !== logSignature(bLog))) {
      cloudTaskLogsModified.add(taskId);
    }
  }

  /* ── 1. Three-way merge DailyLogs ── */
  const mergedLogs: DailyLog[] = [];
  for (const key of allLogKeys) {
    const bLog = baseLogMap.get(key);
    const lLog = localLogMap.get(key);
    const cLog = cloudLogMap.get(key);

    if (lLog && cLog) {
      const lSig = logSignature(lLog);
      const cSig = logSignature(cLog);
      const bSig = bLog ? logSignature(bLog) : null;

      if (lSig === cSig) {
        mergedLogs.push(lLog);
      } else if (bSig !== null && lSig === bSig) {
        mergedLogs.push(cLog);
        summary.addedLogsFromCloud += 1;
      } else if (bSig !== null && cSig === bSig) {
        mergedLogs.push(lLog);
      } else {
        // Both modified (or no base snapshot)
        const bSessions = bLog ? normalizeSessionsForMerge(bLog) : [];
        const lSessions = normalizeSessionsForMerge(lLog);
        const cSessions = normalizeSessionsForMerge(cLog);

        const bWsMap = new Map(bSessions.map((ws) => [ws.id, ws]));
        const lWsMap = new Map(lSessions.map((ws) => [ws.id, ws]));
        const cWsMap = new Map(cSessions.map((ws) => [ws.id, ws]));

        const allWsIds = new Set<string>([...bWsMap.keys(), ...lWsMap.keys(), ...cWsMap.keys()]);
        const mergedSessions: WorkSession[] = [];
        let hasSessionConflict = !bLog;
        let replacedBaseSessionOnBoth = false;

        for (const wsId of allWsIds) {
          const bWs = bWsMap.get(wsId);
          const lWs = lWsMap.get(wsId);
          const cWs = cWsMap.get(wsId);

          if (bWs) {
            const bWsSig = wsSignature(bWs);
            if (lWs && cWs) {
              const lWsSig = wsSignature(lWs);
              const cWsSig = wsSignature(cWs);
              if (lWsSig === cWsSig) {
                mergedSessions.push(lWs);
              } else if (lWsSig === bWsSig) {
                mergedSessions.push(cWs);
              } else if (cWsSig === bWsSig) {
                mergedSessions.push(lWs);
              } else {
                hasSessionConflict = true;
                mergedSessions.push((lWs.recordedAt || '') >= (cWs.recordedAt || '') ? lWs : cWs);
              }
            } else if (lWs && !cWs) {
              if (wsSignature(lWs) === bWsSig) {
                // Cloud deleted unmodified session -> omit
              } else {
                hasSessionConflict = true;
                mergedSessions.push(lWs);
              }
            } else if (cWs && !lWs) {
              if (wsSignature(cWs) === bWsSig) {
                // Local deleted unmodified session -> omit
              } else {
                hasSessionConflict = true;
                mergedSessions.push(cWs);
              }
            } else {
              // Deleted on both sides (or replaced by new sessions on both sides)
              replacedBaseSessionOnBoth = true;
            }
          } else {
            if (lWs && cWs) {
              if (wsSignature(lWs) === wsSignature(cWs)) {
                mergedSessions.push(lWs);
              } else {
                hasSessionConflict = true;
                mergedSessions.push((lWs.recordedAt || '') >= (cWs.recordedAt || '') ? lWs : cWs);
              }
            } else if (lWs) {
              mergedSessions.push(lWs);
            } else if (cWs) {
              mergedSessions.push(cWs);
            }
          }
        }

        if (replacedBaseSessionOnBoth && mergedSessions.length > 0) {
          // Both sides replaced the base session with new sessions
          hasSessionConflict = true;
        }

        if (mergedSessions.length > 0) {
          const preserveZero = lLog.hours === 0 || cLog.hours === 0;
          const winnerMeta = (lLog.createdAt || '') <= (cLog.createdAt || '') ? lLog : cLog;
          const mergedLog = aggregateMergedLog(
            {
              id: winnerMeta.id,
              taskId: winnerMeta.taskId,
              date: winnerMeta.date,
              createdAt: winnerMeta.createdAt,
            },
            mergedSessions,
            preserveZero
          );
          mergedLogs.push(mergedLog);
        }

        if (hasSessionConflict) {
          conflicts.push({
            id: key,
            kind: 'log',
            title: `${taskTitleLookup(lLog.taskId)} (${lLog.date})`,
            detail: !bLog
              ? '两端首次同步前均在该日存在不同打卡记录'
              : '两端同时覆盖修改了同一日打卡记录',
          });
        } else {
          summary.mergedLogsCount += 1;
        }
      }
    } else if (lLog && !cLog) {
      if (!bLog) {
        mergedLogs.push(lLog);
      } else if (logSignature(lLog) === logSignature(bLog)) {
        // Cloud deleted, local unchanged -> delete
      } else {
        mergedLogs.push(lLog);
        conflicts.push({
          id: key,
          kind: 'log',
          title: `${taskTitleLookup(lLog.taskId)} (${lLog.date})`,
          detail: '云端已删除该日打卡，但本地有修改',
        });
      }
    } else if (cLog && !lLog) {
      if (!bLog) {
        mergedLogs.push(cLog);
        summary.addedLogsFromCloud += 1;
      } else if (logSignature(cLog) === logSignature(bLog)) {
        // Local deleted, cloud unchanged -> delete
      } else {
        mergedLogs.push(cLog);
        conflicts.push({
          id: key,
          kind: 'log',
          title: `${taskTitleLookup(cLog.taskId)} (${cLog.date})`,
          detail: '本地已删除该日打卡，但云端有修改',
        });
      }
    }
  }

  /* ── 2. Three-way merge Tasks ── */
  const allTaskIds: string[] = [];
  const seenTaskIds = new Set<string>();
  for (const t of local.tasks) {
    if (!seenTaskIds.has(t.id)) {
      seenTaskIds.add(t.id);
      allTaskIds.push(t.id);
    }
  }
  for (const t of cloud.tasks) {
    if (!seenTaskIds.has(t.id)) {
      seenTaskIds.add(t.id);
      allTaskIds.push(t.id);
    }
  }
  for (const t of base?.tasks ?? []) {
    if (!seenTaskIds.has(t.id)) {
      seenTaskIds.add(t.id);
      allTaskIds.push(t.id);
    }
  }

  const mergedTasks: TaskItem[] = [];
  for (const taskId of allTaskIds) {
    const bTask = baseTaskMap.get(taskId);
    const lTask = localTaskMap.get(taskId);
    const cTask = cloudTaskMap.get(taskId);

    if (lTask && cTask) {
      if (taskCoreEquals(lTask, cTask)) {
        const newer = lTask.updatedAt >= cTask.updatedAt ? lTask : cTask;
        mergedTasks.push({
          ...lTask,
          order: newer.order,
          updatedAt: newer.updatedAt,
        });
      } else if (bTask && taskCoreEquals(lTask, bTask)) {
        mergedTasks.push(cTask);
        summary.updatedTasksFromCloud += 1;
      } else if (bTask && taskCoreEquals(cTask, bTask)) {
        mergedTasks.push(lTask);
      } else {
        // Per-field 3-way merge
        const conflictFields: string[] = [];
        const localNewer = lTask.updatedAt >= cTask.updatedAt;

        let title = lTask.title;
        if (lTask.title !== cTask.title) {
          if (bTask && lTask.title === bTask.title) {
            title = cTask.title;
          } else if (bTask && cTask.title === bTask.title) {
            title = lTask.title;
          } else {
            title = localNewer ? lTask.title : cTask.title;
            conflictFields.push('标题');
          }
        }

        let tags = lTask.tags;
        const lTagsStr = JSON.stringify(lTask.tags);
        const cTagsStr = JSON.stringify(cTask.tags);
        const bTagsStr = bTask ? JSON.stringify(bTask.tags) : null;
        if (lTagsStr !== cTagsStr) {
          if (bTagsStr !== null && lTagsStr === bTagsStr) {
            tags = cTask.tags;
          } else if (bTagsStr !== null && cTagsStr === bTagsStr) {
            tags = lTask.tags;
          } else {
            tags = Array.from(new Set([...lTask.tags, ...cTask.tags]));
            conflictFields.push('标签');
          }
        }

        let status = lTask.status;
        if (lTask.status !== cTask.status) {
          if (bTask && lTask.status === bTask.status) {
            status = cTask.status;
          } else if (bTask && cTask.status === bTask.status) {
            status = lTask.status;
          } else {
            status = localNewer ? lTask.status : cTask.status;
            conflictFields.push('状态');
          }
        }

        let dateConflicted = false;
        let startDate = lTask.startDate ?? null;
        const lStart = lTask.startDate ?? null;
        const cStart = cTask.startDate ?? null;
        const bStart = bTask ? (bTask.startDate ?? null) : undefined;
        if (lStart !== cStart) {
          if (bStart !== undefined && lStart === bStart) {
            startDate = cStart;
          } else if (bStart !== undefined && cStart === bStart) {
            startDate = lStart;
          } else {
            startDate = localNewer ? lStart : cStart;
            dateConflicted = true;
          }
        }

        let completedDate = lTask.completedDate ?? null;
        const lComp = lTask.completedDate ?? null;
        const cComp = cTask.completedDate ?? null;
        const bComp = bTask ? (bTask.completedDate ?? null) : undefined;
        if (lComp !== cComp) {
          if (bComp !== undefined && lComp === bComp) {
            completedDate = cComp;
          } else if (bComp !== undefined && cComp === bComp) {
            completedDate = lComp;
          } else {
            completedDate = localNewer ? lComp : cComp;
            dateConflicted = true;
          }
        }
        if (dateConflicted) {
          conflictFields.push('起止日期');
        }

        let order = lTask.order;
        if (lTask.order !== cTask.order) {
          if (bTask && lTask.order === bTask.order) {
            order = cTask.order;
          } else if (bTask && cTask.order === bTask.order) {
            order = lTask.order;
          } else {
            order = localNewer ? lTask.order : cTask.order;
          }
        }

        mergedTasks.push({
          ...lTask,
          title,
          tags,
          status,
          startDate,
          completedDate,
          order,
          createdAt: lTask.createdAt <= cTask.createdAt ? lTask.createdAt : cTask.createdAt,
          updatedAt: localNewer ? lTask.updatedAt : cTask.updatedAt,
        });

        if (conflictFields.length > 0) {
          conflicts.push({
            id: taskId,
            kind: 'task',
            title: lTask.title,
            detail: `两端同时修改了：${conflictFields.join('、')}`,
          });
        } else {
          summary.updatedTasksFromCloud += 1;
        }
      }
    } else if (lTask && !cTask) {
      if (!bTask) {
        mergedTasks.push(lTask);
      } else if (taskCoreEquals(lTask, bTask) && !localTaskLogsModified.has(taskId)) {
        // Deleted in cloud, untouched locally -> delete
      } else {
        mergedTasks.push(lTask);
        conflicts.push({
          id: taskId,
          kind: 'task',
          title: lTask.title,
          detail: `任务「${lTask.title}」在云端被删除，但本地有修改或新打卡`,
        });
      }
    } else if (cTask && !lTask) {
      if (!bTask) {
        mergedTasks.push(cTask);
        summary.addedTasksFromCloud += 1;
      } else if (taskCoreEquals(cTask, bTask) && !cloudTaskLogsModified.has(taskId)) {
        // Deleted locally, untouched in cloud -> delete
      } else {
        mergedTasks.push(cTask);
        conflicts.push({
          id: taskId,
          kind: 'task',
          title: cTask.title,
          detail: `任务「${cTask.title}」在本地被删除，但云端有修改或新打卡`,
        });
      }
    }
  }

  /* ── 3. Filter orphan logs & recalculate task metrics ── */
  const survivingTaskIds = new Set(mergedTasks.map((t) => t.id));
  const finalLogs = mergedLogs.filter((l) => survivingTaskIds.has(l.taskId));

  const logsByTaskId = new Map<string, DailyLog[]>();
  for (const l of finalLogs) {
    const arr = logsByTaskId.get(l.taskId);
    if (arr) arr.push(l);
    else logsByTaskId.set(l.taskId, [l]);
  }

  const anyHistoricalLogsTaskIds = new Set<string>([
    ...(base?.logs ?? []).map((l) => l.taskId),
    ...local.logs.map((l) => l.taskId),
    ...cloud.logs.map((l) => l.taskId),
  ]);

  const finalTasks = mergedTasks.map((task) => {
    const taskLogs = logsByTaskId.get(task.id) ?? [];
    let nextStatus = task.status;
    let nextCompletedDate = task.completedDate;

    const completedLogs = taskLogs.filter((l) => l.progressType === 'completed');
    if (completedLogs.length > 0 && nextStatus !== 'done') {
      nextStatus = 'done';
      if (!nextCompletedDate) {
        const latestCompletedDate = completedLogs
          .map((l) => l.date)
          .sort()
          .pop();
        nextCompletedDate = latestCompletedDate ?? null;
      }
    }

    if (taskLogs.length === 0 && !anyHistoricalLogsTaskIds.has(task.id)) {
      return {
        ...task,
        status: nextStatus,
        completedDate: nextCompletedDate,
      };
    }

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

    return {
      ...task,
      status: nextStatus,
      completedDate: nextCompletedDate,
      totalHours,
      totalRestMinutes,
    };
  });

  const mergedOrder = mergeTaskOrders(
    base?.ganttGroupOrder,
    local.ganttGroupOrder,
    cloud.ganttGroupOrder,
    local.updatedAt,
    cloud.updatedAt
  );

  const mergedPayload = buildSyncPayload({
    tasks: finalTasks,
    logs: finalLogs,
    ganttGroupOrder: mergedOrder,
  });

  return {
    status: conflicts.length > 0 ? 'conflict' : 'auto-merged',
    mergedPayload,
    conflicts,
    summary,
  };
}
