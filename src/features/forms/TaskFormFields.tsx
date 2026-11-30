import React, { useState } from 'react';
import { Check, Plus, Tag as TagIcon, X } from 'lucide-react';
import { TaskStatus, TASK_STATUS_CONFIG } from '../../types';
import { RPG_STATUS_META } from '../../utils/guildNpc';
import { COMMON_TAG_PRESETS } from './useTaskForm';

const STATUS_LIST: TaskStatus[] = ['in_progress', 'backlog', 'done', 'paused'];
const MODAL_STATUS_LIST: TaskStatus[] = ['backlog', 'in_progress', 'done', 'paused'];

interface TaskFormFieldsProps {
  variant: 'guild' | 'modal';
  title: string;
  onTitleChange: (val: string) => void;
  titleInputRef?: React.RefObject<HTMLInputElement | null>;
  status: TaskStatus;
  onStatusChange: (status: TaskStatus) => void;
  tags: string[];
  newTagInput: string;
  onNewTagInputChange: (val: string) => void;
  allTags: string[];
  onAddTag: (tag: string) => void;
  onRemoveTag: (tag: string) => void;
  onReorderTag?: (fromIdx: number, toIdx: number) => void;
}

export const TaskFormFields: React.FC<TaskFormFieldsProps> = ({
  variant,
  title,
  onTitleChange,
  titleInputRef,
  status,
  onStatusChange,
  tags,
  newTagInput,
  onNewTagInputChange,
  allTags,
  onAddTag,
  onRemoveTag,
  onReorderTag,
}) => {
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);

  if (variant === 'guild') {
    return (
      <>
        <div className="space-y-2">
          <label className="text-xs sm:text-sm font-bold text-stone-700 dark:text-amber-200 block">
            委托名称
          </label>
          <input
            ref={titleInputRef}
            type="text"
            required
            autoFocus
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            placeholder="输入委托标题（如：《黑神话：悟空》、《设计心理学》...）"
            className="w-full px-4 py-3 text-sm sm:text-base bg-white dark:bg-[#1a140f] border border-amber-800/30 dark:border-amber-600/40 rounded-xl text-stone-900 dark:text-amber-50 placeholder-stone-400 focus:outline-none focus:border-amber-500"
          />
        </div>

        <div className="space-y-2">
          <label className="text-xs sm:text-sm font-bold text-stone-700 dark:text-amber-200 block">
            初始 / 当前状态
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {STATUS_LIST.map((st) => {
              const meta = RPG_STATUS_META[st];
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => onStatusChange(st)}
                  className={`px-3 py-2.5 rounded-xl text-xs sm:text-sm font-bold border cursor-pointer transition-all ${
                    status === st
                      ? 'bg-amber-600 text-white border-amber-700 shadow-sm'
                      : 'guild-card text-stone-700 dark:text-amber-100 hover:border-amber-500'
                  }`}
                >
                  {meta.icon} {meta.rpgLabel}
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-4 rounded-2xl guild-card border space-y-3">
          <label className="text-xs sm:text-sm font-bold text-stone-700 dark:text-amber-200 block">
            分类标签（第一个标签将作为主分类）
          </label>
          <div className="flex flex-wrap items-center gap-2">
            {tags.map((tag, idx) => (
              <span
                key={tag}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs sm:text-sm font-semibold ${
                  idx === 0
                    ? 'bg-amber-500/25 text-amber-950 dark:text-amber-100 border border-amber-500/50'
                    : 'bg-black/5 dark:bg-white/10 text-stone-700 dark:text-stone-200 border border-amber-800/15'
                }`}
              >
                {idx === 0 && (
                  <span className="text-xs font-extrabold text-amber-700 dark:text-amber-300">主:</span>
                )}
                {tag}
                <button
                  type="button"
                  onClick={() => onRemoveTag(tag)}
                  className="hover:text-rose-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            ))}
            <input
              type="text"
              value={newTagInput}
              onChange={(e) => onNewTagInputChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ',') {
                  e.preventDefault();
                  onAddTag(newTagInput);
                }
              }}
              placeholder="+ 自定义标签(回车)"
              className="w-40 px-3 py-1 text-xs sm:text-sm bg-white dark:bg-[#1a140f] border border-amber-800/30 rounded-lg text-stone-900 dark:text-amber-50 focus:outline-none focus:border-amber-500"
            />
          </div>
          <div className="flex items-center gap-1.5 flex-wrap pt-1">
            {Array.from(new Set([...allTags, ...COMMON_TAG_PRESETS]))
              .filter((t) => !tags.includes(t))
              .slice(0, 10)
              .map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onAddTag(preset)}
                  className="text-xs px-2.5 py-1 rounded-lg bg-amber-900/5 dark:bg-white/5 hover:bg-amber-500/15 text-stone-700 dark:text-amber-200 border border-amber-800/15 cursor-pointer"
                >
                  +{preset}
                </button>
              ))}
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      {/* Title Input */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1.5">
          任务标题 <span className="text-rose-500">*</span>
        </label>
        <input
          ref={titleInputRef}
          type="text"
          required
          placeholder="例如：《黑神话：悟空》、《设计心理学》、《塞尔达王国之泪》..."
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          autoFocus
          className="w-full px-3.5 py-2.5 text-sm bg-zinc-50 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700 rounded-xl text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-medium"
        />
      </div>

      {/* Status Selection */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1.5">
          当前状态 / 所属泳道
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {MODAL_STATUS_LIST.map((st) => {
            const cfg = TASK_STATUS_CONFIG[st];
            const isSelected = status === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => onStatusChange(st)}
                className={`px-3 py-2 text-xs font-medium rounded-xl border flex items-center justify-between transition-all ${
                  isSelected
                    ? `${cfg.badgeBg} border-current shadow-xs ring-2 ring-blue-500/20 font-semibold`
                    : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-800/40 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span className={`w-2 h-2 rounded-full ${cfg.dotColor}`} />
                  <span>{cfg.label}</span>
                </div>
                {isSelected && <Check className="w-3.5 h-3.5" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tags Input & Presets */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 flex items-center gap-1">
            <TagIcon className="w-3.5 h-3.5" />
            <span>标签分类 (首个标签将作为甘特分组 Primary Tag)</span>
          </label>
          <span className="text-[11px] text-zinc-400">输入回车添加</span>
        </div>

        <div className="p-2 min-h-[46px] flex flex-wrap items-center gap-1.5 bg-zinc-50 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700 rounded-xl focus-within:ring-2 focus-within:ring-blue-500/20 focus-within:border-blue-500">
          {tags.map((tag, idx) => (
            <span
              key={tag}
              draggable={Boolean(onReorderTag)}
              onDragStart={(e) => {
                setDragIdx(idx);
                e.dataTransfer.effectAllowed = 'move';
              }}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                if (overIdx !== idx) setOverIdx(idx);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragIdx !== null && dragIdx !== idx) {
                  onReorderTag?.(dragIdx, idx);
                }
                setDragIdx(null);
                setOverIdx(null);
              }}
              onDragEnd={() => {
                setDragIdx(null);
                setOverIdx(null);
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium cursor-grab active:cursor-grabbing select-none ${
                dragIdx === idx ? 'opacity-40' : ''
              } ${
                overIdx === idx && dragIdx !== null && dragIdx !== idx
                  ? 'ring-2 ring-blue-500'
                  : ''
              } ${
                idx === 0
                  ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/60 dark:text-blue-300 ring-1 ring-blue-500/30'
                  : 'bg-zinc-200/80 text-zinc-700 dark:bg-zinc-700 dark:text-zinc-200'
              }`}
            >
              {idx === 0 && (
                <span className="text-[10px] uppercase font-bold text-blue-600 dark:text-blue-400">
                  主:
                </span>
              )}
              {tag}
              <button
                type="button"
                onClick={() => onRemoveTag(tag)}
                className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
          <input
            type="text"
            placeholder={tags.length === 0 ? '添加标签...' : ''}
            value={newTagInput}
            onChange={(e) => onNewTagInputChange(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                return;
              }
              if (e.key === 'Enter' || e.key === ',') {
                e.preventDefault();
                onAddTag(newTagInput);
              }
            }}
            className="flex-1 min-w-[80px] bg-transparent text-xs text-zinc-800 dark:text-zinc-200 placeholder-zinc-400 outline-none px-1 py-0.5"
          />
          {newTagInput.trim() && (
            <button
              type="button"
              onClick={() => onAddTag(newTagInput)}
              className="p-1 rounded bg-blue-600 text-white hover:bg-blue-700 text-xs"
            >
              <Plus className="w-3 h-3" />
            </button>
          )}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-zinc-400 mr-1">点选常用标签:</span>
          {Array.from(new Set([...allTags, ...COMMON_TAG_PRESETS]))
            .slice(0, 10)
            .map((preset) => {
              const isIncluded = tags.includes(preset);
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => (isIncluded ? onRemoveTag(preset) : onAddTag(preset))}
                  className={`text-[11px] px-2 py-0.5 rounded-md border transition-colors ${
                    isIncluded
                      ? 'bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-950/40 dark:border-blue-800 dark:text-blue-300 font-medium'
                      : 'bg-zinc-100 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/70'
                  }`}
                >
                  {isIncluded ? '✓ ' : '+ '}
                  {preset}
                </button>
              );
            })}
        </div>
      </div>
    </>
  );
};
