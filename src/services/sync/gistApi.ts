import { DailyLog, TaskItem } from '../../types';
import {
  bytesToBase64,
  decryptEnvelope,
  encryptShardText,
  isEncryptedEnvelope,
} from './crypto';
import {
  buildSyncPayload,
  formatRecordArray,
  quickStringHash,
  sortLogsDeterministically,
} from './payload';
import {
  DriveSyncPayload,
  GIST_DATA_FILENAME,
  GistFileInfo,
  GistSyncError,
  GistUser,
  SHARD_META_FILENAME,
  SHARD_SUMMARY_FILENAME,
  SHARD_TASKS_FILENAME,
} from './types';

/* ───────────── GitHub Gist REST API ───────────── */

const GITHUB_API_BASE = 'https://api.github.com';

function buildGitHubHeaders(token: string, extra?: Record<string, string>): HeadersInit {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token.trim()}`,
    'X-GitHub-Api-Version': '2022-11-28',
    ...extra,
  };
}

async function parseGitHubError(res: Response, fallbackPrefix: string): Promise<string> {
  const errText = await res.text().catch(() => '');
  if (res.status === 401) {
    return 'GitHub Token 无效或已失效 (401)，请检查 Token 是否正确';
  }
  if (res.status === 403) {
    return `GitHub API 权限不足或触发速率限制 (403)：请确认 Token 已勾选 gist 权限。${errText ? `详情: ${errText}` : ''}`;
  }
  if (res.status === 404) {
    return `未找到目标 Gist 或文件不存在 (404)。${errText ? `详情: ${errText}` : ''}`;
  }
  return `${fallbackPrefix} (${res.status}): ${errText || res.statusText}`;
}

export async function verifyGistToken(token: string): Promise<GistUser> {
  const trimmed = token.trim();
  if (!trimmed) {
    throw new Error('请输入 GitHub Personal Access Token');
  }

  const res = await fetch(`${GITHUB_API_BASE}/user`, {
    method: 'GET',
    cache: 'no-store',
    headers: buildGitHubHeaders(trimmed),
  });

  if (!res.ok) {
    throw new Error(await parseGitHubError(res, '验证 GitHub Token 失败'));
  }

  const data = await res.json();
  return {
    uid: String(data.id ?? data.login ?? ''),
    login: String(data.login ?? ''),
    displayName: String(data.name || data.login || 'GitHub 用户'),
    photoURL: typeof data.avatar_url === 'string' ? data.avatar_url : null,
    htmlUrl: typeof data.html_url === 'string' ? data.html_url : '',
  };
}

function isValidPayload(parsed: any): parsed is DriveSyncPayload {
  return !!parsed && Array.isArray(parsed.tasks) && Array.isArray(parsed.logs);
}

function isShardLogFilename(filename: string): boolean {
  return /^logs-(?:\d{4}-\d{2}|other)\.json$/.test(filename);
}

function isManagedRemoteFilename(filename: string): boolean {
  return (
    filename === SHARD_SUMMARY_FILENAME ||
    filename === SHARD_META_FILENAME ||
    filename === SHARD_TASKS_FILENAME ||
    filename === GIST_DATA_FILENAME ||
    isShardLogFilename(filename)
  );
}

function isTrackerGistFiles(filesObj: Record<string, any> | undefined): boolean {
  if (!filesObj) return false;
  if (Object.prototype.hasOwnProperty.call(filesObj, GIST_DATA_FILENAME)) return true;
  return (
    Object.prototype.hasOwnProperty.call(filesObj, SHARD_TASKS_FILENAME) &&
    Object.prototype.hasOwnProperty.call(filesObj, SHARD_META_FILENAME)
  );
}

// Cache exact file contents per Gist ID so PATCH updates only upload changed shards
const remoteFilesCache = new Map<string, Record<string, string>>();
const gistSaltCache = new Map<string, string>();
const encryptedShardReuseCache = new Map<
  string,
  Map<string, { passphraseHash: string; plainHash: string; cipherJson: string }>
>();

export function clearRemoteGistCache(gistId?: string): void {
  if (gistId) {
    remoteFilesCache.delete(gistId);
    encryptedShardReuseCache.delete(gistId);
    for (const key of Array.from(gistSaltCache.keys())) {
      if (key.startsWith(`${gistId}::`)) {
        gistSaltCache.delete(key);
      }
    }
  } else {
    remoteFilesCache.clear();
    gistSaltCache.clear();
    encryptedShardReuseCache.clear();
  }
}

function getOrCreateBatchSalt(gistId: string | undefined, passphraseHash: string): string {
  if (gistId) {
    const cached = gistSaltCache.get(`${gistId}::${passphraseHash}`);
    if (cached) return cached;
  }
  const bytes = new Uint8Array(new ArrayBuffer(16));
  globalThis.crypto.getRandomValues(bytes);
  const salt = bytesToBase64(bytes);
  if (gistId) {
    gistSaltCache.set(`${gistId}::${passphraseHash}`, salt);
  }
  return salt;
}

function getLogMonthShardFilename(dateStr: string | undefined): string {
  if (typeof dateStr === 'string' && /^\d{4}-\d{2}/.test(dateStr)) {
    return `logs-${dateStr.slice(0, 7)}.json`;
  }
  return 'logs-other.json';
}

function buildSummaryMarkdown(
  payload: DriveSyncPayload,
  shardFilenames: string[],
  isEncrypted: boolean
): string {
  if (isEncrypted) {
    return [
      '# 个人数字媒体与任务时序跟踪系统 · 已加密云端存档',
      '',
      '- **隐私保护**: 已开启端到端加密（`AES-256-GCM`），云端所有任务、打卡日志与元数据均以密文存储。',
      `- **加密分片数**: ${shardFilenames.length} 个数据分片`,
      '',
      '> 请在各端设置相同的「同步加密口令」后自动解密同步；请勿手动修改或删除分片文件。',
    ].join('\n');
  }

  const inProgress = payload.tasks.filter((t) => t.status === 'in_progress').length;
  const done = payload.tasks.filter((t) => t.status === 'done').length;
  const backlog = payload.tasks.filter((t) => t.status === 'backlog').length;
  const paused = payload.tasks.filter((t) => t.status === 'paused').length;
  const totalHours =
    Math.round(
      payload.logs.reduce(
        (sum, l) => sum + (typeof l.hours === 'number' && !isNaN(l.hours) ? l.hours : 0),
        0
      ) * 10
    ) / 10;

  return [
    '# 个人数字媒体与任务时序跟踪系统 · 云端存档',
    '',
    `- **最近更新**: ${payload.updatedAt}`,
    `- **任务总计**: ${payload.tasks.length} 项（进行中 ${inProgress} · 已完成 ${done} · 未开始 ${backlog} · 搁置 ${paused}）`,
    `- **打卡记录**: ${payload.logs.length} 条（累计投入 ${totalHours.toFixed(1)}h）`,
    `- **分片文件 (${shardFilenames.length})**: ${shardFilenames.map((n) => `\`${n}\``).join(', ')}`,
    '',
    '> 本 Gist 由应用自动按月分片与增量同步维护，每条记录占一行。请勿手动删除或破坏 JSON 分片结构。',
  ].join('\n');
}

async function buildGistFilesMap(
  payload: DriveSyncPayload,
  options?: { passphrase?: string; gistId?: string }
): Promise<{
  files: Record<string, string>;
  plainMap: Record<string, string>;
  saltUsed: string | null;
  passphraseHash: string | null;
}> {
  const passphrase = options?.passphrase?.trim() || '';
  const isEncrypted = passphrase.length > 0;
  const gistId = options?.gistId;

  const plainMap: Record<string, string> = {};

  const metaObj: Record<string, unknown> = {
    version: payload.version,
    appName: payload.appName,
    updatedAt: payload.updatedAt,
  };
  if (payload.ganttGroupOrder !== undefined) {
    metaObj.ganttGroupOrder = payload.ganttGroupOrder;
  }
  plainMap[SHARD_META_FILENAME] = JSON.stringify(metaObj, null, 2);
  plainMap[SHARD_TASKS_FILENAME] = `{\n  "tasks": ${formatRecordArray(payload.tasks)}\n}`;

  const logsByShard = new Map<string, DailyLog[]>();
  for (const log of sortLogsDeterministically(payload.logs)) {
    const shardName = getLogMonthShardFilename(log.date);
    const bucket = logsByShard.get(shardName);
    if (bucket) bucket.push(log);
    else logsByShard.set(shardName, [log]);
  }

  const sortedShardNames = Array.from(logsByShard.keys()).sort();
  for (const shardName of sortedShardNames) {
    const shardLogs = logsByShard.get(shardName) ?? [];
    const monthLabel = shardName.replace(/^logs-/, '').replace(/\.json$/, '');
    plainMap[shardName] = `{\n  "month": ${JSON.stringify(monthLabel)},\n  "logs": ${formatRecordArray(shardLogs)}\n}`;
  }

  const dataShards = [SHARD_META_FILENAME, SHARD_TASKS_FILENAME, ...sortedShardNames];

  if (!isEncrypted) {
    const files: Record<string, string> = {
      ...plainMap,
      [SHARD_SUMMARY_FILENAME]: buildSummaryMarkdown(payload, dataShards, false),
    };
    return { files, plainMap, saltUsed: null, passphraseHash: null };
  }

  const passphraseHash = quickStringHash(passphrase);
  const saltUsed = getOrCreateBatchSalt(gistId, passphraseHash);
  const reuseMap = gistId ? encryptedShardReuseCache.get(gistId) : undefined;

  const encryptedEntries = await Promise.all(
    Object.entries(plainMap).map(async ([name, plainText]) => {
      const plainHash = quickStringHash(plainText);
      const cached = reuseMap?.get(name);
      if (cached && cached.passphraseHash === passphraseHash && cached.plainHash === plainHash) {
        return [name, cached.cipherJson] as const;
      }
      const cipherJson = await encryptShardText(plainText, passphrase, saltUsed);
      return [name, cipherJson] as const;
    })
  );

  const files: Record<string, string> = {
    [SHARD_SUMMARY_FILENAME]: buildSummaryMarkdown(payload, dataShards, true),
  };
  for (const [name, cipherJson] of encryptedEntries) {
    files[name] = cipherJson;
  }

  return { files, plainMap, saltUsed, passphraseHash };
}

function recordEncryptedShardCache(
  gistId: string,
  files: Record<string, string>,
  plainMap: Record<string, string>,
  saltUsed: string | null,
  passphraseHash: string | null
): void {
  if (!gistId) return;
  if (!passphraseHash || !saltUsed) {
    encryptedShardReuseCache.delete(gistId);
    return;
  }
  gistSaltCache.set(`${gistId}::${passphraseHash}`, saltUsed);
  const map = new Map<string, { passphraseHash: string; plainHash: string; cipherJson: string }>();
  for (const [name, plainText] of Object.entries(plainMap)) {
    const cipherJson = files[name];
    if (cipherJson) {
      map.set(name, {
        passphraseHash,
        plainHash: quickStringHash(plainText),
        cipherJson,
      });
    }
  }
  encryptedShardReuseCache.set(gistId, map);
}

async function readGistFileText(file: any, filename: string): Promise<string> {
  if (!file) {
    throw new Error(`Gist 中缺少文件 ${filename}`);
  }
  if (file.truncated && typeof file.raw_url === 'string') {
    const rawRes = await fetch(file.raw_url, { cache: 'no-store' });
    if (!rawRes.ok) {
      throw new Error(`读取 Gist 分片 ${filename} 完整内容失败 (${rawRes.status})`);
    }
    return await rawRes.text();
  }
  if (typeof file.content === 'string') {
    return file.content;
  }
  throw new Error(`Gist 分片 ${filename} 内容为空`);
}

async function decodeShardJson(
  rawText: string,
  filename: string,
  passphrase: string
): Promise<{ parsed: any; plainText: string; wasEncrypted: boolean; salt: string | null }> {
  let parsed: any;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error(`解析云端 ${filename} 失败`);
  }

  if (isEncryptedEnvelope(parsed)) {
    if (!passphrase) {
      throw new GistSyncError(
        '云端存档已启用端到端加密，请先填写「同步加密口令」后再同步',
        'E2EE_PASSPHRASE_REQUIRED'
      );
    }
    const plainText = await decryptEnvelope(parsed, passphrase);
    let decryptedParsed: any;
    try {
      decryptedParsed = JSON.parse(plainText);
    } catch {
      throw new Error(`解密后的云端 ${filename} JSON 结构异常`);
    }
    return {
      parsed: decryptedParsed,
      plainText,
      wasEncrypted: true,
      salt: parsed.salt,
    };
  }

  return {
    parsed,
    plainText: rawText,
    wasEncrypted: false,
    salt: null,
  };
}

export async function parseGistResponse(
  gistJson: any,
  passphraseInput?: string
): Promise<GistFileInfo> {
  const passphrase = passphraseInput?.trim() || '';
  const wantsEncryption = passphrase.length > 0;
  const gistId = String(gistJson?.id ?? '');
  const filesObj: Record<string, any> = gistJson?.files ?? {};
  const hasTasksFile = Object.prototype.hasOwnProperty.call(filesObj, SHARD_TASKS_FILENAME);
  const hasMetaFile = Object.prototype.hasOwnProperty.call(filesObj, SHARD_META_FILENAME);
  const hasLegacyFile = Object.prototype.hasOwnProperty.call(filesObj, GIST_DATA_FILENAME);

  let payload: DriveSyncPayload | null = null;
  let shardCount = 0;
  let isEncrypted = false;
  let needsShardMigration = false;
  let needsEncryptionMigration = false;

  if (hasTasksFile || hasMetaFile) {
    const logShardNames = Object.keys(filesObj).filter(isShardLogFilename).sort();
    const readEntries: Array<{ name: string; file: any }> = [];
    if (hasMetaFile) readEntries.push({ name: SHARD_META_FILENAME, file: filesObj[SHARD_META_FILENAME] });
    if (hasTasksFile) readEntries.push({ name: SHARD_TASKS_FILENAME, file: filesObj[SHARD_TASKS_FILENAME] });
    for (const name of logShardNames) {
      readEntries.push({ name, file: filesObj[name] });
    }

    const rawTexts = await Promise.all(
      readEntries.map(async (entry) => ({
        name: entry.name,
        text: await readGistFileText(entry.file, entry.name),
      }))
    );

    const decodedEntries = await Promise.all(
      rawTexts.map(async ({ name, text }) => ({
        name,
        rawText: text,
        ...(await decodeShardJson(text, name, passphrase)),
      }))
    );

    const cacheMap: Record<string, string> = {};
    const plainMap: Record<string, string> = {};
    let discoveredSalt: string | null = null;
    let hasEncryptedShard = false;
    let hasPlaintextShard = false;

    const decodedByName = new Map<string, (typeof decodedEntries)[number]>();
    for (const item of decodedEntries) {
      cacheMap[item.name] = item.rawText;
      plainMap[item.name] = item.plainText;
      decodedByName.set(item.name, item);
      if (item.wasEncrypted) {
        hasEncryptedShard = true;
        if (!discoveredSalt && item.salt) discoveredSalt = item.salt;
      } else {
        hasPlaintextShard = true;
      }
    }

    if (
      filesObj[SHARD_SUMMARY_FILENAME] &&
      !filesObj[SHARD_SUMMARY_FILENAME].truncated &&
      typeof filesObj[SHARD_SUMMARY_FILENAME].content === 'string'
    ) {
      cacheMap[SHARD_SUMMARY_FILENAME] = filesObj[SHARD_SUMMARY_FILENAME].content;
    }
    if (hasLegacyFile) {
      cacheMap[GIST_DATA_FILENAME] = '';
      needsShardMigration = true;
    }

    isEncrypted = hasEncryptedShard;
    if (wantsEncryption && hasPlaintextShard) {
      needsEncryptionMigration = true;
    }

    const metaParsed = decodedByName.get(SHARD_META_FILENAME)?.parsed ?? {};

    let tasks: TaskItem[] = [];
    const tasksEntry = decodedByName.get(SHARD_TASKS_FILENAME);
    if (tasksEntry) {
      const extracted = Array.isArray(tasksEntry.parsed)
        ? tasksEntry.parsed
        : tasksEntry.parsed?.tasks;
      if (!Array.isArray(extracted)) {
        throw new Error(`云端 ${SHARD_TASKS_FILENAME} 数据结构异常`);
      }
      tasks = extracted;
    }

    const allLogs: DailyLog[] = [];
    for (const shardName of logShardNames) {
      const shardEntry = decodedByName.get(shardName);
      if (!shardEntry) continue;
      const extractedLogs = Array.isArray(shardEntry.parsed)
        ? shardEntry.parsed
        : shardEntry.parsed?.logs;
      if (!Array.isArray(extractedLogs)) {
        throw new Error(`云端 ${shardName} 数据结构异常`);
      }
      allLogs.push(...extractedLogs);
    }

    if (hasTasksFile) {
      payload = {
        version: typeof metaParsed?.version === 'number' ? metaParsed.version : 1,
        appName:
          typeof metaParsed?.appName === 'string'
            ? metaParsed.appName
            : '个人数字媒体与任务时序跟踪系统',
        updatedAt:
          typeof metaParsed?.updatedAt === 'string'
            ? metaParsed.updatedAt
            : String(gistJson?.updated_at ?? new Date().toISOString()),
        tasks,
        logs: sortLogsDeterministically(allLogs),
        ganttGroupOrder: Array.isArray(metaParsed?.ganttGroupOrder)
          ? metaParsed.ganttGroupOrder
          : undefined,
      };
      shardCount = logShardNames.length + (hasMetaFile ? 1 : 0) + 1;
      if (gistId) {
        remoteFilesCache.set(gistId, cacheMap);
        if (wantsEncryption && discoveredSalt) {
          recordEncryptedShardCache(
            gistId,
            cacheMap,
            plainMap,
            discoveredSalt,
            quickStringHash(passphrase)
          );
        }
      }
    }
  } else if (hasLegacyFile) {
    const rawText = await readGistFileText(filesObj[GIST_DATA_FILENAME], GIST_DATA_FILENAME);
    if (rawText.trim().length > 0) {
      const decoded = await decodeShardJson(rawText, GIST_DATA_FILENAME, passphrase);
      if (isValidPayload(decoded.parsed)) {
        payload = decoded.parsed;
        isEncrypted = decoded.wasEncrypted;
        needsShardMigration = true;
        if (wantsEncryption && !decoded.wasEncrypted) {
          needsEncryptionMigration = true;
        }
        shardCount = 1;
      }
    }
    if (gistId) {
      remoteFilesCache.set(gistId, { [GIST_DATA_FILENAME]: rawText });
    }
  }

  return {
    id: gistId,
    description: String(gistJson?.description ?? ''),
    updatedAt: String(gistJson?.updated_at ?? ''),
    htmlUrl: String(gistJson?.html_url ?? ''),
    payload,
    shardCount,
    isEncrypted,
    needsShardMigration,
    needsEncryptionMigration,
  };
}

export async function getGistById(
  token: string,
  gistId: string,
  passphrase?: string
): Promise<GistFileInfo> {
  const res = await fetch(`${GITHUB_API_BASE}/gists/${encodeURIComponent(gistId.trim())}`, {
    method: 'GET',
    cache: 'no-store',
    headers: buildGitHubHeaders(token),
  });

  if (!res.ok) {
    throw new Error(await parseGitHubError(res, '读取 GitHub Gist 失败'));
  }

  const gistJson = await res.json();
  return parseGistResponse(gistJson, passphrase);
}

export async function findExistingTrackerGist(
  token: string,
  passphrase?: string
): Promise<GistFileInfo | null> {
  const res = await fetch(`${GITHUB_API_BASE}/gists?per_page=100`, {
    method: 'GET',
    cache: 'no-store',
    headers: buildGitHubHeaders(token),
  });

  if (!res.ok) {
    throw new Error(await parseGitHubError(res, '查询 GitHub Gist 列表失败'));
  }

  const gists = await res.json();
  if (!Array.isArray(gists) || gists.length === 0) return null;

  const matching = gists
    .filter((g: any) => isTrackerGistFiles(g?.files))
    .sort((a: any, b: any) => {
      const ta = a?.updated_at ? new Date(a.updated_at).getTime() : 0;
      const tb = b?.updated_at ? new Date(b.updated_at).getTime() : 0;
      return tb - ta;
    });

  if (matching.length === 0) return null;
  return getGistById(token, String(matching[0].id), passphrase);
}

export async function createTrackerGist(
  token: string,
  data: { tasks: TaskItem[]; logs: DailyLog[]; ganttGroupOrder?: string[] },
  passphrase?: string
): Promise<GistFileInfo> {
  const payload = buildSyncPayload(data);
  const { files: nextFiles, plainMap, saltUsed, passphraseHash } = await buildGistFilesMap(
    payload,
    { passphrase }
  );
  const bodyFiles: Record<string, { content: string }> = {};
  for (const [name, content] of Object.entries(nextFiles)) {
    bodyFiles[name] = { content };
  }

  const res = await fetch(`${GITHUB_API_BASE}/gists`, {
    method: 'POST',
    cache: 'no-store',
    headers: buildGitHubHeaders(token, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      description: '个人数字媒体与任务时序跟踪系统 - 按月分片自动同步数据 (请勿手动删除)',
      public: false,
      files: bodyFiles,
    }),
  });

  if (!res.ok) {
    throw new Error(await parseGitHubError(res, '创建 GitHub Gist 失败'));
  }

  const gistJson = await res.json();
  const gistId = String(gistJson?.id ?? '');
  if (gistId) {
    remoteFilesCache.set(gistId, nextFiles);
    recordEncryptedShardCache(gistId, nextFiles, plainMap, saltUsed, passphraseHash);
  }
  const shardCount = Object.keys(nextFiles).filter(
    (n) => n !== SHARD_SUMMARY_FILENAME
  ).length;

  return {
    id: gistId,
    description: String(gistJson?.description ?? ''),
    updatedAt: String(gistJson?.updated_at ?? payload.updatedAt),
    htmlUrl: String(gistJson?.html_url ?? ''),
    payload,
    shardCount,
    isEncrypted: Boolean(passphrase && passphrase.trim().length > 0),
    needsShardMigration: false,
    needsEncryptionMigration: false,
  };
}

async function fetchRemoteFileEntriesForPatch(
  token: string,
  gistId: string
): Promise<Record<string, string | null>> {
  const res = await fetch(`${GITHUB_API_BASE}/gists/${encodeURIComponent(gistId.trim())}`, {
    method: 'GET',
    cache: 'no-store',
    headers: buildGitHubHeaders(token),
  });

  if (!res.ok) {
    throw new Error(await parseGitHubError(res, '读取 GitHub Gist 元信息失败'));
  }

  const gistJson = await res.json();
  const filesObj = gistJson?.files ?? {};
  const result: Record<string, string | null> = {};
  for (const [name, info] of Object.entries<any>(filesObj)) {
    result[name] = !info?.truncated && typeof info?.content === 'string' ? info.content : null;
  }
  return result;
}

export async function updateTrackerGist(
  token: string,
  gistId: string,
  data: { tasks: TaskItem[]; logs: DailyLog[]; ganttGroupOrder?: string[] },
  passphrase?: string
): Promise<GistFileInfo> {
  const cleanId = gistId.trim();
  const payload = buildSyncPayload(data);
  const { files: nextFiles, plainMap, saltUsed, passphraseHash } = await buildGistFilesMap(
    payload,
    { passphrase, gistId: cleanId }
  );

  const prevFiles: Record<string, string | null> =
    remoteFilesCache.get(cleanId) ?? (await fetchRemoteFileEntriesForPatch(token, cleanId));

  const patchFiles: Record<string, { content: string } | null> = {};

  for (const [name, content] of Object.entries(nextFiles)) {
    if (prevFiles[name] !== content) {
      patchFiles[name] = { content };
    }
  }

  for (const oldName of Object.keys(prevFiles)) {
    if (isManagedRemoteFilename(oldName) && !Object.prototype.hasOwnProperty.call(nextFiles, oldName)) {
      patchFiles[oldName] = null;
    }
  }

  let updatedAt = payload.updatedAt;
  let description = '个人数字媒体与任务时序跟踪系统 - 按月分片自动同步数据 (请勿手动删除)';
  let htmlUrl = '';

  if (Object.keys(patchFiles).length > 0) {
    const res = await fetch(`${GITHUB_API_BASE}/gists/${encodeURIComponent(cleanId)}`, {
      method: 'PATCH',
      cache: 'no-store',
      headers: buildGitHubHeaders(token, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        files: patchFiles,
      }),
    });

    if (!res.ok) {
      throw new Error(await parseGitHubError(res, '更新 GitHub Gist 失败'));
    }

    const gistJson = await res.json();
    updatedAt = String(gistJson?.updated_at ?? updatedAt);
    description = String(gistJson?.description ?? description);
    htmlUrl = String(gistJson?.html_url ?? '');
  }

  remoteFilesCache.set(cleanId, nextFiles);
  recordEncryptedShardCache(cleanId, nextFiles, plainMap, saltUsed, passphraseHash);
  const shardCount = Object.keys(nextFiles).filter(
    (n) => n !== SHARD_SUMMARY_FILENAME
  ).length;

  return {
    id: cleanId,
    description,
    updatedAt,
    htmlUrl,
    payload,
    shardCount,
    isEncrypted: Boolean(passphrase && passphrase.trim().length > 0),
    needsShardMigration: false,
    needsEncryptionMigration: false,
  };
}
