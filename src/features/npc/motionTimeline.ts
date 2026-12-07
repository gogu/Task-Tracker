export type BlinkProfile = 'normal' | 'lively' | 'focused' | 'slow' | 'none';
export type BlinkPhase = 'open' | 'closing' | 'closed' | 'opening';

export interface NormalizedPatchRect {
  x: number; // 0..1 relative to base sprite natural width
  y: number; // 0..1 relative to base sprite natural height
  w: number; // 0..1 relative to base sprite natural width
  h: number; // 0..1 relative to base sprite natural height
}

export interface NpcPatchLayer {
  src: string;
  rect: NormalizedPatchRect;
}

export interface NpcMicroPatchLayer extends NpcPatchLayer {
  minIntervalMs?: number;
  maxIntervalMs?: number;
  holdMinMs?: number;
  holdMaxMs?: number;
  fadeMs?: number;
  triggerOnInteract?: boolean;
}

export interface NpcSpriteMotionSpec {
  canvasWidth: number;
  canvasHeight: number;
  blinkProfile: BlinkProfile;
  blinkHalf?: NpcPatchLayer;
  blinkClosed?: NpcPatchLayer;
  micro?: NpcMicroPatchLayer;
}

export interface BlinkStep {
  phase: BlinkPhase;
  durationMs: number;
}

export interface MicroSchedule {
  delayMs: number;
  holdMs: number;
}

export type RngFn = () => number;

function randBetween(min: number, max: number, rng: RngFn): number {
  const r = Math.min(1, Math.max(0, rng()));
  return Math.round(min + (max - min) * r);
}

const BLINK_DELAY_RANGES: Record<Exclude<BlinkProfile, 'none'>, [number, number]> = {
  normal: [2800, 5800],
  lively: [2400, 4800],
  focused: [3200, 6500],
  slow: [4500, 8000],
};

const DOUBLE_BLINK_CHANCE: Record<BlinkProfile, number> = {
  normal: 0.18,
  lively: 0.22,
  focused: 0.12,
  slow: 0,
  none: 0,
};

export function getNextBlinkDelayMs(
  profile: BlinkProfile,
  rng: RngFn = Math.random
): number | null {
  if (profile === 'none') return null;
  const [min, max] = BLINK_DELAY_RANGES[profile];
  return randBetween(min, max, rng);
}

export function shouldDoubleBlink(
  profile: BlinkProfile,
  rng: RngFn = Math.random
): boolean {
  const chance = DOUBLE_BLINK_CHANCE[profile];
  if (chance <= 0) return false;
  return rng() < chance;
}

export function getDoubleBlinkGapMs(rng: RngFn = Math.random): number {
  return randBetween(130, 190, rng);
}

export function getBlinkSteps(
  profile: BlinkProfile,
  hasHalfFrame: boolean,
  rng: RngFn = Math.random
): BlinkStep[] {
  if (profile === 'none') return [];

  if (profile === 'slow') {
    if (hasHalfFrame) {
      return [
        { phase: 'closing', durationMs: 75 },
        { phase: 'closed', durationMs: randBetween(240, 340, rng) },
        { phase: 'opening', durationMs: 90 },
      ];
    }
    return [{ phase: 'closed', durationMs: randBetween(280, 380, rng) }];
  }

  if (hasHalfFrame) {
    return [
      { phase: 'closing', durationMs: 45 },
      { phase: 'closed', durationMs: randBetween(85, 115, rng) },
      { phase: 'opening', durationMs: 55 },
    ];
  }

  return [{ phase: 'closed', durationMs: randBetween(115, 140, rng) }];
}

export function getTransitionBlinkSteps(hasHalfFrame: boolean): BlinkStep[] {
  if (hasHalfFrame) {
    return [
      { phase: 'closing', durationMs: 40 },
      { phase: 'closed', durationMs: 75 },
      { phase: 'opening', durationMs: 45 },
    ];
  }
  return [{ phase: 'closed', durationMs: 95 }];
}

export function getNextMicroSchedule(
  micro: Pick<
    NpcMicroPatchLayer,
    'minIntervalMs' | 'maxIntervalMs' | 'holdMinMs' | 'holdMaxMs'
  >,
  rng: RngFn = Math.random
): MicroSchedule {
  const minDelay = micro.minIntervalMs ?? 9000;
  const maxDelay = Math.max(minDelay, micro.maxIntervalMs ?? 16000);
  const minHold = micro.holdMinMs ?? 1800;
  const maxHold = Math.max(minHold, micro.holdMaxMs ?? 3000);

  return {
    delayMs: randBetween(minDelay, maxDelay, rng),
    holdMs: randBetween(minHold, maxHold, rng),
  };
}
