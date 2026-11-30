import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  Cloud,
  Download,
  Flame,
  FolderSync,
  Heart,
  Home,
  MoreHorizontal,
  Redo2,
  RefreshCw,
  ScrollText,
  Search,
  Settings,
  SlidersHorizontal,
  Tag,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { GuildRankInfo } from '../../utils/guildNpc';
import { useTaskData } from '../../context/TaskDataContext';
import { useTaskUi } from '../../context/TaskUiContext';
import { useSync } from '../../context/SyncContext';
import { useViewport } from '../../context/ViewportContext';
import { PomodoroHudPill } from '../pomodoro/PomodoroHudPill';
import { RestHudPill } from '../pomodoro/RestFlowPanel';
import { LiveClockBadge } from './LiveClockBadge';
import { DialogueMode, OverlayMode } from './types';

interface GuildHudBarProps {
  guildStats: GuildRankInfo;
  affection: number;
  todayStr: string;
  activeOverlay: OverlayMode;
  dialogueMode: DialogueMode;
  restTargetEndMs: number | null;
  hasPwaUpdate: boolean;
  isCheckingPwaUpdate: boolean;
  onCheckPwaUpdate?: () => Promise<boolean>;
  onApplyPwaUpdate?: () => void;
  onSwitchSection: (next: OverlayMode) => void;
  onOpenPomodoro: () => void;
  onOpenRestCountdown: () => void;
  onOpenNpcModal: () => void;
  onTriggerImportFile: () => void;
}

