import React, { useState } from 'react';
import { Check, ChevronDown, ChevronUp, Copy, Wand2 } from 'lucide-react';
import { EXPRESSION_META } from '../../utils/guildNpc';
import {
  AI_PROMPT_TEMPLATES,
  EXPRESSION_ORDER,
  EXPRESSION_PROMPT_SUFFIXES,
  PRESET_PROMPTS,
} from './promptTemplates';

interface NpcPromptGuideSectionProps {
  copiedKey: string | null;
  onCopyText: (key: string, text: string) => void;
}

export const NpcPromptGuideSection: React.FC<NpcPromptGuideSectionProps> = ({
  copiedKey,
  onCopyText,
}) => {
  const [showPromptGuide, setShowPromptGuide] = useState(false);
  const [activeGuideTab, setActiveGuideTab] = useState<'spec' | 'templates' | 'presets'>('spec');

  const renderCopyableBlock = (
    key: string,
    label: string,
    promptText: string,
    sublabel?: string
  ) => {
    const isCopied = copiedKey === key;
    return (
      <div
        key={key}
        className="rounded-lg border border-amber-800/20 dark:border-amber-700/35 bg-white/85 dark:bg-stone-950/60 p-2.5 space-y-1.5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="text-[11px] font-bold text-stone-800 dark:text-stone-100">{label}</span>
            {sublabel && (
              <span className="ml-1.5 text-[10px] text-stone-500 dark:text-stone-400">
                {sublabel}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => onCopyText(key, promptText)}
            className={`shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border transition-colors cursor-pointer ${
              isCopied
                ? 'bg-emerald-600 text-white border-emerald-500'
                : 'bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 text-amber-800 dark:text-amber-200 border-amber-400/50'
            }`}
          >
            {isCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
            <span>{isCopied ? '已复制' : '一键复制'}</span>
          </button>
        </div>
        <pre className="text-[10.5px] leading-relaxed font-mono whitespace-pre-wrap break-words text-stone-700 dark:text-stone-300 bg-stone-100/80 dark:bg-black/40 rounded-md p-2 border border-stone-200/70 dark:border-stone-800 select-all">
          {promptText}
        </pre>
      </div>
    );
  };

  return (
    <div className="rounded-xl border border-amber-600/35 bg-gradient-to-br from-amber-500/8 via-amber-500/4 to-transparent overflow-hidden">
      <button
        type="button"
        onClick={() => setShowPromptGuide((prev) => !prev)}
        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-amber-500/10 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-6 h-6 rounded-md bg-amber-600/15 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
            <Wand2 className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-amber-950 dark:text-amber-200 truncate">
              🪄 看板娘外部 AI 生成规格与提示词工坊
            </div>
            <div className="text-[10.5px] text-stone-500 dark:text-stone-400 truncate">
              包含立绘构图比例、#00FF00 绿幕去背技巧、5 种表情差分后缀及预设参考 Prompt（支持一键复制）
            </div>
          </div>
        </div>
        <span className="shrink-0 text-amber-700 dark:text-amber-300 flex items-center gap-1 text-[11px] font-bold">
          <span>{showPromptGuide ? '收起' : '展开参考'}</span>
          {showPromptGuide ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>

      {showPromptGuide && (
        <div className="px-3.5 pb-3.5 pt-2 border-t border-amber-700/20 space-y-3">
          {/* Tabs */}
          <div className="flex items-center gap-1.5 bg-white/70 dark:bg-stone-900/80 p-1 rounded-lg border border-amber-800/20 w-fit">
            {(
              [
                { id: 'spec', label: '📐 尺寸与构图规范' },
                { id: 'templates', label: '✍️ 通用模板与 5 表情差分' },
                { id: 'presets', label: '🎭 内置 3 套预设原稿 Prompt' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveGuideTab(tab.id)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                  activeGuideTab === tab.id
                    ? 'bg-amber-600 text-white shadow-2xs'
                    : 'text-stone-600 dark:text-stone-300 hover:text-stone-950 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeGuideTab === 'spec' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px] leading-relaxed">
              <div className="rounded-lg border border-amber-800/20 dark:border-amber-700/30 bg-white/80 dark:bg-stone-950/60 p-3 space-y-1.5">
                <div className="font-extrabold text-amber-900 dark:text-amber-200">
                  ✨ 透明立绘叠加模式（推荐）
                </div>
                <ul className="space-y-1 text-stone-600 dark:text-stone-300 list-disc pl-4">
                  <li>
                    <strong>比例尺寸</strong>：<code>1:1</code>（推荐 1024×1024）或{' '}
                    <code>3:4</code> 竖图；透明底 <code>PNG</code>（上传时自动压缩适配本地缓存）。
                  </li>
                  <li>
                    <strong>构图铁律</strong>：<strong>腰部以上半身像</strong>，人物腰际下缘必须
                    <strong>紧贴画布最底边</strong>（Flush with bottom edge），切勿悬空或底部留白；头顶、兽耳及手势四周留{' '}
                    <code>8%~10%</code> 边距以免裁切。
                  </li>
                  <li>
                    <strong>去背技巧</strong>：若绘图工具无法直出透明背景，建议加词{' '}
                    <code>
                      isolated on a pure flat solid chroma key green screen background (#00FF00), no green lighting spill on character
                    </code>{' '}
                    生成纯绿幕图，上传后开启下方「自动去绿幕」即可转为透明 PNG。
                  </li>
                  <li>
                    <strong>舞台背景</strong>：<code>16:9</code> 横版纯场景（建议 1920×1080），画面中央适度留空且不含人物（
                    <code>no people, no characters</code>）。
                  </li>
                </ul>
              </div>

              <div className="rounded-lg border border-amber-800/20 dark:border-amber-700/30 bg-white/80 dark:bg-stone-950/60 p-3 space-y-1.5">
                <div className="font-extrabold text-amber-900 dark:text-amber-200">
                  🖼️ 全屏场景 CG 模式
                </div>
                <ul className="space-y-1 text-stone-600 dark:text-stone-300 list-disc pl-4">
                  <li>
                    <strong>比例尺寸</strong>：<code>16:9</code> 横版带背景插画（推荐 1920×1080 / 1376×768），可用 JPG 或 PNG。
                  </li>
                  <li>
                    <strong>构图位置</strong>：人物头部与胸口应处在画面中上部（垂直约{' '}
                    <code>15%~55%</code> 高度），画面底部约 <code>35%</code> 会被接待对话框遮挡。
                  </li>
                  <li>
                    <strong>一致性建议</strong>：生成 5 种差分表情时，固定角色外貌描述与种子（Seed）或使用图生图（Img2Img / 角色参考），仅替换表情与手部动作后缀。
                  </li>
                </ul>
              </div>
            </div>
          )}

          {activeGuideTab === 'templates' && (
            <div className="space-y-2.5">
              {renderCopyableBlock(
                'tpl-char-base',
                '1️⃣ 通用人物立绘基底模板（透明叠加模式用 · 先填方括号内人设）',
                AI_PROMPT_TEMPLATES.characterBase
              )}

              <div className="rounded-lg border border-amber-800/20 dark:border-amber-700/35 bg-white/80 dark:bg-stone-950/60 p-2.5 space-y-2">
                <div className="text-[11px] font-extrabold text-stone-800 dark:text-stone-100">
                  2️⃣ 五种情感差分后缀（固定上方角色设定后，分别拼接以下后缀生成 5 张差分）
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  {EXPRESSION_ORDER.map((expr) => {
                    const suffix = EXPRESSION_PROMPT_SUFFIXES[expr];
                    const key = `tpl-expr-${expr}`;
                    const isCopied = copiedKey === key;
                    return (
                      <div
                        key={expr}
                        className="flex items-start justify-between gap-2 rounded-md bg-stone-100/80 dark:bg-black/35 p-2 border border-stone-200/70 dark:border-stone-800"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="text-[10.5px] font-bold text-amber-900 dark:text-amber-300">
                            {EXPRESSION_META[expr].badge} · {suffix.shortCn}
                          </div>
                          <div className="text-[10.5px] font-mono text-stone-700 dark:text-stone-300 break-words">
                            {suffix.prompt}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onCopyText(key, suffix.prompt)}
                          className={`shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold border transition-colors cursor-pointer ${
                            isCopied
                              ? 'bg-emerald-600 text-white border-emerald-500'
                              : 'bg-white dark:bg-stone-900 hover:bg-amber-50 text-amber-800 dark:text-amber-200 border-amber-400/50'
                          }`}
                        >
                          {isCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          <span>{isCopied ? '已复制' : '复制后缀'}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {renderCopyableBlock(
                'tpl-bg-base',
                '3️⃣ 通用 16:9 舞台背景模板（纯场景无人物 · 用于透明叠加模式底图）',
                AI_PROMPT_TEMPLATES.backgroundBase
              )}
            </div>
          )}

          {activeGuideTab === 'presets' && (
            <div className="space-y-2.5">
              <p className="text-[10.5px] text-stone-500 dark:text-stone-400">
                以下是内置 3 套立绘叠加预设对应的 Prompt 参考；如需扩展同款画风新表情或微调背景，可直接复制并在末尾附加「表情差分后缀」。
              </p>
              {PRESET_PROMPTS.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-amber-800/20 dark:border-amber-700/35 bg-white/75 dark:bg-stone-900/60 p-2.5 space-y-2"
                >
                  <div className="text-[11px] font-extrabold text-amber-950 dark:text-amber-200">
                    {item.title}
                  </div>
                  {renderCopyableBlock(
                    `preset-${item.id}-sprite`,
                    '角色立绘（1:1 纯绿幕底）',
                    item.spritePrompt
                  )}
                  {renderCopyableBlock(
                    `preset-${item.id}-bg`,
                    '配套背景（16:9 纯场景）',
                    item.bgPrompt
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
