import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  getBlinkSteps,
  getDoubleBlinkGapMs,
  getNextBlinkDelayMs,
  getNextMicroSchedule,
  getTransitionBlinkSteps,
  shouldDoubleBlink,
} from '../motionTimeline';
import {
  collectMotionPatchUrls,
  getSpriteMotionSpec,
  presetHasMotionPatches,
} from '../motionRegistry';
import {
  clearCustomNpcSlot,
  CUSTOM_NPC_PRESET_ID,
  DEFAULT_CUSTOM_SLOT_CONFIG,
  hasCustomSlotArtwork,
  loadCustomNpcSlot,
  loadNpcConfig,
  NPC_PRESETS,
  NPC_STORAGE_KEY,
  saveCustomNpcSlot,
} from '../presets';

describe('NPC motion timeline pure scheduler', () => {
  it('returns null blink delay for none profile and bounded intervals for active profiles', () => {
    expect(getNextBlinkDelayMs('none')).toBeNull();
    expect(getNextBlinkDelayMs('normal', () => 0)).toBe(2800);
    expect(getNextBlinkDelayMs('normal', () => 1)).toBe(5800);
    expect(getNextBlinkDelayMs('lively', () => 0)).toBe(2400);
    expect(getNextBlinkDelayMs('lively', () => 1)).toBe(4800);
    expect(getNextBlinkDelayMs('focused', () => 0.5)).toBe(4850);
    expect(getNextBlinkDelayMs('slow', () => 0)).toBe(4500);
    expect(getNextBlinkDelayMs('slow', () => 1)).toBe(8000);
  });

  it('never double-blinks on slow or none profiles and respects chance thresholds', () => {
    expect(shouldDoubleBlink('none', () => 0)).toBe(false);
    expect(shouldDoubleBlink('slow', () => 0)).toBe(false);
    expect(shouldDoubleBlink('normal', () => 0.1)).toBe(true);
    expect(shouldDoubleBlink('normal', () => 0.5)).toBe(false);
    expect(getDoubleBlinkGapMs(() => 0)).toBe(130);
    expect(getDoubleBlinkGapMs(() => 1)).toBe(190);
  });

  it('builds 3-step blink sequences when half-closed frame exists and 1-step fallback otherwise', () => {
    const fullSteps = getBlinkSteps('normal', true, () => 0.5);
    expect(fullSteps.map((s) => s.phase)).toEqual(['closing', 'closed', 'opening']);
    expect(fullSteps[0].durationMs).toBe(45);
    expect(fullSteps[1].durationMs).toBe(100);
    expect(fullSteps[2].durationMs).toBe(55);

    const singleSteps = getBlinkSteps('lively', false, () => 0);
    expect(singleSteps).toEqual([{ phase: 'closed', durationMs: 115 }]);

    const slowSteps = getBlinkSteps('slow', true, () => 1);
    expect(slowSteps).toEqual([
      { phase: 'closing', durationMs: 75 },
      { phase: 'closed', durationMs: 340 },
      { phase: 'opening', durationMs: 90 },
    ]);

    expect(getBlinkSteps('none', true)).toEqual([]);
    expect(getTransitionBlinkSteps(true).map((s) => s.phase)).toEqual([
      'closing',
      'closed',
      'opening',
    ]);
    expect(getTransitionBlinkSteps(false)).toEqual([{ phase: 'closed', durationMs: 95 }]);
  });

  it('computes bounded micro-expression schedule', () => {
    expect(
      getNextMicroSchedule(
        { minIntervalMs: 8000, maxIntervalMs: 12000, holdMinMs: 1500, holdMaxMs: 2500 },
        () => 0.5
      )
    ).toEqual({ delayMs: 10000, holdMs: 2000 });
  });
});

