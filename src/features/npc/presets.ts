import { TaskStatus } from '../../types';
import {
  NPC_CONFIG_KEY as NPC_STORAGE_KEY,
  NPC_CUSTOM_SLOT_KEY,
  NPC_AFFECTION_KEY as NPC_AFFECTION_STORAGE_KEY,
  NPC_IMAGE_CACHE_NAME,
} from '../../constants/storageKeys';

export type NpcExpression = 'normal' | 'happy' | 'cheer' | 'thinking' | 'sleepy';

export interface NpcConfig {
  presetId?: string;
  name: string;
  title: string;
  displayMode: 'scene' | 'sprite';
  expressions: Record<NpcExpression, string>;
  customBgUrl?: string;
  enableMotion?: boolean;
}

export interface NpcPreset {
  id: string;
  badge: string;
  themeName: string;
  desc: string;
  greeting: string;
  config: NpcConfig;
}

export {
  NPC_STORAGE_KEY,
  NPC_CUSTOM_SLOT_KEY,
  NPC_AFFECTION_STORAGE_KEY,
  NPC_IMAGE_CACHE_NAME,
};

export const CUSTOM_NPC_PRESET_ID = 'custom_slot';

export const EXPRESSION_META: Record<
  NpcExpression,
  { label: string; badge: string; desc: string }
> = {
  normal: {
    label: '日常微笑',
    badge: '微笑接待',
    desc: '平时站在公会柜台时的温和欢迎表情',
  },
  happy: {
    label: '开心喜悦',
    badge: '元气满满',
    desc: '完成日常打卡或互动聊天的欣喜表情',
  },
  cheer: {
    label: '通关欢呼',
    badge: '庆典喝彩',
    desc: '达成通关里程碑或晋升等级时的欢呼表情',
  },
  thinking: {
    label: '查阅思考',
    badge: '翻阅账本',
    desc: '登记新委托、抽签或审阅记录时的专注神情',
  },
  sleepy: {
    label: '犯困催促',
    badge: '托腮等待',
    desc: '夜间时段或巡检久未推进委托时的俏皮神情',
  },
};

export const NPC_PRESETS: NpcPreset[] = [
  {
    id: 'classic_cg',
    badge: '🖼️ 原版CG',
    themeName: '古典全场景CG',
    desc: '自带背景的横版视觉小说全场景插画模式',
    greeting: '已切换至古典全场景 CG 模式！需要我为你调阅哪一份委托档案呢？',
    config: {
      presetId: 'classic_cg',
      name: '艾莉丝',
      title: '公会首席接待员',
      displayMode: 'scene',
      customBgUrl: '',
      expressions: {
        normal: './npc/guild-normal.jpg',
        happy: './npc/guild-happy.jpg',
        cheer: './npc/guild-cheer.jpg',
        thinking: './npc/guild-thinking.jpg',
        sleepy: './npc/guild-sleepy.jpg',
      },
    },
  },
  {
    id: 'starry_loft',
    badge: '🌙 星夜阁楼',
    themeName: '星夜手账阁楼',
    desc: '繁星夜色与暖灯相伴的木质阁楼书房，带着小白猫一起记账打卡的手账搭档',
    greeting: '欢迎回到星夜手账阁楼！我是小桃，和小白已经把笔记本和印章准备好啦，今天要登记新委托还是汇报进度呢？',
    config: {
      presetId: 'starry_loft',
      name: '小桃',
      title: '公会手账搭档',
      displayMode: 'sprite',
      customBgUrl: './npc/bg-starry-loft.jpg',
      expressions: {
        normal: './npc/momo-normal.png',
        happy: './npc/momo-happy.png',
        cheer: './npc/momo-cheer.png',
        thinking: './npc/momo-thinking.png',
        sleepy: './npc/momo-sleepy.png',
      },
    },
  },
  {
    id: 'neon_alley',
    badge: '👾 霓虹暗巷',
    themeName: '霓虹电玩暗巷',
    desc: '复古街机、CRT 电视与涂鸦卷帘门环绕的霓虹暗巷，酷飒毒舌的街头情报搭档',
    greeting: '哟，连线成功！我是凛，今天准备攻略哪份委托？把进度发我终端，我顺手帮你归档。',
    config: {
      presetId: 'neon_alley',
      name: '凛',
      title: '霓虹暗巷搭档',
      displayMode: 'sprite',
      customBgUrl: './npc/bg-neon-alley.jpg',
      expressions: {
        normal: './npc/rin-normal.png',
        happy: './npc/rin-happy.png',
        cheer: './npc/rin-cheer.png',
        thinking: './npc/rin-thinking.png',
        sleepy: './npc/rin-sleepy.png',
      },
    },
  },
];

