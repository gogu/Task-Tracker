import { EncryptedShardEnvelope, GistSyncError } from './types';

/* ───────────── Optional End-to-End Encryption (Web Crypto PBKDF2 + AES-GCM) ───────────── */

export const E2EE_ALGORITHM = 'PBKDF2-SHA256-AES256-GCM';
export const E2EE_DEFAULT_ITERATIONS = 150_000;

export function isEncryptedEnvelope(parsed: any): parsed is EncryptedShardEnvelope {
  return (
    !!parsed &&
    parsed.__e2ee === 1 &&
    typeof parsed.salt === 'string' &&
    typeof parsed.iv === 'string' &&
    typeof parsed.ct === 'string'
  );
}

function getSubtleCrypto(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new GistSyncError(
      '当前浏览器环境不支持 Web Crypto 加密（请通过 HTTPS 或 localhost 访问）',
      'E2EE_UNSUPPORTED'
    );
  }
  return subtle;
}

export function bytesToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

const derivedKeyCache = new Map<string, Promise<CryptoKey>>();

function deriveAesGcmKey(
  passphrase: string,
  saltBase64: string,
  iterations: number
): Promise<CryptoKey> {
  const cacheKey = `${passphrase}\u0000${saltBase64}\u0000${iterations}`;
  const existing = derivedKeyCache.get(cacheKey);
  if (existing) return existing;

  const subtle = getSubtleCrypto();
  const promise = (async () => {
    const keyMaterial = await subtle.importKey(
      'raw',
      new TextEncoder().encode(passphrase),
      'PBKDF2',
      false,
      ['deriveKey']
    );
    return subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: base64ToBytes(saltBase64),
        iterations,
        hash: 'SHA-256',
      },
      keyMaterial,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  })();

  promise.catch(() => {
    derivedKeyCache.delete(cacheKey);
  });
  derivedKeyCache.set(cacheKey, promise);
  return promise;
}

export async function encryptShardText(
  plainText: string,
  passphrase: string,
  saltBase64: string
): Promise<string> {
  const subtle = getSubtleCrypto();
  const key = await deriveAesGcmKey(passphrase, saltBase64, E2EE_DEFAULT_ITERATIONS);
  const iv = new Uint8Array(new ArrayBuffer(12));
  globalThis.crypto.getRandomValues(iv);
  const plainBytes = new TextEncoder().encode(plainText);
  const cipherBuffer = await subtle.encrypt({ name: 'AES-GCM', iv }, key, plainBytes);
  const envelope: EncryptedShardEnvelope = {
    __e2ee: 1,
    alg: E2EE_ALGORITHM,
    iter: E2EE_DEFAULT_ITERATIONS,
    salt: saltBase64,
    iv: bytesToBase64(iv),
    ct: bytesToBase64(new Uint8Array(cipherBuffer)),
  };
  return JSON.stringify(envelope);
}

export async function decryptEnvelope(
  envelope: EncryptedShardEnvelope,
  passphrase: string
): Promise<string> {
  const subtle = getSubtleCrypto();
  const iterations =
    typeof envelope.iter === 'number' && envelope.iter >= 1000
      ? envelope.iter
      : E2EE_DEFAULT_ITERATIONS;
  const key = await deriveAesGcmKey(passphrase, envelope.salt, iterations);
  try {
    const plainBuffer = await subtle.decrypt(
      { name: 'AES-GCM', iv: base64ToBytes(envelope.iv) },
      key,
      base64ToBytes(envelope.ct)
    );
    return new TextDecoder().decode(plainBuffer);
  } catch {
    throw new GistSyncError(
      '同步加密口令不正确（解密校验失败），请核对口令后重试',
      'E2EE_WRONG_PASSPHRASE'
    );
  }
}