export const GuildHudBar: React.FC<GuildHudBarProps> = ({
  guildStats,
  affection,
  todayStr,
  activeOverlay,
  dialogueMode,
  restTargetEndMs,
  hasPwaUpdate,
  isCheckingPwaUpdate,
  onCheckPwaUpdate,
  onApplyPwaUpdate,
  onSwitchSection,
  onOpenPomodoro,
  onOpenRestCountdown,
  onOpenNpcModal,
  onTriggerImportFile,
}) => {
  const {
    tasks,
    allTags,
    canUndo,
    canRedo,
    lastUndoDescription,
    lastRedoDescription,
    undo,
    redo,
    exportData,
  } = useTaskData();
  const {
    filteredTasks,
    searchQuery,
    setSearchQuery,
    selectedTag,
    setSelectedTag,
    setDriveSyncModalOpen,
    setLocalSyncModalOpen,
  } = useTaskUi();
  const { user, isSyncing, syncStatus, hasUnsyncedDriveChanges, localSync } = useSync();
  const { isShortLandscape } = useViewport();

  const [showFilterBar, setShowFilterBar] = useState(false);
  const [showAllTagChips, setShowAllTagChips] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showMoreMenu) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setShowMoreMenu(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowMoreMenu(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showMoreMenu]);

  // O(N + T log T) precomputed tag counts
  const { sortedAllTags, tagCountMap } = useMemo(() => {
    const counts = new Map<string, number>();
    for (let i = 0; i < tasks.length; i++) {
      const tags = tasks[i].tags;
      if (!tags) continue;
      for (let j = 0; j < tags.length; j++) {
        const tag = tags[j];
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }
    const sorted = [...allTags].sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0));
    return { sortedAllTags: sorted, tagCountMap: counts };
  }, [allTags, tasks]);

  const hasActiveFilters = Boolean(searchQuery.trim() || selectedTag);

  const driveDotClass = !user
    ? 'bg-stone-400'
    : syncStatus === 'conflict'
      ? 'bg-rose-500 animate-pulse'
      : syncStatus === 'error'
        ? 'bg-rose-500'
        : isSyncing
          ? 'bg-blue-400 animate-pulse'
          : hasUnsyncedDriveChanges
            ? 'bg-amber-400'
            : 'bg-emerald-400';

  const localDotClass = !localSync.supported || !localSync.enabled
    ? 'bg-stone-400'
    : localSync.status === 'error'
      ? 'bg-rose-500'
      : localSync.status === 'needs-permission'
        ? 'bg-amber-400'
        : localSync.status === 'syncing'
          ? 'bg-blue-400 animate-pulse'
          : 'bg-emerald-400';

  return (
    <header
      className="relative z-40 bg-[#231811] border-b border-amber-600/40 shrink-0"
      style={{
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingLeft: 'env(safe-area-inset-left, 0px)',
        paddingRight: 'env(safe-area-inset-right, 0px)',
      }}
    >
      <div
        className={
          isShortLandscape
            ? 'px-3 sm:px-4 py-1.5 space-y-1.5'
            : 'px-2.5 sm:px-6 py-1.5 sm:py-2.5 space-y-1.5 sm:space-y-2'
        }
      >
        <div className="flex items-center justify-between gap-1 sm:flex-wrap sm:gap-1.5 xl:gap-2">
          {/* Left: Rank Badge, Live Clock/Period & Guild Micro-Stats */}
          <div className="flex items-center gap-1 sm:gap-1.5 xl:gap-2 flex-nowrap sm:flex-wrap min-w-0">
            <div
              className={`flex items-center gap-1.5 xl:gap-2 px-2 sm:px-2.5 xl:px-3 py-1 xl:py-1.5 rounded-xl bg-gradient-to-r ${guildStats.tierColorClass} border shadow-sm`}
              title={`Lv.${guildStats.level} ${guildStats.rankTitle} · 经验值 ${guildStats.exp} EXP（距下一级还需 ${guildStats.nextLevelExp - guildStats.exp} EXP）`}
            >
              <Award className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
              <div className="leading-none">
                <div className="text-xs sm:text-sm font-extrabold tracking-wide flex items-center gap-1.5 whitespace-nowrap">
                  <span>Lv.{guildStats.level}</span>
                  <span className="hidden xl:inline">{guildStats.rankTitle}</span>
                </div>
                <div className="w-10 sm:w-16 xl:w-28 h-1.5 bg-black/25 rounded-full overflow-hidden mt-1">
                  <div
                    className="h-full bg-white/90 rounded-full transition-all duration-300"
                    style={{ width: `${guildStats.levelProgressPct}%` }}
                  />
                </div>
              </div>
            </div>

            <LiveClockBadge />

            <div className="hidden xl:flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-black/40 border border-amber-500/25 text-xs sm:text-sm text-amber-100">
              <span className="flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-orange-400" />
                <span>连击 {guildStats.streakDays} 天</span>
              </span>
              <span className="w-1 h-1 rounded-full bg-amber-500/40" />
              <span>今日 {guildStats.todayCheckedCount} 卡</span>
              <span className="w-1 h-1 rounded-full bg-amber-500/40" />
              <span
                className="flex items-center gap-1 text-rose-300 font-semibold"
                title="点击看板娘可提升默契度"
              >
                <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-400" />
                <span>{affection}</span>
              </span>
            </div>
          </div>

          {/* Center: Primary Guild Navigation Tabs (sm+; <640px uses Bottom Tab Bar) */}
          <nav className="hidden sm:flex items-center flex-wrap lg:flex-nowrap gap-1 xl:gap-1.5 bg-black/45 p-1 xl:p-1.5 rounded-xl border border-amber-600/35 shrink-0">
            <button
              type="button"
              onClick={() => onSwitchSection('none')}
              className={`flex items-center gap-1.5 px-2.5 xl:px-3.5 py-1.5 min-h-[36px] rounded-lg text-xs xl:text-sm font-extrabold whitespace-nowrap transition-all cursor-pointer ${
                activeOverlay === 'none'
                  ? 'bg-amber-500 text-amber-950 shadow-sm'
                  : 'text-amber-100/85 hover:text-amber-50 hover:bg-white/10'
              }`}
            >
              <Home className="w-4 h-4 shrink-0" />
              <span>接待大厅</span>
            </button>

            <button
              type="button"
              onClick={() => onSwitchSection(activeOverlay === 'ledger' ? 'none' : 'ledger')}
              className={`flex items-center gap-1.5 px-2.5 xl:px-3.5 py-1.5 min-h-[36px] rounded-lg text-xs xl:text-sm font-extrabold whitespace-nowrap transition-all cursor-pointer ${
                activeOverlay === 'ledger'
                  ? 'bg-amber-500 text-amber-950 shadow-sm'
                  : 'text-amber-100/85 hover:text-amber-50 hover:bg-white/10'
              }`}
            >
              <BookOpen className="w-4 h-4 shrink-0" />
              <span>委托账本</span>
              <span
                className={`text-xs font-mono px-1.5 py-0.2 rounded-full ${
                  activeOverlay === 'ledger'
                    ? 'bg-black/15 text-amber-950'
                    : 'bg-amber-500/25 text-amber-200'
                }`}
              >
                {filteredTasks.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onSwitchSection(activeOverlay === 'gantt' ? 'none' : 'gantt')}
              className={`flex items-center gap-1.5 px-2.5 xl:px-3.5 py-1.5 min-h-[36px] rounded-lg text-xs xl:text-sm font-extrabold whitespace-nowrap transition-all cursor-pointer ${
                activeOverlay === 'gantt'
                  ? 'bg-amber-500 text-amber-950 shadow-sm'
                  : 'text-amber-100/85 hover:text-amber-50 hover:bg-white/10'
              }`}
            >
              <ScrollText className="w-4 h-4 shrink-0" />
              <span>时序卷轴</span>
            </button>

            <button
              type="button"
              onClick={() => onSwitchSection(activeOverlay === 'stats' ? 'none' : 'stats')}
              className={`flex items-center gap-1.5 px-2.5 xl:px-3.5 py-1.5 min-h-[36px] rounded-lg text-xs xl:text-sm font-extrabold whitespace-nowrap transition-all cursor-pointer ${
                activeOverlay === 'stats'
                  ? 'bg-amber-500 text-amber-950 shadow-sm'
                  : 'text-amber-100/85 hover:text-amber-50 hover:bg-white/10'
              }`}
            >
              <BarChart3 className="w-4 h-4 shrink-0" />
              <span>战绩圣殿</span>
            </button>
          </nav>

          {/* Right: Global Actions, Undo/Redo, Sync & NPC Settings */}
          <div className="flex items-center flex-nowrap sm:flex-wrap justify-end xl:justify-start gap-1 sm:gap-1.5 xl:grow shrink-0">
            {restTargetEndMs !== null &&
              (dialogueMode !== 'rest_countdown' || activeOverlay !== 'none') && (
                <RestHudPill targetEndMs={restTargetEndMs} onClick={onOpenRestCountdown} />
              )}

            <PomodoroHudPill
              todayStr={todayStr}
              isPomodoroViewActive={activeOverlay === 'none' && dialogueMode === 'pomodoro'}
              onOpenPomodoro={onOpenPomodoro}
            />

            <button
              type="button"
              onClick={() => setShowFilterBar((prev) => !prev)}
              className={`flex items-center gap-1.5 px-2 sm:px-2.5 xl:px-3 py-1.5 min-h-[36px] rounded-xl border text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                showFilterBar || hasActiveFilters
                  ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                  : 'bg-black/40 border-amber-600/30 text-amber-100/85 hover:bg-white/10'
              }`}
              title="展开/收起搜索与标签筛选"
            >
              <SlidersHorizontal className="w-4 h-4 shrink-0" />
              <span className="hidden xl:inline">筛选</span>
              {hasActiveFilters && <span className="w-2 h-2 rounded-full bg-amber-400" />}
            </button>

            {/* Undo / Redo (Desktop xl+) */}
            <div className="hidden xl:flex items-center gap-1 pl-1.5 border-l border-amber-600/25">
              <button
                type="button"
                onClick={undo}
                disabled={!canUndo}
                title={canUndo ? `撤销：${lastUndoDescription} (Ctrl+Z)` : '暂无可撤销操作'}
                className={`p-2 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border text-xs sm:text-sm transition-colors ${
                  canUndo
                    ? 'bg-black/40 border-amber-600/30 text-amber-100 hover:bg-white/10 cursor-pointer'
                    : 'bg-black/20 border-white/5 text-stone-600 cursor-not-allowed'
                }`}
              >
                <Undo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={redo}
                disabled={!canRedo}
                title={canRedo ? `重做：${lastRedoDescription} (Ctrl+Y)` : '暂无可重做操作'}
                className={`p-2 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border text-xs sm:text-sm transition-colors ${
                  canRedo
                    ? 'bg-black/40 border-amber-600/30 text-amber-100 hover:bg-white/10 cursor-pointer'
                    : 'bg-black/20 border-white/5 text-stone-600 cursor-not-allowed'
                }`}
              >
                <Redo2 className="w-4 h-4" />
              </button>
            </div>

            {/* Cloud & Local Sync + JSON Backup */}
            <div className="flex items-center gap-1 sm:gap-1.5 sm:pl-1.5 sm:border-l sm:border-amber-600/25">
              <button
                type="button"
                onClick={() => setDriveSyncModalOpen(true)}
                title={
                  syncStatus === 'conflict'
                    ? 'GitHub Gist 同步存在冲突 - 点击处理'
                    : user
                      ? 'GitHub Gist 云端同步管理'
                      : '连接 GitHub Gist 云端同步'
                }
                className="relative flex items-center gap-1.5 px-2 sm:px-2.5 xl:px-3 py-1.5 min-h-[36px] rounded-lg bg-black/40 hover:bg-white/10 border border-amber-600/30 text-amber-100 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <Cloud className="w-4 h-4 text-sky-400 shrink-0" />
                <span className="hidden min-[1140px]:inline">云同步</span>
                <span className={`w-2 h-2 rounded-full shrink-0 ${driveDotClass}`} />
              </button>

              {localSync.supported && (
                <button
                  type="button"
                  onClick={() => setLocalSyncModalOpen(true)}
                  title="本地目录实时同步管理"
                  className="hidden xl:flex relative items-center gap-1.5 px-2.5 xl:px-3 py-1.5 min-h-[36px] rounded-lg bg-black/40 hover:bg-white/10 border border-amber-600/30 text-amber-100 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <FolderSync className="w-4 h-4 text-amber-300" />
                  <span>本地</span>
                  <span className={`w-2 h-2 rounded-full ${localDotClass}`} />
                </button>
              )}

              <button
                type="button"
                onClick={exportData}
                title="导出 JSON 备份"
                className="hidden xl:inline-flex items-center justify-center p-2 min-h-[36px] min-w-[36px] rounded-lg bg-black/40 hover:bg-white/10 border border-amber-600/30 text-amber-100/85 hover:text-amber-50 transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onTriggerImportFile}
                title="导入 JSON 备份"
                className="hidden xl:inline-flex items-center justify-center p-2 min-h-[36px] min-w-[36px] rounded-lg bg-black/40 hover:bg-white/10 border border-amber-600/30 text-amber-100/85 hover:text-amber-50 transition-colors cursor-pointer"
              >
                <Upload className="w-4 h-4" />
              </button>
            </div>

            {/* NPC Settings (sm+; on <640px moved into More menu to keep header single-row) */}
            <button
              type="button"
              onClick={onOpenNpcModal}
              className="hidden sm:flex items-center gap-1.5 p-2 xl:px-3 xl:py-1.5 min-h-[36px] min-w-[36px] justify-center rounded-lg bg-black/40 hover:bg-white/10 border border-amber-600/30 text-amber-100 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              title="自定义看板娘名字、预设与立绘"
            >
              <Settings className="w-4 h-4 text-amber-300 shrink-0" />
              <span className="hidden xl:inline">看板娘</span>
            </button>

            {/* Compact / Tablet "More" Menu */}
            <div ref={moreMenuRef} className="relative xl:hidden">
              <button
                type="button"
                onClick={() => setShowMoreMenu((prev) => !prev)}
                aria-label="更多操作"
                aria-expanded={showMoreMenu}
                title="更多操作（撤销、备份、旧版等）"
                className={`flex items-center justify-center p-2 min-h-[36px] min-w-[36px] rounded-lg border transition-colors cursor-pointer ${
                  showMoreMenu
                    ? 'bg-amber-500/25 border-amber-400/70 text-amber-200'
                    : 'bg-black/40 hover:bg-white/10 border-amber-600/30 text-amber-100'
                }`}
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>

              {showMoreMenu && (
                <div className="absolute right-0 top-full mt-1.5 w-56 rounded-xl bg-[#231811] border border-amber-500/45 shadow-2xl p-1.5 z-50 flex flex-col gap-0.5 text-xs sm:text-sm text-amber-100">
                  <button
                    type="button"
                    onClick={() => {
                      onOpenNpcModal();
                      setShowMoreMenu(false);
                    }}
                    className="sm:hidden w-full flex items-center gap-2 px-3 py-2 min-h-[36px] rounded-lg hover:bg-white/10 text-left cursor-pointer transition-colors"
                  >
                    <Settings className="w-4 h-4 text-amber-300 shrink-0" />
                    <span>看板娘设置</span>
                  </button>

                  <div className="sm:hidden border-t border-amber-600/25 my-1" />
                  <button
                    type="button"
                    disabled={!canUndo}
                    onClick={() => {
                      undo();
                      setShowMoreMenu(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 min-h-[36px] rounded-lg text-left transition-colors ${
                      canUndo
                        ? 'hover:bg-white/10 text-amber-100 cursor-pointer'
                        : 'text-stone-500 cursor-not-allowed'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Undo2 className="w-4 h-4 shrink-0" />
                      <span className="truncate">
                        {canUndo && lastUndoDescription ? `撤销：${lastUndoDescription}` : '撤销'}
                      </span>
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={!canRedo}
                    onClick={() => {
                      redo();
                      setShowMoreMenu(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 min-h-[36px] rounded-lg text-left transition-colors ${
                      canRedo
                        ? 'hover:bg-white/10 text-amber-100 cursor-pointer'
                        : 'text-stone-500 cursor-not-allowed'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Redo2 className="w-4 h-4 shrink-0" />
                      <span className="truncate">
                        {canRedo && lastRedoDescription ? `重做：${lastRedoDescription}` : '重做'}
                      </span>
                    </span>
                  </button>

                  <div className="border-t border-amber-600/25 my-1" />

                  {localSync.supported && (
                    <button
                      type="button"
                      onClick={() => {
                        setLocalSyncModalOpen(true);
                        setShowMoreMenu(false);
                      }}
                      className="w-full flex items-center justify-between gap-2 px-3 py-2 min-h-[36px] rounded-lg hover:bg-white/10 text-left cursor-pointer transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <FolderSync className="w-4 h-4 text-amber-300 shrink-0" />
                        <span>本地目录同步</span>
                      </span>
                      <span className={`w-2 h-2 rounded-full shrink-0 ${localDotClass}`} />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      exportData();
                      setShowMoreMenu(false);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 min-h-[36px] rounded-lg hover:bg-white/10 text-left cursor-pointer transition-colors"
                  >
                    <Download className="w-4 h-4 text-emerald-300 shrink-0" />
                    <span>导出 JSON 备份</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      onTriggerImportFile();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 min-h-[36px] rounded-lg hover:bg-white/10 text-left cursor-pointer transition-colors"
                  >
                    <Upload className="w-4 h-4 text-purple-300 shrink-0" />
                    <span>导入 JSON 备份</span>
                  </button>

                  <div className="border-t border-amber-600/25 my-1" />

                  <button
                    type="button"
                    disabled={isCheckingPwaUpdate}
                    onClick={async () => {
                      setShowMoreMenu(false);
                      if (hasPwaUpdate && onApplyPwaUpdate) {
                        onApplyPwaUpdate();
                        return;
                      }
                      if (onCheckPwaUpdate) {
                        const found = await onCheckPwaUpdate();
                        if (found && onApplyPwaUpdate) {
                          onApplyPwaUpdate();
                          return;
                        }
                      }
                      window.location.reload();
                    }}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 min-h-[36px] rounded-lg hover:bg-white/10 text-left cursor-pointer transition-colors disabled:opacity-60"
                  >
                    <span className="flex items-center gap-2">
                      <RefreshCw
                        className={`w-4 h-4 text-sky-300 shrink-0 ${
                          isCheckingPwaUpdate ? 'animate-spin' : ''
                        }`}
                      />
                      <span>{hasPwaUpdate ? '更新到最新版本' : '刷新 / 检查更新'}</span>
                    </span>
                    {hasPwaUpdate && (
                      <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0" />
                    )}
                  </button>

                  <a
                    href="./v1/"
                    onClick={() => setShowMoreMenu(false)}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 min-h-[36px] rounded-lg hover:bg-white/10 text-amber-200/80 hover:text-amber-100 transition-colors"
                  >
                    <span>切换旧版界面</span>
                    <span className="text-xs font-mono text-amber-300/70">v1 →</span>
                  </a>
                </div>
              )}
            </div>

            <a
              href="./v1/"
              title="切换访问旧版界面 (/v1/)"
              className="hidden xl:inline-flex xl:ml-auto items-center justify-center px-2 py-1.5 min-h-[36px] rounded-lg text-[11px] sm:text-xs font-mono text-amber-200/50 hover:text-amber-100 hover:bg-white/5 border border-transparent hover:border-amber-600/25 transition-colors"
            >
              v1
            </a>
          </div>
        </div>

        {/* Collapsible Search & Tag Filter Bar */}
        {(showFilterBar || hasActiveFilters) && (
          <div className="pt-2 border-t border-amber-600/20 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5">
            <div className="flex items-center gap-1.5 flex-wrap text-xs sm:text-sm">
              <span className="flex items-center gap-1 text-amber-300/85 text-xs sm:text-sm font-semibold mr-1">
                <Tag className="w-3.5 h-3.5" />
                <span>标签:</span>
              </span>

              <button
                type="button"
                onClick={() => setSelectedTag(null)}
                className={`px-3 py-1 rounded-lg text-xs sm:text-sm font-bold border transition-colors cursor-pointer ${
                  selectedTag === null
                    ? 'bg-amber-500 text-amber-950 border-amber-300'
                    : 'bg-black/35 text-amber-100/85 border-amber-600/30 hover:bg-white/10'
                }`}
              >
                全部 ({tasks.length})
              </button>

              {(showAllTagChips ? sortedAllTags : sortedAllTags.slice(0, 8)).map((tag) => {
                const count = tagCountMap.get(tag) ?? 0;
                const isSelected = selectedTag === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setSelectedTag(isSelected ? null : tag)}
                    className={`px-3 py-1 rounded-lg text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-amber-400 text-amber-950 border-amber-200'
                        : 'bg-black/35 text-amber-100/85 border-amber-600/25 hover:bg-white/10'
                    }`}
                  >
                    {tag} <span className="opacity-75">({count})</span>
                  </button>
                );
              })}

              {sortedAllTags.length > 8 && (
                <button
                  type="button"
                  onClick={() => setShowAllTagChips((p) => !p)}
                  className="text-xs sm:text-sm text-amber-300 hover:underline px-1.5 cursor-pointer"
                >
                  {showAllTagChips ? '收起' : `+${sortedAllTags.length - 8} 更多`}
                </button>
              )}
            </div>

            <div className="relative w-full md:w-72 shrink-0">
              <Search className="w-4 h-4 text-amber-300/60 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="搜索委托标题或标签..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-8 py-1.5 text-xs sm:text-sm bg-black/45 border border-amber-600/35 rounded-lg text-amber-50 placeholder-amber-200/40 focus:outline-none focus:border-amber-400"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-amber-300/70 hover:text-amber-100 text-xs cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
};