const CLASSIC_CG_PRESET =
  NPC_PRESETS.find((preset) => preset.id === 'classic_cg') ?? NPC_PRESETS[0];

export const DEFAULT_NPC_CONFIG: NpcConfig = {
  ...CLASSIC_CG_PRESET.config,
  expressions: { ...CLASSIC_CG_PRESET.config.expressions },
};

export const DEFAULT_CUSTOM_SLOT_CONFIG: NpcConfig = {
  presetId: CUSTOM_NPC_PRESET_ID,
  name: '自定义搭档',
  title: '专属接待员',
  displayMode: 'sprite',
  customBgUrl: '',
  enableMotion: true,
  expressions: {
    normal: '',
    happy: '',
    cheer: '',
    thinking: '',
    sleepy: '',
  },
};

export function hasCustomSlotArtwork(config: NpcConfig | null | undefined): boolean {
  if (!config) return false;
  return Object.values(config.expressions).some(
    (url) => typeof url === 'string' && url.trim().length > 0
  );
}

function normalizeCustomSlotConfig(parsed: Partial<NpcConfig>): NpcConfig {
  return {
    presetId: CUSTOM_NPC_PRESET_ID,
    name:
      typeof parsed.name === 'string' && parsed.name.trim()
        ? parsed.name.trim()
        : DEFAULT_CUSTOM_SLOT_CONFIG.name,
    title:
      typeof parsed.title === 'string' && parsed.title.trim()
        ? parsed.title.trim()
        : DEFAULT_CUSTOM_SLOT_CONFIG.title,
    displayMode: parsed.displayMode === 'scene' ? 'scene' : 'sprite',
    customBgUrl: typeof parsed.customBgUrl === 'string' ? parsed.customBgUrl : '',
    enableMotion: parsed.enableMotion !== false,
    expressions: {
      normal: typeof parsed.expressions?.normal === 'string' ? parsed.expressions.normal : '',
      happy: typeof parsed.expressions?.happy === 'string' ? parsed.expressions.happy : '',
      cheer: typeof parsed.expressions?.cheer === 'string' ? parsed.expressions.cheer : '',
      thinking: typeof parsed.expressions?.thinking === 'string' ? parsed.expressions.thinking : '',
      sleepy: typeof parsed.expressions?.sleepy === 'string' ? parsed.expressions.sleepy : '',
    },
  };
}

