import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Upload,
  RotateCcw,
  Sparkles,
  Image as ImageIcon,
  Check,
  Copy,
  Wand2,
  Trash2,
} from 'lucide-react';
import {
  NpcConfig,
  NpcExpression,
  NpcPreset,
  EXPRESSION_META,
  DEFAULT_NPC_CONFIG,
  DEFAULT_CUSTOM_SLOT_CONFIG,
  CUSTOM_NPC_PRESET_ID,
  NPC_PRESETS,
  hasCustomSlotArtwork,
  loadCustomNpcSlot,
  saveCustomNpcSlot,
  clearCustomNpcSlot,
  presetHasMotionPatches,
  refreshNpcConfigImageCache,
  resolveCachedNpcImageUrl,
} from '../utils/guildNpc';
import { readAndCompressImage, removeGreenScreenFromUrl } from '../utils/chromaKey';
import { EXPRESSION_ORDER, EXPRESSION_PROMPT_SUFFIXES } from '../features/npc/promptTemplates';
import { NpcPromptGuideSection } from '../features/npc/NpcPromptGuideSection';

interface NpcConfigModalProps {
  isOpen: boolean;
  config: NpcConfig;
  onClose: () => void;
  onSave: (next: NpcConfig) => void;
  onReset: () => void;
}

