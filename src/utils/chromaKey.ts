/**
 * Extracts transparent alpha from a chroma-key green screen background (#00FF00) via
 * 4-edge BFS flood-fill + enclosed neon-green gap removal + boundary despill & feathering.
 */
export function removeGreenScreenFromCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): void {
  if (width <= 0 || height <= 0) return;
  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;

  // Skip if all 4 corners are already transparent (already processed PNG)
  const cornerIndices = [
    0,
    (width - 1) * 4,
    (height - 1) * width * 4,
    ((height - 1) * width + (width - 1)) * 4,
  ];
  if (cornerIndices.every((idx) => data[idx + 3] < 16)) {
    return;
  }

  const total = width * height;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);

  const isChromaGreen = (pixelIdx: number): boolean => {
    const p = pixelIdx * 4;
    const a = data[p + 3];
    if (a < 16) return true;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    const maxRB = Math.max(r, b);
    return g >= 65 && g - maxRB >= 20 && g > r * 1.15 && g > b * 1.15;
  };

  const isEnclosedSeed = (pixelIdx: number): boolean => {
    const p = pixelIdx * 4;
    const a = data[p + 3];
    if (a < 16) return false;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    const maxRB = Math.max(r, b);
    return g >= 115 && g - maxRB >= 42 && g > r * 1.32 && g > b * 1.32;
  };

  const floodFromSeed = (seedIdx: number) => {
    if (visited[seedIdx]) return;
    let head = 0;
    let tail = 0;
    visited[seedIdx] = 1;
    queue[tail++] = seedIdx;

    while (head < tail) {
      const cur = queue[head++];
      const cx = cur % width;
      const cy = (cur - cx) / width;

      const neighbors = [
        cx > 0 ? cur - 1 : -1,
        cx + 1 < width ? cur + 1 : -1,
        cy > 0 ? cur - width : -1,
        cy + 1 < height ? cur + width : -1,
      ];
      for (let k = 0; k < 4; k++) {
        const nIdx = neighbors[k];
        if (nIdx >= 0 && !visited[nIdx] && isChromaGreen(nIdx)) {
          visited[nIdx] = 1;
          queue[tail++] = nIdx;
        }
      }
    }
  };

  // 1. Seed all 4 outer edges
  for (let x = 0; x < width; x++) {
    const top = x;
    if (isChromaGreen(top)) floodFromSeed(top);
    if (height > 1) {
      const bot = (height - 1) * width + x;
      if (isChromaGreen(bot)) floodFromSeed(bot);
    }
  }
  for (let y = 1; y < height - 1; y++) {
    const left = y * width;
    if (isChromaGreen(left)) floodFromSeed(left);
    if (width > 1) {
      const right = y * width + (width - 1);
      if (isChromaGreen(right)) floodFromSeed(right);
    }
  }

  // 2. Flood-fill enclosed chroma-green pockets (hair/neck/arm gaps)
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      if (!visited[idx] && isEnclosedSeed(idx)) {
        floodFromSeed(idx);
      }
    }
  }

  for (let i = 0; i < total; i++) {
    if (visited[i] === 1) {
      data[i * 4 + 3] = 0;
    }
  }

  // 3. 2-ring boundary feathering + green spill suppression (handles JPEG 2px ringing)
  const ring1 = new Uint8Array(total);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (visited[idx] === 1) continue;
      let hasBg = false;
      for (let dy = -1; dy <= 1 && !hasBg; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= height) continue;
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          if (nx >= 0 && nx < width && visited[ny * width + nx] === 1) {
            hasBg = true;
            break;
          }
        }
      }
      if (hasBg) ring1[idx] = 1;
    }
  }

  const ring2 = new Uint8Array(total);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (visited[idx] === 1 || ring1[idx] === 1) continue;
      if (
        (x > 0 && ring1[idx - 1] === 1) ||
        (x + 1 < width && ring1[idx + 1] === 1) ||
        (y > 0 && ring1[idx - width] === 1) ||
        (y + 1 < height && ring1[idx + width] === 1)
      ) {
        ring2[idx] = 1;
      }
    }
  }

  for (let i = 0; i < total; i++) {
    if (ring1[i] === 1) {
      const p = i * 4;
      const a = data[p + 3];
      if (a === 0) continue;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const maxRB = Math.max(r, b);
      const greenExcess = g - maxRB;
      if (greenExcess > 6) {
        const alphaFactor = Math.max(0, Math.min(1, 1 - (greenExcess - 6) / 28));
        const newA = Math.round(a * alphaFactor);
        if (newA === 0) {
          data[p + 3] = 0;
        } else {
          const targetG = maxRB < 85 ? Math.round(maxRB * 0.96) : maxRB;
          data[p + 1] = Math.min(g, targetG);
          data[p + 3] = newA;
        }
      }
    } else if (ring2[i] === 1) {
      const p = i * 4;
      const a = data[p + 3];
      if (a === 0) continue;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const maxRB = Math.max(r, b);
      const greenExcess = g - maxRB;
      if (greenExcess > 8) {
        const alphaFactor = Math.max(0.25, Math.min(1, 1 - (greenExcess - 8) / 48));
        data[p + 1] = Math.min(g, maxRB);
        data[p + 3] = Math.round(a * alphaFactor);
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

export function renderImageToDataUrl(
  img: HTMLImageElement,
  options: {
    maxDim: number;
    removeGreenBg: boolean;
    outputMime: 'image/png' | 'image/jpeg';
    quality?: number;
  }
): string {
  const { maxDim, removeGreenBg, outputMime, quality = 0.86 } = options;
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('无法初始化图像处理画布');
  }
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  if (removeGreenBg) {
    removeGreenScreenFromCanvas(ctx, canvas.width, canvas.height);
    return canvas.toDataURL('image/png');
  }
  return canvas.toDataURL(outputMime, quality);
}

/**
 * Compresses/resizes uploaded local images so base64 DataURLs fit safely in localStorage,
 * and optionally extracts a transparent PNG background from chroma-key green screen sprites.
 */
export function readAndCompressImage(
  file: File,
  options: { maxDim?: number; removeGreenBg?: boolean } = {}
): Promise<string> {
  const { maxDim = 1280, removeGreenBg = false } = options;
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('文件读取失败'));
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const img = new Image();
      img.onerror = () => resolve(dataUrl);
      img.onload = () => {
        if (
          !removeGreenBg &&
          img.width <= maxDim &&
          img.height <= maxDim &&
          file.size <= 400 * 1024
        ) {
          resolve(dataUrl);
          return;
        }
        try {
          const isPng = file.type === 'image/png' || removeGreenBg;
          resolve(
            renderImageToDataUrl(img, {
              maxDim,
              removeGreenBg,
              outputMime: isPng ? 'image/png' : 'image/jpeg',
            })
          );
        } catch {
          resolve(dataUrl);
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function removeGreenScreenFromUrl(src: string, maxDim = 860): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onerror = () => reject(new Error('图片加载失败，无法执行去绿幕'));
    img.onload = () => {
      try {
        resolve(
          renderImageToDataUrl(img, {
            maxDim,
            removeGreenBg: true,
            outputMime: 'image/png',
          })
        );
      } catch {
        reject(new Error('外链图片受跨域限制无法读取像素，请先下载到本地后上传去绿幕'));
      }
    };
    img.src = src;
  });
}