export function loadCustomNpcSlot(): NpcConfig | null {
  try {
    const raw = localStorage.getItem(NPC_CUSTOM_SLOT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<NpcConfig>;
    if (!parsed || typeof parsed !== 'object') return null;
    return normalizeCustomSlotConfig(parsed);
  } catch {
    return null;
  }
}

export function saveCustomNpcSlot(config: NpcConfig): void {
  try {
    const normalized = normalizeCustomSlotConfig(config);
    localStorage.setItem(NPC_CUSTOM_SLOT_KEY, JSON.stringify(normalized));
  } catch (e) {
    console.warn('Failed to save custom NPC slot:', e);
  }
}

export function clearCustomNpcSlot(): void {
  try {
    localStorage.removeItem(NPC_CUSTOM_SLOT_KEY);
  } catch {
    // ignore
  }
}

export function loadNpcConfig(): NpcConfig {
  try {
    const raw = localStorage.getItem(NPC_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_NPC_CONFIG, expressions: { ...DEFAULT_NPC_CONFIG.expressions } };
    const parsed = JSON.parse(raw) as Partial<NpcConfig>;

    const starryLoftPreset =
      NPC_PRESETS.find((preset) => preset.id === 'starry_loft')?.config ?? DEFAULT_NPC_CONFIG;
    const neonAlleyPreset =
      NPC_PRESETS.find((preset) => preset.id === 'neon_alley')?.config ?? starryLoftPreset;

    // Migrate retired fantasy_guild / alice sprite preset seamlessly to starry_loft
    const usesRetiredFantasyGuild =
      parsed.presetId === 'fantasy_guild' ||
      parsed.customBgUrl === './npc/bg-guild-hall.jpg' ||
      Object.values(parsed.expressions ?? {}).some(
        (url) => typeof url === 'string' && url.includes('./npc/alice-')
      );

    if (usesRetiredFantasyGuild) {
      const migrated: NpcConfig = {
        ...starryLoftPreset,
        name:
          typeof parsed.name === 'string' && parsed.name.trim() && parsed.name.trim() !== '艾莉丝'
            ? parsed.name.trim()
            : starryLoftPreset.name,
        title:
          typeof parsed.title === 'string' &&
          parsed.title.trim() &&
          parsed.title.trim() !== '公会首席接待员'
            ? parsed.title.trim()
            : starryLoftPreset.title,
        enableMotion: parsed.enableMotion !== false,
        expressions: { ...starryLoftPreset.expressions },
      };
      saveNpcConfig(migrated);
      return migrated;
    }

    // Migrate retired cyber_tavern / lynn preset seamlessly to neon_alley (rin)
    const usesRetiredCyberTavern =
      parsed.presetId === 'cyber_tavern' ||
      parsed.customBgUrl === './npc/bg-cyber-bar.jpg' ||
      Object.values(parsed.expressions ?? {}).some(
        (url) => typeof url === 'string' && url.includes('./npc/lynn-')
      );

    if (usesRetiredCyberTavern) {
      const migrated: NpcConfig = {
        ...neonAlleyPreset,
        name:
          typeof parsed.name === 'string' && parsed.name.trim() && parsed.name.trim() !== '琳恩·V'
            ? parsed.name.trim()
            : neonAlleyPreset.name,
        title:
          typeof parsed.title === 'string' &&
          parsed.title.trim() &&
          parsed.title.trim() !== '夜城情报调酒师'
            ? parsed.title.trim()
            : neonAlleyPreset.title,
        enableMotion: parsed.enableMotion !== false,
        expressions: { ...neonAlleyPreset.expressions },
      };
      saveNpcConfig(migrated);
      return migrated;
    }

    // Migrate retired sakura_shrine / sakuya preset seamlessly to starry_loft
    const usesRetiredSakuraShrine =
      parsed.presetId === 'sakura_shrine' ||
      parsed.customBgUrl === './npc/bg-sakura-shrine.jpg' ||
      Object.values(parsed.expressions ?? {}).some(
        (url) => typeof url === 'string' && url.includes('./npc/sakuya-')
      );

    if (usesRetiredSakuraShrine) {
      const migrated: NpcConfig = {
        ...starryLoftPreset,
        name:
          typeof parsed.name === 'string' && parsed.name.trim() && parsed.name.trim() !== '白川朔夜'
            ? parsed.name.trim()
            : starryLoftPreset.name,
        title:
          typeof parsed.title === 'string' &&
          parsed.title.trim() &&
          parsed.title.trim() !== '绯樱书院司书'
            ? parsed.title.trim()
            : starryLoftPreset.title,
        enableMotion: parsed.enableMotion !== false,
        expressions: { ...starryLoftPreset.expressions },
      };
      saveNpcConfig(migrated);
      return migrated;
    }

    if (parsed.presetId === CUSTOM_NPC_PRESET_ID) {
      return normalizeCustomSlotConfig(parsed);
    }

    return {
      presetId: typeof parsed.presetId === 'string' ? parsed.presetId : undefined,
      name:
        typeof parsed.name === 'string' && parsed.name.trim()
          ? parsed.name.trim()
          : DEFAULT_NPC_CONFIG.name,
      title:
        typeof parsed.title === 'string' && parsed.title.trim()
          ? parsed.title.trim()
          : DEFAULT_NPC_CONFIG.title,
      displayMode: parsed.displayMode === 'scene' ? 'scene' : 'sprite',
      customBgUrl:
        typeof parsed.customBgUrl === 'string' ? parsed.customBgUrl : DEFAULT_NPC_CONFIG.customBgUrl,
      enableMotion: parsed.enableMotion !== false,
      expressions: {
        normal: parsed.expressions?.normal || DEFAULT_NPC_CONFIG.expressions.normal,
        happy: parsed.expressions?.happy || DEFAULT_NPC_CONFIG.expressions.happy,
        cheer: parsed.expressions?.cheer || DEFAULT_NPC_CONFIG.expressions.cheer,
        thinking: parsed.expressions?.thinking || DEFAULT_NPC_CONFIG.expressions.thinking,
        sleepy: parsed.expressions?.sleepy || DEFAULT_NPC_CONFIG.expressions.sleepy,
      },
    };
  } catch {
    return { ...DEFAULT_NPC_CONFIG, expressions: { ...DEFAULT_NPC_CONFIG.expressions } };
  }
}

export function saveNpcConfig(config: NpcConfig): void {
  try {
    localStorage.setItem(NPC_STORAGE_KEY, JSON.stringify(config));
    if (config.presetId === CUSTOM_NPC_PRESET_ID) {
      saveCustomNpcSlot(config);
    }
  } catch (e) {
    console.warn('Failed to save NPC config:', e);
  }
}

export function resetNpcConfig(): NpcConfig {
  try {
    localStorage.removeItem(NPC_STORAGE_KEY);
  } catch {
    // ignore
  }
  return { ...DEFAULT_NPC_CONFIG, expressions: { ...DEFAULT_NPC_CONFIG.expressions } };
}

export function loadAffectionPoints(): number {
  try {
    const raw = localStorage.getItem(NPC_AFFECTION_STORAGE_KEY);
    const num = raw ? parseInt(raw, 10) : 10;
    return Number.isFinite(num) && num >= 0 ? num : 10;
  } catch {
    return 10;
  }
}

export function saveAffectionPoints(points: number): void {
  try {
    localStorage.setItem(NPC_AFFECTION_STORAGE_KEY, String(points));
  } catch {
    // ignore
  }
}

export interface QuestCategoryBadge {
  icon: string;
  label: string;
  ribbonClass: string;
}

export function getQuestCategoryBadge(tags: string[]): QuestCategoryBadge {
  const primary = (tags[0] || '').toLowerCase();

  if (/游戏|steam|ps5|ps4|switch|ns|xbox|pc|rpg|肉鸽|gal/.test(primary)) {
    return {
      icon: '🎮',
      label: tags[0] || '游戏',
      ribbonClass:
        'bg-indigo-100 text-indigo-800 border-indigo-300/80 dark:bg-indigo-950/70 dark:text-indigo-200 dark:border-indigo-700/60',
    };
  }
  if (/书|阅读|小说|微信读书|实体书|kindle|学习|技术|论文/.test(primary)) {
    return {
      icon: '📖',
      label: tags[0] || '书籍',
      ribbonClass:
        'bg-amber-100 text-amber-900 border-amber-300/80 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-700/60',
    };
  }
  if (/影|剧|电影|纪录片|美剧|日剧|韩剧/.test(primary)) {
    return {
      icon: '🎬',
      label: tags[0] || '影视',
      ribbonClass:
        'bg-rose-100 text-rose-800 border-rose-300/80 dark:bg-rose-950/70 dark:text-rose-200 dark:border-rose-700/60',
    };
  }
  if (/动画|番剧|漫|acg|漫画/.test(primary)) {
    return {
      icon: '✨',
      label: tags[0] || '动画',
      ribbonClass:
        'bg-pink-100 text-pink-800 border-pink-300/80 dark:bg-pink-950/70 dark:text-pink-200 dark:border-pink-700/60',
    };
  }
  if (/音|歌|专辑|播客|podcast/.test(primary)) {
    return {
      icon: '🎵',
      label: tags[0] || '音乐',
      ribbonClass:
        'bg-teal-100 text-teal-800 border-teal-300/80 dark:bg-teal-950/70 dark:text-teal-200 dark:border-teal-700/60',
    };
  }
  if (/运动|健身|跑步|锻炼/.test(primary)) {
    return {
      icon: '⚔️',
      label: tags[0] || '体能',
      ribbonClass:
        'bg-emerald-100 text-emerald-800 border-emerald-300/80 dark:bg-emerald-950/70 dark:text-emerald-200 dark:border-emerald-700/60',
    };
  }

  return {
    icon: '📜',
    label: tags[0] || '委托',
    ribbonClass:
      'bg-stone-200/80 text-stone-800 border-stone-300 dark:bg-stone-800 dark:text-stone-200 dark:border-stone-700',
  };
}

export const RPG_STATUS_META: Record<
  TaskStatus,
  { rpgLabel: string; shortLabel: string; icon: string; tabAccent: string; badgeClass: string }
> = {
  in_progress: {
    rpgLabel: '攻略中',
    shortLabel: '攻略中',
    icon: '🔥',
    tabAccent:
      'border-amber-500 text-amber-900 dark:text-amber-200 bg-amber-100/90 dark:bg-amber-900/40',
    badgeClass:
      'bg-blue-100 text-blue-800 border-blue-300 dark:bg-blue-950/70 dark:text-blue-200 dark:border-blue-800',
  },
  backlog: {
    rpgLabel: '待接取',
    shortLabel: '待接取',
    icon: '📌',
    tabAccent: 'border-stone-500 text-stone-900 dark:text-stone-200 bg-stone-200/80 dark:bg-stone-800',
    badgeClass:
      'bg-stone-200 text-stone-700 border-stone-300 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700',
  },
  done: {
    rpgLabel: '已达成',
    shortLabel: '已达成',
    icon: '🏆',
    tabAccent:
      'border-emerald-500 text-emerald-900 dark:text-emerald-200 bg-emerald-100/90 dark:bg-emerald-900/40',
    badgeClass:
      'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-200 dark:border-emerald-800',
  },
  paused: {
    rpgLabel: '已冻结',
    shortLabel: '搁置',
    icon: '❄️',
    tabAccent:
      'border-amber-600 text-amber-900 dark:text-amber-200 bg-amber-100/80 dark:bg-amber-950/50',
    badgeClass:
      'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-800',
  },
};
