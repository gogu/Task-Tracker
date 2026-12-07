import type { NpcConfig } from './presets';
import type { NpcSpriteMotionSpec } from './motionTimeline';

/**
 * Declarative registry mapping standardized base sprite URLs to their
 * local differential patches (blink half/closed & micro-expression overlays).
 *
 * Binding by exact base URL guarantees that if a user uploads a custom sprite
 * to replace an expression slot, built-in eye patches are automatically disabled
 * instead of floating over the wrong face.
 */
export const NPC_SPRITE_MOTION_REGISTRY: Record<string, NpcSpriteMotionSpec> = {
  './npc/momo-normal.png': {
    canvasWidth: 764,
    canvasHeight: 1024,
    blinkProfile: 'normal',
    blinkHalf: {
      src: './npc/patches/momo-normal-blink-half.webp',
      rect: { x: 0.370419, y: 0.200195, w: 0.310209, h: 0.120117 },
    },
    blinkClosed: {
      src: './npc/patches/momo-normal-blink-closed.webp',
      rect: { x: 0.370419, y: 0.200195, w: 0.310209, h: 0.120117 },
    },
    micro: {
      src: './npc/patches/momo-normal-micro.webp',
      rect: { x: 0.359948, y: 0.165039, w: 0.329843, h: 0.205078 },
      minIntervalMs: 9000,
      maxIntervalMs: 16000,
      holdMinMs: 2000,
      holdMaxMs: 3200,
      fadeMs: 300,
      triggerOnInteract: true,
    },
  },
  './npc/momo-happy.png': {
    canvasWidth: 764,
    canvasHeight: 1024,
    blinkProfile: 'lively',
    blinkClosed: {
      src: './npc/patches/momo-happy-blink-closed.webp',
      rect: { x: 0.400524, y: 0.200195, w: 0.299738, h: 0.129883 },
    },
    micro: {
      src: './npc/patches/momo-happy-micro.webp',
      rect: { x: 0.390052, y: 0.160156, w: 0.319372, h: 0.200195 },
      minIntervalMs: 8500,
      maxIntervalMs: 14500,
      holdMinMs: 1800,
      holdMaxMs: 2800,
      fadeMs: 280,
      triggerOnInteract: true,
    },
  },
  './npc/momo-thinking.png': {
    canvasWidth: 764,
    canvasHeight: 1024,
    blinkProfile: 'focused',
    blinkHalf: {
      src: './npc/patches/momo-thinking-blink-half.webp',
      rect: { x: 0.390052, y: 0.209961, w: 0.290576, h: 0.139648 },
    },
    blinkClosed: {
      src: './npc/patches/momo-thinking-blink-closed.webp',
      rect: { x: 0.390052, y: 0.209961, w: 0.290576, h: 0.139648 },
    },
    micro: {
      src: './npc/patches/momo-thinking-micro.webp',
      rect: { x: 0.379581, y: 0.169922, w: 0.310209, h: 0.19043 },
      minIntervalMs: 8000,
      maxIntervalMs: 14000,
      holdMinMs: 2000,
      holdMaxMs: 3200,
      fadeMs: 260,
      triggerOnInteract: true,
    },
  },
  // momo-cheer.png already has joyful closed (^ ^) eyes; momo-sleepy.png is peacefully asleep.
  // Both use anchored expression CSS micro-motion without artificial eye blinking.
  './npc/momo-cheer.png': {
    canvasWidth: 764,
    canvasHeight: 1024,
    blinkProfile: 'none',
  },
  './npc/momo-sleepy.png': {
    canvasWidth: 764,
    canvasHeight: 1024,
    blinkProfile: 'none',
  },
  // ── Rin (neon_alley) ───────────────────────────────────────────────────────
  './npc/rin-normal.png': {
    canvasWidth: 764,
    canvasHeight: 1024,
    blinkProfile: 'normal',
    blinkHalf: {
      src: './npc/patches/rin-normal-blink-half.webp',
      rect: { x: 0.269634, y: 0.174805, w: 0.320681, h: 0.120117 },
    },
    blinkClosed: {
      src: './npc/patches/rin-normal-blink-closed.webp',
      rect: { x: 0.269634, y: 0.174805, w: 0.320681, h: 0.120117 },
    },
    micro: {
      src: './npc/patches/rin-normal-micro.webp',
      rect: { x: 0.260471, y: 0.160156, w: 0.329843, h: 0.179688 },
      minIntervalMs: 9000,
      maxIntervalMs: 15500,
      holdMinMs: 2000,
      holdMaxMs: 3200,
      fadeMs: 260,
      triggerOnInteract: true,
    },
  },
  './npc/rin-happy.png': {
    canvasWidth: 764,
    canvasHeight: 1024,
    blinkProfile: 'lively',
    blinkHalf: {
      src: './npc/patches/rin-happy-blink-half.webp',
      rect: { x: 0.269634, y: 0.200195, w: 0.310209, h: 0.115234 },
    },
    blinkClosed: {
      src: './npc/patches/rin-happy-blink-closed.webp',
      rect: { x: 0.269634, y: 0.200195, w: 0.310209, h: 0.115234 },
    },
    micro: {
      src: './npc/patches/rin-happy-micro.webp',
      rect: { x: 0.260471, y: 0.18457, w: 0.319372, h: 0.175781 },
      minIntervalMs: 8500,
      maxIntervalMs: 14500,
      holdMinMs: 1800,
      holdMaxMs: 2900,
      fadeMs: 260,
      triggerOnInteract: true,
    },
  },
  './npc/rin-thinking.png': {
    canvasWidth: 764,
    canvasHeight: 1024,
    blinkProfile: 'focused',
    blinkHalf: {
      src: './npc/patches/rin-thinking-blink-half.webp',
      rect: { x: 0.269634, y: 0.224609, w: 0.310209, h: 0.110352 },
    },
    blinkClosed: {
      src: './npc/patches/rin-thinking-blink-closed.webp',
      rect: { x: 0.269634, y: 0.224609, w: 0.310209, h: 0.110352 },
    },
    micro: {
      src: './npc/patches/rin-thinking-micro.webp',
      rect: { x: 0.260471, y: 0.205078, w: 0.319372, h: 0.139648 },
      minIntervalMs: 8000,
      maxIntervalMs: 14000,
      holdMinMs: 2000,
      holdMaxMs: 3200,
      fadeMs: 260,
      triggerOnInteract: true,
    },
  },
  './npc/rin-cheer.png': {
    canvasWidth: 764,
    canvasHeight: 1024,
    blinkProfile: 'none',
  },
  './npc/rin-sleepy.png': {
    canvasWidth: 764,
    canvasHeight: 1024,
    blinkProfile: 'none',
  },
};

export function getSpriteMotionSpec(rawUrl: string | undefined): NpcSpriteMotionSpec | null {
  if (!rawUrl) return null;
  return NPC_SPRITE_MOTION_REGISTRY[rawUrl] ?? null;
}

export function collectMotionPatchUrls(config: NpcConfig): string[] {
  if (config.enableMotion === false) return [];
  const urls = new Set<string>();
  Object.values(config.expressions).forEach((exprUrl) => {
    const spec = getSpriteMotionSpec(exprUrl);
    if (!spec) return;
    if (spec.blinkHalf?.src) urls.add(spec.blinkHalf.src);
    if (spec.blinkClosed?.src) urls.add(spec.blinkClosed.src);
    if (spec.micro?.src) urls.add(spec.micro.src);
  });
  return Array.from(urls);
}

export function presetHasMotionPatches(config: NpcConfig): boolean {
  return Object.values(config.expressions).some((exprUrl) => {
    const spec = getSpriteMotionSpec(exprUrl);
    return Boolean(spec && (spec.blinkClosed || spec.micro));
  });
}