describe('NPC presets and sprite motion registry', () => {
  it('orders presets as classic_cg -> starry_loft (momo) -> neon_alley (rin) without sakuya', () => {
    expect(NPC_PRESETS.map((p) => p.id)).toEqual(['classic_cg', 'starry_loft', 'neon_alley']);
  });

  it('binds Momo and Rin differential patches by exact base URL and disables for custom uploads', () => {
    const classic = NPC_PRESETS.find((p) => p.id === 'classic_cg')!;
    const starry = NPC_PRESETS.find((p) => p.id === 'starry_loft')!;
    const neon = NPC_PRESETS.find((p) => p.id === 'neon_alley')!;

    expect(presetHasMotionPatches(classic.config)).toBe(false);
    expect(presetHasMotionPatches(starry.config)).toBe(true);
    expect(presetHasMotionPatches(neon.config)).toBe(true);

    const momoNormal = getSpriteMotionSpec('./npc/momo-normal.png');
    expect(momoNormal?.blinkHalf?.src).toBe('./npc/patches/momo-normal-blink-half.webp');
    expect(momoNormal?.blinkClosed?.src).toBe('./npc/patches/momo-normal-blink-closed.webp');
    expect(momoNormal?.micro?.src).toBe('./npc/patches/momo-normal-micro.webp');

    const rinNormal = getSpriteMotionSpec('./npc/rin-normal.png');
    expect(rinNormal?.blinkHalf?.src).toBe('./npc/patches/rin-normal-blink-half.webp');
    expect(rinNormal?.blinkClosed?.src).toBe('./npc/patches/rin-normal-blink-closed.webp');
    expect(rinNormal?.micro?.src).toBe('./npc/patches/rin-normal-micro.webp');

    // Custom uploaded sprite must NOT inherit built-in eye patches
    expect(getSpriteMotionSpec('data:image/png;base64,abc')).toBeNull();
    expect(getSpriteMotionSpec('https://example.com/custom-npc.png')).toBeNull();

    expect(collectMotionPatchUrls(starry.config)).toHaveLength(8);
    expect(collectMotionPatchUrls(neon.config)).toHaveLength(9);
    expect(collectMotionPatchUrls({ ...neon.config, enableMotion: false })).toEqual([]);
  });
});

describe('NPC custom slot persistence & retired preset migration', () => {
  const originalLocalStorage = globalThis.localStorage;

  beforeEach(() => {
    const store = new Map<string, string>();
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, val: string) => {
          store.set(key, val);
        },
        removeItem: (key: string) => {
          store.delete(key);
        },
        clear: () => {
          store.clear();
        },
      },
    });
  });

  afterEach(() => {
    if (originalLocalStorage === undefined) {
      Reflect.deleteProperty(globalThis, 'localStorage');
    } else {
      Object.defineProperty(globalThis, 'localStorage', {
        configurable: true,
        value: originalLocalStorage,
      });
    }
  });

  it('detects artwork and saves/loads/clears custom slot while preserving empty expressions', () => {
    expect(hasCustomSlotArtwork(DEFAULT_CUSTOM_SLOT_CONFIG)).toBe(false);
    expect(loadCustomNpcSlot()).toBeNull();

    saveCustomNpcSlot({
      ...DEFAULT_CUSTOM_SLOT_CONFIG,
      name: '小夜',
      title: '自制向导',
      expressions: {
        ...DEFAULT_CUSTOM_SLOT_CONFIG.expressions,
        normal: 'data:image/png;base64,custom',
      },
    });

    const loaded = loadCustomNpcSlot();
    expect(loaded).not.toBeNull();
    expect(loaded?.presetId).toBe(CUSTOM_NPC_PRESET_ID);
    expect(loaded?.name).toBe('小夜');
    expect(loaded?.expressions.normal).toBe('data:image/png;base64,custom');
    expect(loaded?.expressions.happy).toBe('');
    expect(hasCustomSlotArtwork(loaded)).toBe(true);

    globalThis.localStorage.setItem(NPC_STORAGE_KEY, JSON.stringify(loaded));
    const activeCustom = loadNpcConfig();
    expect(activeCustom.presetId).toBe(CUSTOM_NPC_PRESET_ID);
    expect(activeCustom.expressions.happy).toBe('');

    clearCustomNpcSlot();
    expect(loadCustomNpcSlot()).toBeNull();
  });

  it('migrates retired sakura_shrine and fantasy_guild configs to starry_loft', () => {
    globalThis.localStorage.setItem(
      NPC_STORAGE_KEY,
      JSON.stringify({
        presetId: 'sakura_shrine',
        name: '白川朔夜',
        title: '绯樱书院司书',
        displayMode: 'sprite',
        customBgUrl: './npc/bg-sakura-shrine.jpg',
        expressions: {
          normal: './npc/sakuya-normal.png',
          happy: './npc/sakuya-happy.png',
          cheer: './npc/sakuya-cheer.png',
          thinking: './npc/sakuya-thinking.png',
          sleepy: './npc/sakuya-sleepy.png',
        },
      })
    );

    const migratedSakuya = loadNpcConfig();
    expect(migratedSakuya.presetId).toBe('starry_loft');
    expect(migratedSakuya.name).toBe('小桃');
    expect(migratedSakuya.expressions.normal).toBe('./npc/momo-normal.png');

    globalThis.localStorage.setItem(
      NPC_STORAGE_KEY,
      JSON.stringify({
        presetId: 'fantasy_guild',
        name: '自定义艾莉丝',
        title: '专属头衔',
        displayMode: 'sprite',
        customBgUrl: './npc/bg-guild-hall.jpg',
        expressions: { normal: './npc/alice-normal.png' },
      })
    );

    const migratedAlice = loadNpcConfig();
    expect(migratedAlice.presetId).toBe('starry_loft');
    expect(migratedAlice.name).toBe('自定义艾莉丝');
    expect(migratedAlice.title).toBe('专属头衔');
  });
});