export const NpcConfigModal: React.FC<NpcConfigModalProps> = ({
  isOpen,
  config,
  onClose,
  onSave,
  onReset,
}) => {
  const [draft, setDraft] = useState<NpcConfig>(config);
  const [uploadingKey, setUploadingKey] = useState<NpcExpression | 'bg' | null>(null);
  const [autoRemoveGreenBg, setAutoRemoveGreenBg] = useState(true);
  const [bgProcessNotice, setBgProcessNotice] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [modalCacheVersion, setModalCacheVersion] = useState(0);
  const [savedCustomSlot, setSavedCustomSlot] = useState<NpcConfig | null>(() =>
    loadCustomNpcSlot()
  );
  const copyTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const activeTargetRef = useRef<NpcExpression | 'bg' | null>(null);
  const editorSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard fallback ignored cleanly in restricted contexts
    }
  };

  useEffect(() => {
    if (isOpen) {
      setDraft({
        ...config,
        expressions: { ...config.expressions },
      });
      setSavedCustomSlot(loadCustomNpcSlot());
      setBgProcessNotice(null);
    }
  }, [isOpen, config]);

  void modalCacheVersion;

  if (!isOpen) return null;

  const triggerFilePicker = (target: NpcExpression | 'bg') => {
    activeTargetRef.current = target;
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const target = activeTargetRef.current;
    if (!file || !target) return;

    setUploadingKey(target);
    setBgProcessNotice(null);
    try {
      const shouldRemoveGreenBg =
        target !== 'bg' && draft.displayMode === 'sprite' && autoRemoveGreenBg;
      const dataUrl = await readAndCompressImage(file, {
        maxDim: target === 'bg' ? 1280 : shouldRemoveGreenBg ? 860 : 1280,
        removeGreenBg: shouldRemoveGreenBg,
      });
      if (target === 'bg') {
        setDraft((prev) => ({
          ...prev,
          presetId: CUSTOM_NPC_PRESET_ID,
          customBgUrl: dataUrl,
        }));
      } else {
        setDraft((prev) => ({
          ...prev,
          presetId: CUSTOM_NPC_PRESET_ID,
          expressions: { ...prev.expressions, [target]: dataUrl },
        }));
        if (shouldRemoveGreenBg) {
          setBgProcessNotice(
            `已为「${EXPRESSION_META[target].label}」自动执行绿幕泛洪抠图与边缘溢色消除，并切换至「自定义」槽位。`
          );
        }
      }
    } finally {
      setUploadingKey(null);
      activeTargetRef.current = null;
    }
  };

  const handleRemoveGreenBgForExpr = async (expr: NpcExpression) => {
    const src = draft.expressions[expr]?.trim();
    if (!src) return;
    setUploadingKey(expr);
    setBgProcessNotice(null);
    try {
      const processed = await removeGreenScreenFromUrl(src, 860);
      setDraft((prev) => ({
        ...prev,
        presetId: CUSTOM_NPC_PRESET_ID,
        expressions: { ...prev.expressions, [expr]: processed },
      }));
      setBgProcessNotice(
        `已完成「${EXPRESSION_META[expr].label}」绿幕抠图，已转换为透明 PNG 并归入「自定义」槽位。`
      );
    } catch (err) {
      setBgProcessNotice(err instanceof Error ? err.message : '去绿幕处理失败');
    } finally {
      setUploadingKey(null);
    }
  };

  const handleApplyPreset = (preset: NpcPreset, saveImmediately = false) => {
    const nextConfig: NpcConfig = {
      ...preset.config,
      expressions: { ...preset.config.expressions },
    };
    setDraft(nextConfig);
    if (saveImmediately) {
      onSave(nextConfig);
      onClose();
      return;
    }
    refreshNpcConfigImageCache(nextConfig, 'normal', () =>
      setModalCacheVersion((v) => v + 1)
    );
  };

  const handleSelectCustomSlot = (scrollToEditor = false) => {
    const isAlreadyCustom = draft.presetId === CUSTOM_NPC_PRESET_ID;
    const base = isAlreadyCustom
      ? draft
      : savedCustomSlot ?? {
          ...DEFAULT_CUSTOM_SLOT_CONFIG,
          expressions: { ...DEFAULT_CUSTOM_SLOT_CONFIG.expressions },
        };
    const nextConfig: NpcConfig = {
      ...base,
      presetId: CUSTOM_NPC_PRESET_ID,
      expressions: { ...base.expressions },
    };
    setDraft(nextConfig);
    if (hasCustomSlotArtwork(nextConfig)) {
      refreshNpcConfigImageCache(nextConfig, 'normal', () =>
        setModalCacheVersion((v) => v + 1)
      );
    }
    if (scrollToEditor) {
      window.setTimeout(() => {
        editorSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 40);
    }
  };

  const handleEnableCustomSlot = () => {
    const targetConfig =
      draft.presetId === CUSTOM_NPC_PRESET_ID && hasCustomSlotArtwork(draft)
        ? draft
        : savedCustomSlot;
    if (!targetConfig || !hasCustomSlotArtwork(targetConfig)) {
      handleSelectCustomSlot(true);
      return;
    }
    const finalConfig: NpcConfig = {
      ...targetConfig,
      presetId: CUSTOM_NPC_PRESET_ID,
      name: targetConfig.name.trim() || DEFAULT_CUSTOM_SLOT_CONFIG.name,
      title: targetConfig.title.trim() || DEFAULT_CUSTOM_SLOT_CONFIG.title,
      expressions: { ...targetConfig.expressions },
    };
    saveCustomNpcSlot(finalConfig);
    setSavedCustomSlot(finalConfig);
    onSave(finalConfig);
    onClose();
  };

  const handleClearCustomSlot = (e: React.MouseEvent) => {
    e.stopPropagation();
    clearCustomNpcSlot();
    setSavedCustomSlot(null);
    if (draft.presetId === CUSTOM_NPC_PRESET_ID) {
      setDraft({
        ...DEFAULT_CUSTOM_SLOT_CONFIG,
        expressions: { ...DEFAULT_CUSTOM_SLOT_CONFIG.expressions },
      });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const isCustom = draft.presetId === CUSTOM_NPC_PRESET_ID;
    const fallbackMeta = isCustom ? DEFAULT_CUSTOM_SLOT_CONFIG : DEFAULT_NPC_CONFIG;
    const finalConfig: NpcConfig = {
      ...draft,
      name: draft.name.trim() || fallbackMeta.name,
      title: draft.title.trim() || fallbackMeta.title,
      expressions: { ...draft.expressions },
    };
    if (isCustom) {
      saveCustomNpcSlot(finalConfig);
      setSavedCustomSlot(finalConfig);
    }
    onSave(finalConfig);
    onClose();
  };

  return (
    <div
      className="guild-modal-overlay guild-anim-backdrop z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl guild-anim-modal bg-[#fbf6ea] dark:bg-[#1e1915] text-stone-900 dark:text-stone-100 rounded-2xl border-2 border-amber-700/50 shadow-2xl overflow-hidden flex flex-col max-h-full"
      >
          {/* Header */}
          <div className="px-5 py-4 border-b border-amber-800/20 dark:border-amber-700/30 bg-[#f4ead1] dark:bg-[#282019] flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-amber-600 text-amber-50 flex items-center justify-center shadow-xs">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold tracking-wide">看板娘 NPC 形象与设定</h3>
                <p className="text-[11px] text-stone-500 dark:text-stone-400">
                  支持修改称呼、立绘展示模式，或为 5 种表情替换图片 URL / 本地上传立绘
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />

          <form onSubmit={handleSubmit} className="p-5 space-y-5 overflow-y-auto flex-1">
            {/* Built-in Presets (Sprite Overlay Mode) */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-extrabold text-amber-900 dark:text-amber-200">
                  🎨 看板娘与背景预设（立绘叠加模式 · 一键切换）
                </span>
                <span className="text-[11px] text-stone-500 dark:text-stone-400">
                  选择后可微调下方配置，或点「立即启用」直接应用
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {NPC_PRESETS.map((preset) => {
                  const isSelected = draft.presetId === preset.id;
                  return (
                    <div
                      key={preset.id}
                      onClick={() => handleApplyPreset(preset, false)}
                      className={`group rounded-xl border-2 overflow-hidden cursor-pointer transition-all flex flex-col ${
                        isSelected
                          ? 'border-amber-500 bg-amber-500/10 shadow-md'
                          : 'border-amber-800/20 dark:border-amber-700/35 bg-white/75 dark:bg-stone-900/60 hover:border-amber-500/70'
                      }`}
                    >
                      {/* Composite Preview: Background + Overlaid Transparent Sprite */}
                      <div className="relative h-28 w-full overflow-hidden bg-[#1e1510]">
                        {preset.config.displayMode === 'sprite' && preset.config.customBgUrl ? (
                          <>
                            <img
                              src={resolveCachedNpcImageUrl(preset.config.customBgUrl)}
                              alt={preset.themeName}
                              className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                            <img
                              src={resolveCachedNpcImageUrl(preset.config.expressions.normal)}
                              alt={preset.config.name}
                              className="absolute bottom-0 right-2 h-[96%] w-auto object-contain drop-shadow-[0_4px_12px_rgba(0,0,0,0.8)]"
                            />
                          </>
                        ) : (
                          <>
                            <img
                              src={resolveCachedNpcImageUrl(preset.config.expressions.normal)}
                              alt={preset.config.name}
                              className="absolute inset-0 w-full h-full object-cover object-top"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                          </>
                        )}

                        <div className="absolute top-2 left-2 flex items-center gap-1.5 flex-wrap">
                          <span className="px-2 py-0.5 rounded-md bg-black/75 border border-amber-400/50 text-[10px] font-bold text-amber-100 backdrop-blur-xs">
                            {preset.badge}
                          </span>
                          {presetHasMotionPatches(preset.config) && (
                            <span className="px-1.5 py-0.5 rounded-md bg-emerald-600/85 border border-emerald-300/60 text-white text-[10px] font-bold backdrop-blur-xs">
                              ✨ 眨眼微表情
                            </span>
                          )}
                          {isSelected && (
                            <span className="px-1.5 py-0.5 rounded-md bg-amber-500 text-amber-950 text-[10px] font-extrabold flex items-center gap-0.5">
                              <Check className="w-3 h-3" />
                              当前选中
                            </span>
                          )}
                        </div>

                        <div className="absolute bottom-2 left-2.5 right-24 text-white">
                          <div className="text-xs font-extrabold truncate drop-shadow">
                            {preset.config.name} · {preset.config.title}
                          </div>
                          <div className="text-[10px] text-amber-200/90 truncate">{preset.themeName}</div>
                        </div>
                      </div>

                      <div className="p-2.5 flex items-center justify-between gap-2 text-[11px]">
                        <span className="text-stone-600 dark:text-stone-300 line-clamp-2 leading-snug">
                          {preset.desc}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleApplyPreset(preset, true);
                          }}
                          className="shrink-0 px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold shadow-2xs transition-colors cursor-pointer"
                        >
                          立即启用
                        </button>
                      </div>
                    </div>
                  );
                })}

                {/* 4th Card: Persistent User Custom Slot */}
                {(() => {
                  const isCustomSelected = draft.presetId === CUSTOM_NPC_PRESET_ID;
                  const previewConfig = isCustomSelected ? draft : savedCustomSlot;
                  const hasArt = hasCustomSlotArtwork(previewConfig);
                  const previewExprUrl = previewConfig
                    ? previewConfig.expressions.normal.trim() ||
                      Object.values(previewConfig.expressions).find((u) => u.trim().length > 0) ||
                      ''
                    : '';
                  const previewBgUrl =
                    previewConfig?.displayMode === 'sprite'
                      ? previewConfig.customBgUrl?.trim() || './npc/bg-starry-loft.jpg'
                      : '';
                  const canEnableImmediately =
                    hasCustomSlotArtwork(savedCustomSlot) || (isCustomSelected && hasArt);

                  return (
                    <div
                      key={CUSTOM_NPC_PRESET_ID}
                      onClick={() => handleSelectCustomSlot(false)}
                      className={`group rounded-xl border-2 overflow-hidden cursor-pointer transition-all flex flex-col ${
                        isCustomSelected
                          ? 'border-amber-500 bg-amber-500/10 shadow-md'
                          : 'border-dashed border-amber-700/40 dark:border-amber-600/45 bg-white/75 dark:bg-stone-900/60 hover:border-amber-500/80'
                      }`}
                    >
                      <div className="relative h-28 w-full overflow-hidden bg-gradient-to-br from-[#2a1f18] via-[#211812] to-[#16100c]">
                        {hasArt && previewConfig ? (
                          previewConfig.displayMode === 'sprite' ? (
                            <>
                              <img
                                src={resolveCachedNpcImageUrl(previewBgUrl)}
                                alt="自定义背景"
                                className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                              <img
                                src={resolveCachedNpcImageUrl(previewExprUrl)}
                                alt={previewConfig.name}
                                className="absolute bottom-0 right-2 h-[96%] w-auto object-contain drop-shadow-[0_4px_12px_rgba(0,0,0,0.8)]"
                              />
                            </>
                          ) : (
                            <>
                              <img
                                src={resolveCachedNpcImageUrl(previewExprUrl)}
                                alt={previewConfig.name}
                                className="absolute inset-0 w-full h-full object-cover object-top"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                            </>
                          )
                        ) : (
                          <div className="absolute inset-0 flex flex-col items-center justify-center text-amber-200/70 gap-1 pb-3">
                            <div className="w-8 h-8 rounded-full bg-amber-500/15 border border-amber-400/35 flex items-center justify-center">
                              <Upload className="w-4 h-4 text-amber-300" />
                            </div>
                            <span className="text-[11px] font-semibold text-amber-100/80">
                              尚未配置自定义立绘
                            </span>
                          </div>
                        )}

                        <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="px-2 py-0.5 rounded-md bg-black/75 border border-amber-400/50 text-[10px] font-bold text-amber-100 backdrop-blur-xs">
                              🛠️ 自定义
                            </span>
                            {isCustomSelected && (
                              <span className="px-1.5 py-0.5 rounded-md bg-amber-500 text-amber-950 text-[10px] font-extrabold flex items-center gap-0.5">
                                <Check className="w-3 h-3" />
                                当前选中
                              </span>
                            )}
                          </div>
                          {savedCustomSlot && (
                            <button
                              type="button"
                              onClick={handleClearCustomSlot}
                              title="清空已保存的自定义槽位"
                              className="p-1 rounded-md bg-black/65 hover:bg-rose-600/85 text-amber-100/80 hover:text-white border border-white/15 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>

                        <div className="absolute bottom-2 left-2.5 right-24 text-white">
                          <div className="text-xs font-extrabold truncate drop-shadow">
                            {previewConfig?.name || DEFAULT_CUSTOM_SLOT_CONFIG.name} ·{' '}
                            {previewConfig?.title || DEFAULT_CUSTOM_SLOT_CONFIG.title}
                          </div>
                          <div className="text-[10px] text-amber-200/90 truncate">
                            {hasArt ? '专属定制槽位（独立保存）' : '上传本地立绘或填入 URL'}
                          </div>
                        </div>
                      </div>

                      <div className="p-2.5 flex items-center justify-between gap-2 text-[11px]">
                        <span className="text-stone-600 dark:text-stone-300 line-clamp-2 leading-snug">
                          独立保存你的专属立绘与背景，切换内置预设也不会丢失
                        </span>
                        {canEnableImmediately ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleEnableCustomSlot();
                            }}
                            className="shrink-0 px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold shadow-2xs transition-colors cursor-pointer"
                          >
                            立即启用
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSelectCustomSlot(true);
                            }}
                            className="shrink-0 px-2.5 py-1 rounded-lg bg-stone-700 hover:bg-stone-800 dark:bg-amber-700/80 dark:hover:bg-amber-600 text-white text-[11px] font-bold shadow-2xs transition-colors cursor-pointer"
                          >
                            开始定制
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* Name, Title & Display Mode */}
            <div ref={editorSectionRef} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  看板娘名字
                </label>
                <input
                  type="text"
                  value={draft.name}
                  onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="例如：艾莉丝"
                  className="w-full px-3 py-2 text-xs rounded-xl bg-white/80 dark:bg-stone-900/80 border border-amber-800/25 dark:border-amber-700/40 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  公会头衔
                </label>
                <input
                  type="text"
                  value={draft.title}
                  onChange={(e) => setDraft((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="例如：公会首席接待员"
                  className="w-full px-3 py-2 text-xs rounded-xl bg-white/80 dark:bg-stone-900/80 border border-amber-800/25 dark:border-amber-700/40 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                />
              </div>
            </div>

            {/* Display Mode */}
            <div className="p-3 rounded-xl bg-amber-900/5 dark:bg-black/25 border border-amber-800/15 dark:border-amber-700/25 space-y-2.5">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                  立绘渲染模式
                </span>
                <div className="flex items-center gap-1.5 bg-white/70 dark:bg-stone-900 p-1 rounded-lg border border-amber-800/20">
                  <button
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, displayMode: 'scene' }))}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                      draft.displayMode === 'scene'
                        ? 'bg-amber-600 text-white shadow-2xs'
                        : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
                    }`}
                  >
                    全场景 CG 模式
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, displayMode: 'sprite' }))}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                      draft.displayMode === 'sprite'
                        ? 'bg-amber-600 text-white shadow-2xs'
                        : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
                    }`}
                  >
                    透明立绘叠加模式
                  </button>
                </div>
              </div>
              <p className="text-[11px] text-stone-500 dark:text-stone-400">
                {draft.displayMode === 'scene'
                  ? '全场景 CG 模式：图片直接铺满公会接待台背景（推荐用于自带背景的横版插画，默认内置立绘即为此模式）。'
                  : '透明立绘叠加模式：将角色立绘居中悬浮在公会背景之上，适合使用透明背景 PNG 人物立绘时开启。'}
              </p>

              {draft.displayMode === 'sprite' && (
                <div className="pt-1 space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={draft.customBgUrl || ''}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          presetId: CUSTOM_NPC_PRESET_ID,
                          customBgUrl: e.target.value,
                        }))
                      }
                      placeholder="可选：自定义背景图 URL（留空则使用默认公会暖光背景）"
                      className="flex-1 px-3 py-1.5 text-xs rounded-lg bg-white/80 dark:bg-stone-900/80 border border-amber-800/20 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                    />
                    <button
                      type="button"
                      onClick={() => triggerFilePicker('bg')}
                      className="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-amber-100 dark:bg-amber-900/50 text-amber-900 dark:text-amber-200 border border-amber-700/30 hover:bg-amber-200/70 transition-colors cursor-pointer shrink-0 flex items-center gap-1"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>传背景</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-amber-800/10 dark:border-amber-700/20">
                    <div className="min-w-0">
                      <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                        眨眼与微表情动画
                      </span>
                      <p className="text-[10.5px] text-stone-500 dark:text-stone-400">
                        {presetHasMotionPatches(draft)
                          ? '当前角色已配备局部眼部/面部差分，支持自然眨眼与微表情变化。'
                          : '当前立绘暂未配备局部差分贴片；切换至支持眨眼微表情的预设后将自动生效。'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          enableMotion: prev.enableMotion === false ? true : false,
                        }))
                      }
                      className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                        draft.enableMotion !== false
                          ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/45'
                          : 'bg-stone-200/70 dark:bg-stone-800 text-stone-600 dark:text-stone-400 border-stone-400/35'
                      }`}
                    >
                      {draft.enableMotion !== false ? '已开启' : '已关闭'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* AI Sprite & Background Generation Prompt Workshop */}
            <NpcPromptGuideSection copiedKey={copiedKey} onCopyText={copyText} />

            {/* Expressions List */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                    五种情感差分立绘配置
                  </span>
                  {draft.displayMode === 'sprite' && (
                    <button
                      type="button"
                      onClick={() => setAutoRemoveGreenBg((prev) => !prev)}
                      title="开启后，在立绘叠加模式下上传绿幕本地图片会自动执行色键泛洪抠图并消除边缘绿光溢出"
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold border transition-colors cursor-pointer ${
                        autoRemoveGreenBg
                          ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
                          : 'bg-stone-200/70 dark:bg-stone-800 text-stone-600 dark:text-stone-400 border-stone-400/30'
                      }`}
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>上传自动去绿幕：{autoRemoveGreenBg ? '已开启' : '已关闭'}</span>
                    </button>
                  )}
                </div>
                <span className="text-[11px] text-stone-400">支持本地图片（自动压缩存本地）或网络图片 URL</span>
              </div>

              {bgProcessNotice && (
                <div className="px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/35 text-[11px] text-amber-900 dark:text-amber-200 font-medium">
                  {bgProcessNotice}
                </div>
              )}

              <div className="space-y-2.5">
                {EXPRESSION_ORDER.map((expr) => {
                  const meta = EXPRESSION_META[expr];
                  const val = draft.expressions[expr] || '';
                  const exprCopyKey = `row-expr-${expr}`;
                  const isExprCopied = copiedKey === exprCopyKey;
                  return (
                    <div
                      key={expr}
                      className="p-2.5 rounded-xl bg-white/75 dark:bg-stone-900/60 border border-amber-800/20 dark:border-amber-700/30 flex items-center gap-3"
                    >
                      <div
                        className={`w-20 h-12 rounded-lg overflow-hidden border border-amber-800/20 shrink-0 flex items-center justify-center ${
                          draft.displayMode === 'sprite'
                            ? 'bg-[conic-gradient(#382d25_90deg,#241c17_90deg_180deg,#382d25_180deg_270deg,#241c17_270deg)] bg-[length:12px_12px]'
                            : 'bg-stone-200 dark:bg-stone-800'
                        }`}
                      >
                        {val ? (
                          <img
                            src={resolveCachedNpcImageUrl(val)}
                            alt={meta.label}
                            className={`w-full h-full ${
                              draft.displayMode === 'sprite'
                                ? 'object-contain object-bottom'
                                : 'object-cover object-top'
                            }`}
                          />
                        ) : (
                          <ImageIcon className="w-4 h-4 text-stone-400" />
                        )}
                      </div>

                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-xs font-bold text-stone-800 dark:text-stone-100">
                              {meta.label}
                            </span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300/60 dark:border-amber-800">
                              {meta.badge}
                            </span>
                            <span className="text-[10px] text-stone-400 hidden sm:inline truncate">
                              {meta.desc}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyText(exprCopyKey, EXPRESSION_PROMPT_SUFFIXES[expr].prompt)}
                            title={`复制「${meta.label}」表情动作 Prompt 后缀`}
                            className={`shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold border transition-colors cursor-pointer ${
                              isExprCopied
                                ? 'bg-emerald-600 text-white border-emerald-500'
                                : 'bg-amber-50/80 dark:bg-stone-800 hover:bg-amber-100 dark:hover:bg-stone-700 text-amber-800 dark:text-amber-300 border-amber-300/60 dark:border-amber-700/50'
                            }`}
                          >
                            {isExprCopied ? <Check className="w-2.5 h-2.5" /> : <Copy className="w-2.5 h-2.5" />}
                            <span>{isExprCopied ? '已复制后缀' : '复制表情词'}</span>
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={val.startsWith('data:') ? '[已上传本地图片]' : val}
                            onChange={(e) => {
                              const nextVal = e.target.value;
                              if (nextVal === '[已上传本地图片]') return;
                              setDraft((prev) => ({
                                ...prev,
                                presetId: CUSTOM_NPC_PRESET_ID,
                                expressions: { ...prev.expressions, [expr]: nextVal },
                              }));
                            }}
                            placeholder={
                              draft.presetId === CUSTOM_NPC_PRESET_ID
                                ? expr === 'normal'
                                  ? '请上传本地立绘或填入图片 URL'
                                  : '留空则回退至「日常微笑」立绘'
                                : DEFAULT_NPC_CONFIG.expressions[expr]
                            }
                            className="flex-1 min-w-0 px-2.5 py-1 text-[11px] font-mono rounded-lg bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 focus:outline-none focus:ring-1 focus:ring-amber-500"
                          />
                          {draft.displayMode === 'sprite' && Boolean(val.trim()) && (
                            <button
                              type="button"
                              disabled={uploadingKey === expr}
                              onClick={() => handleRemoveGreenBgForExpr(expr)}
                              title="对当前图片执行绿幕色键抠图并消除边缘绿光溢出，转换为透明 PNG"
                              className="px-2 py-1 text-[11px] font-semibold rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 border border-emerald-300/80 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors cursor-pointer shrink-0 flex items-center gap-1"
                            >
                              <Wand2 className="w-3 h-3" />
                              <span>去绿幕</span>
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={uploadingKey === expr}
                            onClick={() => triggerFilePicker(expr)}
                            className="px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300/80 dark:border-amber-800 hover:bg-amber-100 dark:hover:bg-amber-900/60 transition-colors cursor-pointer shrink-0 flex items-center gap-1"
                          >
                            <Upload className="w-3 h-3" />
                            <span>{uploadingKey === expr ? '处理中...' : '上传'}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Footer */}
            <div className="pt-3 border-t border-amber-800/20 dark:border-amber-700/30 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  onReset();
                  setDraft({
                    ...DEFAULT_NPC_CONFIG,
                    expressions: { ...DEFAULT_NPC_CONFIG.expressions },
                  });
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-stone-600 dark:text-stone-300 hover:bg-black/5 dark:hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>恢复默认立绘与设定</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 text-xs font-medium text-stone-600 dark:text-stone-300 hover:bg-black/5 dark:hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-xl shadow-sm transition-colors cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>保存设置</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
  );
};
