import { NpcExpression } from './presets';

export const EXPRESSION_ORDER: NpcExpression[] = [
  'normal',
  'happy',
  'cheer',
  'thinking',
  'sleepy',
];

export const AI_PROMPT_TEMPLATES = {
  characterBase:
    "Anime visual novel character sprite, waist-up portrait of [在此填写角色外貌/发型发色/瞳色/服装设定], character's waist and lower torso flush with the very bottom edge of the canvas, generous headroom above head and hair accessories, facing viewer, masterpiece anime cel-shaded art style, crisp clean dark outlines, vibrant colors, isolated on a pure flat solid chroma key green screen background (#00FF00) for easy alpha extraction, no green lighting spill on character, no background scenery, no text, no watermark",
  backgroundBase:
    '16:9 widescreen anime visual novel background art, [在此填写场景主题，如：温暖奇幻冒险者公会大厅 / 赛博朋克霓虹清吧 / 樱花神社庭院茶屋], rich atmospheric lighting, cinematic depth, open central composition suitable for character sprite overlay, masterpiece background illustration, no people, no characters, no text, no watermark',
};

export const EXPRESSION_PROMPT_SUFFIXES: Record<
  NpcExpression,
  { shortCn: string; prompt: string }
> = {
  normal: {
    shortCn: '日常接待（微笑待命）',
    prompt:
      'gentle welcoming smile, one hand politely resting near chest or holding a guild ledger, calm and composed receptionist posture',
  },
  happy: {
    shortCn: '开心愉悦（打卡赞许）',
    prompt:
      'bright cheerful beaming smile, lively eyes, making a friendly peace sign or waving hand near shoulder, joyful energetic vibe',
  },
  cheer: {
    shortCn: '庆典喝彩（达成欢呼）',
    prompt:
      'excited celebratory expression, sparkling eyes, both hands clasped together or raising a toast in congratulation, proud energetic aura',
  },
  thinking: {
    shortCn: '认真思索（抽签出谋）',
    prompt:
      'thoughtful analytical expression, one finger gently touching chin/cheek, slightly tilted head, focused attentive gaze',
  },
  sleepy: {
    shortCn: '困倦小憩（深夜催更）',
    prompt:
      'drowsy sleepy expression, half-closed eyes, gently stifling a cute yawn with one hand, relaxed cozy late-night mood',
  },
};

export const PRESET_PROMPTS = [
  {
    id: 'starry_loft',
    title: '🌙 星夜手账阁楼 · 小桃（Momo）',
    spritePrompt:
      "Hand-drawn anime visual novel character sprite, waist-up portrait of a warm cheerful girl with coral-pink bob hair, white bunny and yellow hairpins, round brown-framed glasses, wearing a relaxed charcoal t-shirt and jeans, accompanied by a cute little white kitten perched on her shoulder or open illustrated notebook, character's waist flush with the very bottom edge of the canvas, generous headroom above head, crisp clean dark ink outlines, cozy storybook watercolor shading, isolated on a pure flat solid chroma key green screen background (#00FF00), no green lighting spill on character, no background scenery, no text, no watermark",
    bgPrompt:
      '16:9 widescreen hand-drawn storybook anime background art, cozy wooden attic study with open balcony overlooking a starry night sky and lush trees, glowing warm hanging lanterns, wooden corkboard with pinned quest sketches and sticky notes, study desk with open journal and feather quill, tall bookshelf, comfy orange sofa and travel backpack, open central composition for character sprite overlay, warm candlelight atmosphere, no people, no characters, no text, no watermark',
  },
  {
    id: 'neon_alley',
    title: '👾 霓虹电玩暗巷 · 凛（Rin）',
    spritePrompt:
      "Stylized bold-line anime visual novel character sprite, waist-up portrait of a cool deadpan streetwear girl with ice-blue high ponytail and blunt bangs, pale ice-blue eyes, black stud earring, wearing an oversized charcoal zip-up hoodie over a grey plaid skirt, dark tie and tactical black backpack, holding a smartphone, character's lower edge flush with the bottom edge of the canvas, generous headroom above ponytail, crisp bold dark ink outlines, vibrant comic cel-shading, isolated on a pure flat solid chroma key green screen background (#00FF00), no green lighting spill on character, no background scenery, no text, no watermark",
    bgPrompt:
      '16:9 widescreen stylized bold-line cartoon cyberpunk alley background art, starry violet night sky, glowing cyan and magenta neon signs, stacked retro CRT monitors and arcade terminals, graffiti-painted shutter door with skateboard and purple backpack, glowing puddles on alley floor, open central space for character sprite overlay, bold ink outlines, vibrant pastel neon palette, no people, no characters, no text, no watermark',
  },
] as const;
