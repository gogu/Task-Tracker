import { NPC_IMAGE_CACHE_NAME } from '../../constants/storageKeys';
import { NpcConfig, NpcExpression } from './presets';
import { collectMotionPatchUrls } from './motionRegistry';

// ── Persistent NPC Image Cache + Active-Config Bitmap Pool ───────────────────

const blobUrlCache = new Map<string, string>();
const inflightImagePromises = new Map<string, Promise<string>>();
const decodedImagePool = new Map<string, HTMLImageElement>();
let activeConfigUrls = new Set<string>();

async function pinAndDecodeImage(src: string): Promise<boolean> {
  if (typeof window === 'undefined' || !src) return false;
  if (decodedImagePool.has(src)) return true;

  return new Promise<boolean>((resolve) => {
    let settled = false;
    const img = new Image();
    img.decoding = 'async';

    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      if (ok) {
        decodedImagePool.set(src, img);
      }
      resolve(ok);
    };

    const decodeAndFinish = () => {
      if (typeof img.decode === 'function') {
        img.decode().then(() => finish(true)).catch(() => finish(true));
      } else {
        finish(true);
      }
    };

    img.onload = decodeAndFinish;
    img.onerror = () => finish(false);
    img.src = src;

    if (img.complete && img.naturalWidth > 0) {
      decodeAndFinish();
    }
  });
}

export function resolveCachedNpcImageUrl(src: string): string {
  if (!src || src.startsWith('data:') || src.startsWith('blob:')) return src;
  return blobUrlCache.get(src) || src;
}

export function isNpcImageReady(src: string): boolean {
  if (!src) return false;
  if (src.startsWith('data:') || src.startsWith('blob:')) return true;
  const cachedBlob = blobUrlCache.get(src);
  if (cachedBlob && decodedImagePool.has(cachedBlob)) return true;
  return decodedImagePool.has(src);
}

function evictCachedNpcImage(src: string): void {
  const oldBlobUrl = blobUrlCache.get(src);
  if (oldBlobUrl) {
    blobUrlCache.delete(src);
    decodedImagePool.delete(oldBlobUrl);
    if (typeof window !== 'undefined') {
      // Delay revocation slightly so mounted <img> nodes swap cleanly without flicker
      globalThis.setTimeout(() => {
        URL.revokeObjectURL(oldBlobUrl);
      }, 5000);
    }
  }
  decodedImagePool.delete(src);
  inflightImagePromises.delete(src);
}

export function preloadAndCacheNpcImage(src: string, forceRefresh = false): Promise<string> {
  if (!src || typeof window === 'undefined') {
    return Promise.resolve(src);
  }

  if (src.startsWith('data:') || src.startsWith('blob:')) {
    return pinAndDecodeImage(src).then(() => src);
  }

  if (forceRefresh) {
    evictCachedNpcImage(src);
  } else {
    const cachedBlob = blobUrlCache.get(src);
    if (cachedBlob) {
      return pinAndDecodeImage(cachedBlob).then(() => cachedBlob);
    }

    const inflight = inflightImagePromises.get(src);
    if (inflight) {
      return inflight;
    }
  }

  const promise = (async () => {
    try {
      let response: Response | undefined;
      let cache: Cache | undefined;

      if ('caches' in window) {
        try {
          cache = await window.caches.open(NPC_IMAGE_CACHE_NAME);
          if (forceRefresh) {
            await cache.delete(src);
          } else {
            const matched = await cache.match(src);
            if (matched && matched.ok) {
              response = matched;
            }
          }
        } catch {
          // Cache Storage may be disabled in private browsing contexts
        }
      }

      if (!response) {
        const fetched = await fetch(src, { cache: forceRefresh ? 'reload' : 'default' });
        if (!fetched.ok) {
          throw new Error(`HTTP ${fetched.status}`);
        }
        if (cache) {
          try {
            await cache.put(src, fetched.clone());
          } catch {
            // Ignore quota or opaque storage errors
          }
        }
        response = fetched;
      }

      const blob = await response.blob();
      if (blob.size > 0 && (!blob.type || blob.type.startsWith('image/'))) {
        const objectUrl = URL.createObjectURL(blob);
        blobUrlCache.set(src, objectUrl);
        await pinAndDecodeImage(objectUrl);
        return objectUrl;
      }
    } catch {
      // Fall back to direct HTMLImageElement preload (e.g. non-CORS custom URLs)
    }

    await pinAndDecodeImage(src);
    return src;
  })().finally(() => {
    if (inflightImagePromises.get(src) === promise) {
      inflightImagePromises.delete(src);
    }
  });

  inflightImagePromises.set(src, promise);
  return promise;
}

function collectActiveConfigUrls(config: NpcConfig): Set<string> {
  const next = new Set<string>();
  Object.values(config.expressions).forEach((url) => {
    if (url) next.add(url);
  });
  collectMotionPatchUrls(config).forEach((url) => {
    if (url) next.add(url);
  });
  if (config.displayMode === 'sprite') {
    next.add(config.customBgUrl || './npc/bg-starry-loft.jpg');
  }
  return next;
}

function evictInactiveCachedImages(nextActiveUrls: Set<string>): void {
  for (const cachedSrc of Array.from(blobUrlCache.keys())) {
    if (!nextActiveUrls.has(cachedSrc)) {
      evictCachedNpcImage(cachedSrc);
    }
  }
  for (const poolKey of Array.from(decodedImagePool.keys())) {
    if (poolKey.startsWith('blob:')) continue;
    if (!nextActiveUrls.has(poolKey)) {
      decodedImagePool.delete(poolKey);
    }
  }
}

export function preloadNpcConfigAssets(
  config: NpcConfig,
  priorityExpression: NpcExpression = 'normal',
  onUpdate?: () => void,
  forceRefresh = false
): void {
  if (typeof window === 'undefined') return;

  activeConfigUrls = collectActiveConfigUrls(config);
  evictInactiveCachedImages(activeConfigUrls);

  const priorityUrls: string[] = [];
  const primaryExprUrl = config.expressions[priorityExpression] || config.expressions.normal;
  if (primaryExprUrl) priorityUrls.push(primaryExprUrl);
  if (config.displayMode === 'sprite') {
    priorityUrls.push(config.customBgUrl || './npc/bg-starry-loft.jpg');
  }

  const secondaryUrls = Array.from(
    new Set(
      [...Object.values(config.expressions), ...collectMotionPatchUrls(config)].filter(
        (url) => Boolean(url) && !priorityUrls.includes(url)
      )
    )
  );

  const loadOne = (url: string) => {
    const alreadyHadBlob = !forceRefresh && blobUrlCache.has(url);
    void preloadAndCacheNpcImage(url, forceRefresh).then(() => {
      // Guard against stale async completion after switching to another preset
      if (!activeConfigUrls.has(url)) {
        evictCachedNpcImage(url);
        return;
      }
      if (forceRefresh || !alreadyHadBlob || blobUrlCache.has(url)) {
        onUpdate?.();
      }
    });
  };

  Array.from(new Set(priorityUrls)).forEach(loadOne);
  secondaryUrls.forEach(loadOne);
}

export function refreshNpcConfigImageCache(
  config: NpcConfig,
  priorityExpression: NpcExpression = 'normal',
  onUpdate?: () => void
): void {
  preloadNpcConfigAssets(config, priorityExpression, onUpdate, true);
}
