import React, { useState } from 'react';
import {
  BellRing,
  BookOpen,
  CheckCircle2,
  Cloud,
  Dices,
  Heart,
  Home,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import { TaskItem, TaskStatus } from '../../types';
import { formatHours } from '../../utils/date';
import { TaskTimeSlotAffinity } from '../../utils/timeDistribution';
import {
  EXPRESSION_META,
  getQuestCategoryBadge,
  GuildRankInfo,
  NpcConfig,
  NpcExpression,
  StaleTaskInfo,
} from '../../utils/guildNpc';
import { useTaskData } from '../../context/TaskDataContext';
import { useTaskUi } from '../../context/TaskUiContext';
import { useSync } from '../../context/SyncContext';
import { useViewport } from '../../context/ViewportContext';
import { TypewriterText } from './TypewriterText';
import { DialogueMode, OverlayMode } from './types';

interface FloatingHeart {
  id: number;
  x: number;
  y: number;
}

interface NpcStageBackdropProps {
  isSplitStage: boolean;
  activeOverlay: OverlayMode;
  dialogueMode: DialogueMode;
  todayStr: string;
  npcConfig: NpcConfig;
  expression: NpcExpression;
  dialogueText: string;
  affection: number;
  guildStats: GuildRankInfo;
  staleList: StaleTaskInfo[];
  activeInProgressTasks: TaskItem[];
  pinnedActiveTasks: TaskItem[];
  pinnedPeriodMatchLabel: string | null;
  taskTimeAffinityMap: Map<string, TaskTimeSlotAffinity>;
  uniqueExpressionRawUrls: string[];
  resolvedExpressionSrcMap: Map<string, string>;
  displayRawSrc: string;
  activeImgFailed: boolean;
  onImgLoad: (rawSrc: string) => void;
  onImgError: (rawSrc: string) => void;
  onChatterClick: () => void;
  onReturnToHub: () => void;
  onCollapseCompanion: () => void;
  onSwitchSection: (next: OverlayMode) => void;
  onOpenLedgerTab: (tab: TaskStatus) => void;
  onStartCheckInFlow: () => void;
  onStartCreateTask: (status?: TaskStatus) => void;
  onTriggerRandomPick: () => void;
  onStartStaleReview: () => void;
  onOpenSyncMenu: () => void;
  onInspectTask: (task: TaskItem) => void;
  onOpenCheckInForTask: (task: TaskItem, date: string) => void;
  onTriggerImportFile: () => void;
}

export const NpcStageBackdrop: React.FC<NpcStageBackdropProps> = ({
  isSplitStage,
  activeOverlay,
  dialogueMode,
  todayStr,
  npcConfig,
  expression,
  dialogueText,
  affection,
  guildStats,
  staleList,
  activeInProgressTasks,
  pinnedActiveTasks,
  pinnedPeriodMatchLabel,
  taskTimeAffinityMap,
  uniqueExpressionRawUrls,
  resolvedExpressionSrcMap,
  displayRawSrc,
  activeImgFailed,
  onImgLoad,
  onImgError,
  onChatterClick,
  onReturnToHub,
  onCollapseCompanion,
  onSwitchSection,
  onOpenLedgerTab,
  onStartCheckInFlow,
  onStartCreateTask,
  onTriggerRandomPick,
  onStartStaleReview,
  onOpenSyncMenu,
  onInspectTask,
  onOpenCheckInForTask,
  onTriggerImportFile,
}) => {
  const { tasks, getLog } = useTaskData();
  const { filteredTasks, setDriveSyncModalOpen } = useTaskUi();
  const { user } = useSync();
  const { isPortraitOrCompact, isShortLandscape, isStandalonePwa } = useViewport();

  const [floatingHearts, setFloatingHearts] = useState<FloatingHeart[]>([]);
  const [dismissedPwaRestoreHint, setDismissedPwaRestoreHint] = useState(false);

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (activeOverlay !== 'none') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const heartId = Date.now() + Math.random();
    const x = Math.max(40, Math.min(rect.width - 40, e.clientX - rect.left));
    const y = Math.max(40, Math.min(rect.height - 160, e.clientY - rect.top));

    setFloatingHearts((prev) => [...prev.slice(-6), { id: heartId, x, y }]);
    window.setTimeout(() => {
      setFloatingHearts((prev) => prev.filter((h) => h.id !== heartId));
    }, 1300);

    onChatterClick();
  };

  const hubChoiceCardPad = isShortLandscape
    ? 'px-2.5 py-2 sm:px-3 sm:py-2 rounded-xl'
    : 'p-2.5 sm:p-4 rounded-xl sm:rounded-2xl';

  return (
    <div
      onClick={handleStageClick}
      className={`relative z-10 min-h-0 flex flex-col justify-end overflow-hidden cursor-pointer group/stage transition-[width] duration-300 ease-out ${
        !isSplitStage
          ? 'w-full flex-1 h-full'
          : isPortraitOrCompact
            ? 'w-full h-[265px] sm:h-[290px] shrink-0 border-b border-amber-500/35'
            : activeOverlay === 'none'
              ? 'w-full lg:w-[40%] xl:w-[38%] 2xl:w-[36%] h-full shrink-0 border-r border-amber-500/35'
              : 'w-full lg:w-[31%] xl:w-[29%] 2xl:w-[27%] h-full shrink-0 border-r border-amber-500/35'
      }`}
    >
      {/* Warm fantasy fallback backdrop */}
      {npcConfig.displayMode !== 'sprite' && (
        <div className="absolute inset-0 bg-gradient-to-b from-[#332216] via-[#261810] to-[#1a110b]">
          <div className="absolute -top-20 left-1/4 w-96 h-96 rounded-full bg-amber-500/15 blur-3xl pointer-events-none" />
          <div className="absolute top-10 right-1/4 w-72 h-72 rounded-full bg-orange-400/10 blur-3xl pointer-events-none" />
        </div>
      )}

      {/* Pre-Mounted Scene CG Layers */}
      {npcConfig.displayMode === 'scene' && !activeImgFailed && (
        <div className="absolute inset-0 w-full h-full pointer-events-none">
          {uniqueExpressionRawUrls.map((rawSrc) => {
            const resolvedSrc = resolvedExpressionSrcMap.get(rawSrc) || rawSrc;
            const isActive = rawSrc === displayRawSrc;
            return (
              <img
                key={`scene-${rawSrc}`}
                src={resolvedSrc}
                alt={`${npcConfig.name} - ${EXPRESSION_META[expression].label}`}
                decoding="sync"
                loading="eager"
                onLoad={() => onImgLoad(rawSrc)}
                onError={() => onImgError(rawSrc)}
                className={`absolute inset-0 w-full h-full object-cover object-[center_18%] transition-opacity duration-200 ease-out ${
                  isActive ? 'opacity-100 z-[2]' : 'opacity-0 z-[1] pointer-events-none'
                }`}
                draggable={false}
              />
            );
          })}
        </div>
      )}

      {/* Bottom cinematic vignette */}
      <div
        className={`absolute inset-x-0 bottom-0 pointer-events-none ${
          npcConfig.displayMode === 'scene'
            ? 'h-44 bg-gradient-to-t from-[#140e0a] via-[#140e0a]/65 to-transparent'
            : 'h-32 bg-gradient-to-t from-[#140e0a]/85 via-[#140e0a]/35 to-transparent'
        }`}
      />

      {/* Floating Hearts on Click */}
      {floatingHearts.map((h) => (
        <div
          key={h.id}
          style={{ left: h.x, top: h.y }}
          className="absolute pointer-events-none z-30 flex items-center gap-1 text-rose-400 font-bold text-sm drop-shadow-md guild-heart-rise"
        >
          <Heart className="w-5 h-5 fill-rose-500 text-rose-400" />
          <span>+1</span>
        </div>
      ))}

      {/* Center Mode: Pinned Active Quests Board */}
      {!isSplitStage && activeInProgressTasks.length > 0 && (
        <div
          onClick={(e) => e.stopPropagation()}
          className={`hidden md:flex flex-col absolute z-20 cursor-default ${
            isShortLandscape
              ? 'top-2.5 left-3 w-64 sm:w-[272px]'
              : 'top-4 left-4 sm:top-6 sm:left-6 w-72 sm:w-80'
          }`}
          style={{
            maxHeight: isShortLandscape
              ? 'calc(100% - 214px - env(safe-area-inset-bottom, 0px))'
              : 'calc(100% - 280px)',
          }}
        >
          <div className="flex items-center justify-between gap-2 px-1.5 shrink-0 mb-1.5">
            <span className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-amber-200 drop-shadow truncate">
              📌 当前攻略中 ({activeInProgressTasks.length})
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              {isShortLandscape && pinnedPeriodMatchLabel && (
                <span
                  className="text-[10px] px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-200 border border-amber-400/35 font-bold whitespace-nowrap"
                  title={`⚡ 标记委托常在当前「${pinnedPeriodMatchLabel}」时段推进`}
                >
                  ⚡ {pinnedPeriodMatchLabel}常推
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  onOpenLedgerTab('in_progress');
                  onSwitchSection('ledger');
                }}
                className="text-xs text-amber-300/90 hover:text-amber-100 underline cursor-pointer whitespace-nowrap"
              >
                全部 →
              </button>
            </div>
          </div>
          <div
            className={`flex flex-col overflow-y-auto no-scrollbar min-h-0 pr-0.5 ${
              isShortLandscape ? 'gap-1' : 'gap-2'
            }`}
          >
            {pinnedActiveTasks.map((task) => {
              const cat = getQuestCategoryBadge(task.tags);
              const todayLog = getLog(task.id, todayStr);
              const affinity = taskTimeAffinityMap.get(task.id);
              return (
                <div
                  key={task.id}
                  onClick={() => onInspectTask(task)}
                  className={`shrink-0 min-h-[38px] rounded-xl bg-black/65 hover:bg-black/85 border border-amber-500/40 hover:border-amber-400/80 backdrop-blur-md text-amber-50 flex items-center justify-between gap-2 cursor-pointer transition-all shadow-lg ${
                    isShortLandscape ? 'px-2.5 py-1.5' : 'px-3.5 py-2'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span className="text-base shrink-0">{cat.icon}</span>
                    <span className="text-xs sm:text-sm font-bold truncate">{task.title}</span>
                  </div>
                  {affinity?.isCurrentPeriodMatch && (
                    <span
                      className="shrink-0 text-[10px] px-1.5 py-0.5 rounded-md bg-amber-400/20 text-amber-200 border border-amber-400/35 font-bold"
                      title={`以往常在「${affinity.matchedPeriodLabel ?? affinity.topPeriodLabel}」时段攻略此委托${
                        affinity.currentPeriodSessions > 0
                          ? `（该时段累计 ${affinity.currentPeriodSessions} 次 · ${formatHours(
                              affinity.currentPeriodHours
                            )}）`
                          : ''
                      }`}
                    >
                      {isShortLandscape
                        ? '⚡'
                        : `⚡ ${affinity.matchedPeriodLabel ?? affinity.topPeriodLabel}常推`}
                    </span>
                  )}
                  {todayLog ? (
                    <span className="shrink-0 text-xs px-2 py-0.5 rounded-md bg-emerald-500/25 text-emerald-300 border border-emerald-400/45 font-bold">
                      ✓ 已报
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenCheckInForTask(task, todayStr);
                      }}
                      className="shrink-0 text-xs px-2.5 py-1 min-h-[30px] rounded-lg bg-amber-500 hover:bg-amber-400 active:scale-95 text-amber-950 font-extrabold transition-all cursor-pointer"
                    >
                      打卡
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Split-Stage Mode: Top Companion Floating Controls */}
      {isSplitStage && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute top-2.5 left-3 right-3 z-20 flex items-center justify-between gap-2 cursor-default"
        >
          <button
            type="button"
            onClick={onReturnToHub}
            className="px-3 py-1.5 rounded-xl bg-black/70 hover:bg-black/85 border border-amber-400/50 text-amber-100 text-xs sm:text-sm font-bold flex items-center gap-1.5 backdrop-blur-md shadow-md cursor-pointer transition-colors"
          >
            <Home className="w-3.5 h-3.5 text-amber-300" />
            <span>返回大厅中央</span>
          </button>

          <div className="flex items-center gap-1.5">
            <div className="px-3 py-1.5 rounded-xl bg-black/70 border border-amber-400/40 text-xs sm:text-sm font-bold text-amber-100 flex items-center gap-2 backdrop-blur-md shadow-md">
              <span className="flex items-center gap-1 text-rose-300">
                <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-400" />
                <span>{affection}</span>
              </span>
              <span className="text-amber-400/50">·</span>
              <span className="text-amber-200">{EXPRESSION_META[expression].badge}</span>
            </div>
            {isPortraitOrCompact && (
              <button
                type="button"
                onClick={onCollapseCompanion}
                className="px-2.5 py-1.5 rounded-xl bg-black/75 hover:bg-black/90 border border-amber-400/50 text-amber-200 text-xs font-bold backdrop-blur-md shadow-md cursor-pointer transition-colors"
              >
                收起
              </button>
            )}
          </div>
        </div>
      )}

      {/* Shared Portrait Stage */}
      <div
        className={`absolute inset-x-0 z-10 pointer-events-none overflow-hidden ${
          isSplitStage && isPortraitOrCompact
            ? 'top-2 sm:top-3 bottom-[78px]'
            : !isSplitStage && isShortLandscape
              ? 'top-1.5 sm:top-2'
              : 'top-2 sm:top-3 bottom-[176px] sm:bottom-[188px] xl:bottom-[198px]'
        }`}
        style={
          !isSplitStage && isShortLandscape
            ? { bottom: 'calc(168px + env(safe-area-inset-bottom, 0px))' }
            : undefined
        }
      >
        {activeImgFailed ? (
          <div className="w-full h-full flex flex-col items-center justify-center text-amber-100/80 p-4 text-center">
            <div className="w-20 h-20 rounded-full bg-amber-900/50 border-2 border-amber-500/50 flex items-center justify-center text-3xl shadow-lg mb-2.5">
              {expression === 'cheer'
                ? '🎉'
                : expression === 'happy'
                  ? '😊'
                  : expression === 'thinking'
                    ? '🤔'
                    : expression === 'sleepy'
                      ? '🥱'
                      : '✨'}
            </div>
            <p className="text-sm sm:text-base font-bold text-amber-200">{npcConfig.name}</p>
            <p className="text-xs text-amber-300/75 mt-1 max-w-xs">
              当前表情立绘未加载，可点击右上角「看板娘」设置上传或更换图片
            </p>
          </div>
        ) : (
          npcConfig.displayMode === 'sprite' && (
            <div
              className={`w-full h-full ${
                isSplitStage && isPortraitOrCompact
                  ? 'pt-3 sm:pt-3'
                  : isShortLandscape
                    ? 'pt-2'
                    : 'pt-6 sm:pt-4'
              }`}
            >
              <div className="relative w-full h-full">
                {uniqueExpressionRawUrls.map((rawSrc) => {
                  const resolvedSrc = resolvedExpressionSrcMap.get(rawSrc) || rawSrc;
                  const isActive = rawSrc === displayRawSrc;
                  return (
                    <div
                      key={`sprite-${rawSrc}`}
                      className={`absolute inset-0 flex items-end justify-center pointer-events-none transition-opacity duration-150 ${
                        isActive ? 'opacity-100 z-[2]' : 'opacity-0 z-[1]'
                      }`}
                    >
                      <img
                        src={resolvedSrc}
                        alt={`${npcConfig.name} - ${EXPRESSION_META[expression].label}`}
                        decoding="sync"
                        loading="eager"
                        onLoad={() => onImgLoad(rawSrc)}
                        onError={() => onImgError(rawSrc)}
                        className="h-full w-auto max-w-none shrink-0 object-contain object-bottom drop-shadow-[0_12px_28px_rgba(0,0,0,0.65)] guild-float-slow"
                        draggable={false}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )
        )}
      </div>

      {/* ── CENTER RECEPTION MODE UI ── */}
      {!isSplitStage && (
        <div
          onClick={(e) => e.stopPropagation()}
          className={`relative mt-auto shrink-0 z-20 flex justify-center cursor-default max-h-full ${
            isShortLandscape ? 'px-3 sm:px-5 pt-4' : 'px-3 sm:px-8 pt-5'
          }`}
          style={{
            paddingBottom: isShortLandscape
              ? 'calc(0.625rem + env(safe-area-inset-bottom, 0px))'
              : 'calc(1.25rem + env(safe-area-inset-bottom, 0px))',
          }}
        >
          <div className="relative w-full max-w-5xl max-h-full flex flex-col">
            {/* Nameplate & Affection Pill */}
            <div className="absolute -top-3.5 left-4 right-4 sm:left-6 sm:right-6 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
              <div className="flex items-center gap-2 pointer-events-auto">
                <div className="px-3.5 sm:px-4 py-1 rounded-xl bg-gradient-to-r from-amber-600 to-amber-700 border border-amber-300/80 text-amber-50 text-xs sm:text-base font-extrabold tracking-wider shadow-lg flex items-center gap-1.5">
                  <span>【{npcConfig.title}】</span>
                  <span className="text-amber-200">{npcConfig.name}</span>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-black/80 border border-amber-500/40 text-xs sm:text-sm font-semibold text-amber-200 backdrop-blur-sm">
                  {EXPRESSION_META[expression].badge}
                </span>
              </div>

              <div className="hidden sm:flex items-center gap-2 pointer-events-auto">
                <span
                  className="px-3 py-1 rounded-lg bg-black/80 border border-rose-500/40 text-xs sm:text-sm font-bold text-rose-300 flex items-center gap-1.5 backdrop-blur-sm"
                  title="点击看板娘可提升默契度"
                >
                  <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-400" />
                  <span>默契度 {affection}</span>
                </span>
                <button
                  type="button"
                  onClick={onChatterClick}
                  className="px-3 py-1 rounded-lg bg-[#2a2019] hover:bg-[#382b22] border border-amber-500/45 text-xs sm:text-sm font-bold text-amber-200 flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  <span>闲聊互动</span>
                </button>
              </div>
            </div>

            <div
              className={`w-full overflow-y-auto overscroll-contain bg-[#18120e]/92 backdrop-blur-md border-2 border-amber-500/70 shadow-[0_24px_64px_rgba(0,0,0,0.8)] text-amber-50 ${
                isShortLandscape
                  ? 'px-3.5 pt-7 pb-2.5 sm:px-4 rounded-2xl'
                  : 'p-3 pt-5 sm:p-5 sm:pt-6 xl:p-6 xl:pt-6 rounded-2xl sm:rounded-3xl'
              }`}
            >
              <TypewriterText
                text={dialogueText}
                className={
                  isShortLandscape
                    ? 'text-sm sm:text-[15px] leading-snug min-h-[1.6rem] mt-0.5 mb-2'
                    : 'text-sm sm:text-lg xl:text-xl leading-snug sm:leading-relaxed min-h-[2.2rem] sm:min-h-[3.2rem] mt-0.5 sm:mt-1 mb-2.5 sm:mb-3.5'
                }
                cursorClassName="inline-block w-2 h-5 ml-1.5 bg-amber-400 animate-pulse align-middle"
              />

              {/* Empty Standalone PWA Quick-Restore Guidance */}
              {isStandalonePwa && tasks.length === 0 && !user && !dismissedPwaRestoreHint && (
                <div className="mb-2.5 p-2.5 sm:px-3.5 sm:py-2 rounded-xl bg-sky-950/65 border border-sky-400/45 flex flex-wrap items-center justify-between gap-2 text-xs text-sky-100">
                  <span className="leading-snug">
                    主屏幕 PWA 使用独立本地存储，若浏览器已有记录可一键恢复：
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setDriveSyncModalOpen(true)}
                      className="px-2.5 py-1 rounded-lg bg-sky-500/25 hover:bg-sky-500/35 border border-sky-300/45 text-sky-100 font-bold cursor-pointer transition-colors"
                    >
                      ☁️ 云同步恢复
                    </button>
                    <button
                      type="button"
                      onClick={onTriggerImportFile}
                      className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-amber-100 font-bold cursor-pointer transition-colors"
                    >
                      📥 导入备份
                    </button>
                    <button
                      type="button"
                      onClick={() => setDismissedPwaRestoreHint(true)}
                      aria-label="关闭恢复提示"
                      className="p-1 rounded-lg text-sky-200/70 hover:text-white hover:bg-white/10 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* 6 Large RPG Choice Cards */}
              <div
                className={`grid grid-cols-2 md:grid-cols-3 ${
                  isShortLandscape ? 'gap-1.5' : 'gap-1.5 sm:gap-2.5'
                }`}
              >
                <button
                  type="button"
                  onClick={onStartCheckInFlow}
                  className={`guild-choice-btn ${hubChoiceCardPad} bg-gradient-to-br from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-amber-950 border border-amber-200/80 shadow-lg text-left flex cursor-pointer ${
                    isShortLandscape
                      ? 'items-center gap-2.5'
                      : 'items-center gap-2 sm:items-start sm:gap-3'
                  }`}
                >
                  <div
                    className={`${
                      isShortLandscape
                        ? 'p-1.5 rounded-lg'
                        : 'p-1.5 sm:p-2 rounded-lg sm:rounded-xl'
                    } bg-black/15 shrink-0`}
                  >
                    <CheckCircle2
                      className={isShortLandscape ? 'w-4 h-4' : 'w-4 h-4 sm:w-5 sm:h-5'}
                    />
                  </div>
                  <div className="min-w-0">
                    <div
                      className={`${isShortLandscape ? 'text-xs sm:text-sm' : 'text-xs sm:text-base'} font-extrabold leading-tight`}
                    >
                      汇报今日进度
                    </div>
                    <div
                      className={`${isShortLandscape ? 'text-[11px] leading-tight mt-0.5' : 'hidden sm:block text-xs mt-1'} text-amber-950/80 font-semibold truncate`}
                    >
                      今日已报 {guildStats.todayCheckedCount} 项 · 攻略中 {guildStats.inProgressCount} 项
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onSwitchSection('ledger')}
                  className={`guild-choice-btn ${hubChoiceCardPad} bg-[#2a2019]/95 hover:bg-[#382b22] text-amber-50 border border-amber-500/45 text-left flex cursor-pointer ${
                    isShortLandscape
                      ? 'items-center gap-2.5'
                      : 'items-center gap-2 sm:items-start sm:gap-3'
                  }`}
                >
                  <div
                    className={`${
                      isShortLandscape
                        ? 'p-1.5 rounded-lg'
                        : 'p-1.5 sm:p-2 rounded-lg sm:rounded-xl'
                    } bg-amber-500/20 text-amber-300 shrink-0`}
                  >
                    <BookOpen
                      className={isShortLandscape ? 'w-4 h-4' : 'w-4 h-4 sm:w-5 sm:h-5'}
                    />
                  </div>
                  <div className="min-w-0">
                    <div
                      className={`${isShortLandscape ? 'text-xs sm:text-sm' : 'text-xs sm:text-base'} font-extrabold leading-tight`}
                    >
                      翻阅委托账本
                    </div>
                    <div
                      className={`${isShortLandscape ? 'text-[11px] leading-tight mt-0.5' : 'hidden sm:block text-xs mt-1'} text-amber-200/75 truncate`}
                    >
                      共 {filteredTasks.length} 份委托 · 四状态分类管理
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onStartCreateTask('in_progress')}
                  className={`guild-choice-btn ${hubChoiceCardPad} bg-[#2a2019]/95 hover:bg-[#382b22] text-amber-50 border border-amber-500/45 text-left flex cursor-pointer ${
                    isShortLandscape
                      ? 'items-center gap-2.5'
                      : 'items-center gap-2 sm:items-start sm:gap-3'
                  }`}
                >
                  <div
                    className={`${
                      isShortLandscape
                        ? 'p-1.5 rounded-lg'
                        : 'p-1.5 sm:p-2 rounded-lg sm:rounded-xl'
                    } bg-emerald-500/20 text-emerald-300 shrink-0`}
                  >
                    <Plus className={isShortLandscape ? 'w-4 h-4' : 'w-4 h-4 sm:w-5 sm:h-5'} />
                  </div>
                  <div className="min-w-0">
                    <div
                      className={`${isShortLandscape ? 'text-xs sm:text-sm' : 'text-xs sm:text-base'} font-extrabold leading-tight`}
                    >
                      登记新的委托
                    </div>
                    <div
                      className={`${isShortLandscape ? 'text-[11px] leading-tight mt-0.5' : 'hidden sm:block text-xs mt-1'} text-amber-200/75 truncate`}
                    >
                      立项新游戏 / 书籍 / 影视目标
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={onTriggerRandomPick}
                  className={`guild-choice-btn ${hubChoiceCardPad} bg-[#2a2019]/95 hover:bg-[#382b22] text-amber-50 border border-amber-500/45 text-left flex cursor-pointer ${
                    isShortLandscape
                      ? 'items-center gap-2.5'
                      : 'items-center gap-2 sm:items-start sm:gap-3'
                  }`}
                >
                  <div
                    className={`${
                      isShortLandscape
                        ? 'p-1.5 rounded-lg'
                        : 'p-1.5 sm:p-2 rounded-lg sm:rounded-xl'
                    } bg-purple-500/20 text-purple-300 shrink-0`}
                  >
                    <Dices className={isShortLandscape ? 'w-4 h-4' : 'w-4 h-4 sm:w-5 sm:h-5'} />
                  </div>
                  <div className="min-w-0">
                    <div
                      className={`${isShortLandscape ? 'text-xs sm:text-sm' : 'text-xs sm:text-base'} font-extrabold leading-tight`}
                    >
                      帮我抽个坑填
                    </div>
                    <div
                      className={`${isShortLandscape ? 'text-[11px] leading-tight mt-0.5' : 'hidden sm:block text-xs mt-1'} text-amber-200/75 truncate`}
                    >
                      从 {guildStats.backlogCount} 项待接取中随机抽取
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={onStartStaleReview}
                  className={`guild-choice-btn ${hubChoiceCardPad} border text-left flex cursor-pointer ${
                    isShortLandscape
                      ? 'items-center gap-2.5'
                      : 'items-center gap-2 sm:items-start sm:gap-3'
                  } ${
                    staleList.length > 0
                      ? 'bg-rose-950/75 hover:bg-rose-900/80 text-rose-50 border-rose-400/55'
                      : 'bg-[#2a2019]/95 hover:bg-[#382b22] text-amber-50 border-amber-500/45'
                  }`}
                >
                  <div
                    className={`${
                      isShortLandscape
                        ? 'p-1.5 rounded-lg'
                        : 'p-1.5 sm:p-2 rounded-lg sm:rounded-xl'
                    } shrink-0 ${
                      staleList.length > 0
                        ? 'bg-rose-500/25 text-rose-300'
                        : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    <BellRing
                      className={isShortLandscape ? 'w-4 h-4' : 'w-4 h-4 sm:w-5 sm:h-5'}
                    />
                  </div>
                  <div className="min-w-0">
                    <div
                      className={`${isShortLandscape ? 'text-xs sm:text-sm' : 'text-xs sm:text-base'} font-extrabold leading-tight flex items-center gap-1`}
                    >
                      <span className="truncate">催更巡检</span>
                      {staleList.length > 0 && (
                        <span className="sm:hidden text-[10px] px-1.5 py-0.2 rounded-full bg-rose-500/35 text-rose-200 font-mono shrink-0">
                          {staleList.length}
                        </span>
                      )}
                    </div>
                    <div
                      className={`${isShortLandscape ? 'text-[11px] leading-tight mt-0.5' : 'hidden sm:block text-xs mt-1'} text-amber-200/80 truncate`}
                    >
                      {staleList.length > 0
                        ? `${staleList.length} 项委托已超 3 天未推进`
                        : '巡检久未推进的攻略中委托'}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={onOpenSyncMenu}
                  className={`guild-choice-btn ${hubChoiceCardPad} bg-[#2a2019]/95 hover:bg-[#382b22] text-amber-50 border border-amber-500/45 text-left flex cursor-pointer ${
                    isShortLandscape
                      ? 'items-center gap-2.5'
                      : 'items-center gap-2 sm:items-start sm:gap-3'
                  }`}
                >
                  <div
                    className={`${
                      isShortLandscape
                        ? 'p-1.5 rounded-lg'
                        : 'p-1.5 sm:p-2 rounded-lg sm:rounded-xl'
                    } bg-sky-500/20 text-sky-300 shrink-0`}
                  >
                    <Cloud className={isShortLandscape ? 'w-4 h-4' : 'w-4 h-4 sm:w-5 sm:h-5'} />
                  </div>
                  <div className="min-w-0">
                    <div
                      className={`${isShortLandscape ? 'text-xs sm:text-sm' : 'text-xs sm:text-base'} font-extrabold leading-tight`}
                    >
                      同步与备份
                    </div>
                    <div
                      className={`${isShortLandscape ? 'text-[11px] leading-tight mt-0.5' : 'hidden sm:block text-xs mt-1'} text-amber-200/75 truncate`}
                    >
                      GitHub Gist / 本地目录 / JSON 备份
                    </div>
                  </div>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── SPLIT-STAGE LEFT COMPANION UI ── */}
      {isSplitStage && (
        <div
          onClick={(e) => e.stopPropagation()}
          className={`relative mt-auto shrink-0 z-20 bg-[#18120e]/92 backdrop-blur-md border-2 border-amber-500/70 rounded-2xl shadow-2xl text-amber-50 cursor-default ${
            isPortraitOrCompact
              ? 'mx-2.5 p-2.5 sm:p-3'
              : 'mx-3 sm:mx-4 p-3.5 sm:p-4'
          }`}
          style={{
            marginBottom: isPortraitOrCompact
              ? 'calc(0.5rem + env(safe-area-inset-bottom, 0px))'
              : 'calc(0.75rem + env(safe-area-inset-bottom, 0px))',
          }}
        >
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <div className="flex items-baseline gap-1.5 min-w-0">
              <span className="text-sm sm:text-base font-extrabold text-amber-200 tracking-wide shrink-0">
                {npcConfig.name}
              </span>
              {npcConfig.title && (
                <span className="text-xs text-amber-300/75 font-semibold truncate">
                  · {npcConfig.title}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onChatterClick}
                className="text-xs px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/20 text-amber-200 font-semibold cursor-pointer transition-colors"
              >
                💬 闲聊
              </button>
            </div>
          </div>

          <TypewriterText
            text={dialogueText}
            className={
              isPortraitOrCompact
                ? 'text-xs sm:text-sm leading-snug min-h-[2rem]'
                : 'text-sm sm:text-base xl:text-lg leading-relaxed min-h-[3.75rem]'
            }
            cursorClassName="inline-block w-1.5 h-4 ml-1 bg-amber-400 animate-pulse align-middle"
          />

          {/* Quick Affair Switcher Bar */}
          <div
            className={`border-t border-amber-500/25 ${
              isPortraitOrCompact
                ? 'pt-1.5 mt-1.5 flex flex-wrap gap-1.5'
                : 'pt-2.5 mt-2.5 grid grid-cols-3 gap-1.5'
            }`}
          >
            <button
              type="button"
              onClick={onStartCheckInFlow}
              className={`rounded-lg text-xs font-bold border transition-colors cursor-pointer truncate ${
                isPortraitOrCompact ? 'px-2.5 py-1' : 'px-2 py-1.5 text-center'
              } ${
                activeOverlay === 'none' &&
                (dialogueMode === 'select_checkin_task' || dialogueMode === 'checkin_form')
                  ? 'bg-amber-500 text-amber-950 border-amber-300'
                  : 'bg-[#2a2019] hover:bg-[#382b22] text-amber-100 border-amber-500/35'
              }`}
            >
              📝 汇报打卡
            </button>
            <button
              type="button"
              onClick={() => onStartCreateTask('in_progress')}
              className={`rounded-lg text-xs font-bold border transition-colors cursor-pointer truncate ${
                isPortraitOrCompact ? 'px-2.5 py-1' : 'px-2 py-1.5 text-center'
              } ${
                activeOverlay === 'none' && dialogueMode === 'create_task'
                  ? 'bg-amber-500 text-amber-950 border-amber-300'
                  : 'bg-[#2a2019] hover:bg-[#382b22] text-amber-100 border-amber-500/35'
              }`}
            >
              ✨ 新建委托
            </button>
            <button
              type="button"
              onClick={() => onSwitchSection('ledger')}
              className={`rounded-lg text-xs font-bold border transition-colors cursor-pointer truncate ${
                isPortraitOrCompact ? 'px-2.5 py-1' : 'px-2 py-1.5 text-center'
              } ${
                activeOverlay === 'ledger'
                  ? 'bg-amber-500 text-amber-950 border-amber-300'
                  : 'bg-[#2a2019] hover:bg-[#382b22] text-amber-100 border-amber-500/35'
              }`}
            >
              📖 委托账本
            </button>
            <button
              type="button"
              onClick={onTriggerRandomPick}
              className={`rounded-lg text-xs font-bold border transition-colors cursor-pointer truncate ${
                isPortraitOrCompact ? 'px-2.5 py-1' : 'px-2 py-1.5 text-center'
              } ${
                activeOverlay === 'none' && dialogueMode === 'random_pick'
                  ? 'bg-amber-500 text-amber-950 border-amber-300'
                  : 'bg-[#2a2019] hover:bg-[#382b22] text-amber-100 border-amber-500/35'
              }`}
            >
              🎲 帮我抽坑
            </button>
            <button
              type="button"
              onClick={onStartStaleReview}
              className={`rounded-lg text-xs font-bold border transition-colors cursor-pointer truncate ${
                isPortraitOrCompact ? 'px-2.5 py-1' : 'px-2 py-1.5 text-center'
              } ${
                activeOverlay === 'none' && dialogueMode === 'stale_review'
                  ? 'bg-amber-500 text-amber-950 border-amber-300'
                  : 'bg-[#2a2019] hover:bg-[#382b22] text-amber-100 border-amber-500/35'
              }`}
            >
              🔔 催更{staleList.length > 0 ? `(${staleList.length})` : ''}
            </button>
            {!isPortraitOrCompact && (
              <button
                type="button"
                onClick={onOpenSyncMenu}
                className={`px-2 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer truncate text-center ${
                  activeOverlay === 'none' && dialogueMode === 'sync_menu'
                    ? 'bg-amber-500 text-amber-950 border-amber-300'
                    : 'bg-[#2a2019] hover:bg-[#382b22] text-amber-100 border-amber-500/35'
                }`}
              >
                ☁️ 同步备份
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
