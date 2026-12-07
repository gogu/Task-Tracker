# AGENTS.md — AI Coding Agent Guide

> Repository context, engineering invariants, routing table, and gotchas for **Task-Tracker (时序追踪 · 公会委托账本)**.

## 1. Architecture Snapshot

- **Runtime**: 100% client-side React 19 + TypeScript + Vite 8 + Tailwind CSS v4 (zero backend; zero `motion` dependency — uses GPU-composited CSS animations in `src/index.css`).
- **State & Contexts**: Split domain contexts in `src/context/`: `ViewportContext` + `FeedbackContext` + `TaskDataContext` (backed by pure mutations/O(1) indexes in `src/domain/taskMutations.ts` and idle/pagehide `sessionStorage` undo stack in `src/hooks/useTaskHistory.ts`) + `TaskUiContext` + `SyncContext` (with `src/context/TaskContext.tsx` preserved as nested provider & backward-compatible facade).
- **Domain Core**: Shared `WorkSession`/`DailyLog` normalization & aggregation (`src/domain/sessionModel.ts`), task/log mutations (`src/domain/taskMutations.ts`), and centralized storage keys (`src/constants/storageKeys.ts`).
- **Sync**: Modularized GitHub Gist monthly sharded 3-way merge (`src/services/sync/{types.ts,payload.ts,crypto.ts,merge.ts,gistApi.ts,engine.ts,adapter.ts}` with re-export barrel `src/services/githubGist.ts`), lazy-loading `engine.ts` via `useGistSync.ts`, optional client-side PBKDF2/AES-256-GCM E2EE | Chromium File System Access local folder real-time mirror (`src/services/localFolder.ts`, `src/hooks/useLocalSync.ts`).
- **PWA & Viewport**: `public/manifest.webmanifest` (with 192/512 PNG & SVG icons) + `vite.config.ts` (`base: './'`, `pwaServiceWorkerPlugin` generating `dist/sw.js`, `rolldownOptions.output.codeSplitting` separating `react-vendor` & `lucide-icons`) + `src/hooks/usePwaUpdate.ts` + unified `visualViewport` height/offsetTop tracking in `src/context/ViewportContext.tsx` (`src/App.tsx`, `src/index.css`) for iOS/iPadOS virtual keyboard & orientation adaptation.

---

## 2. Read Strategy & Verification

1. **Read `src/types.ts` first** for core domain types and status/progress constants, and `src/constants/storageKeys.ts` for persistence keys.
2. **Slice-read larger files — avoid reading whole files blindly**:
   - Largest files: `src/components/KanbanView.tsx` (~1,672 lines), `src/hooks/useGistSync.ts` (~911 lines), `src/features/reception/NpcStageBackdrop.tsx` (~843 lines), `src/features/pomodoro/PomodoroContext.tsx` (~700 lines), `src/services/sync/gistApi.ts` (~640 lines), `src/components/DriveSyncModal.tsx` (~629 lines), `src/features/reception/GuildHudBar.tsx` (~606 lines), `src/components/GanttView.tsx` (~597 lines).
   - Search with `rg`/`Select-String` using the grep anchors below, then read only the relevant line range.
3. **Verification gate**:
   - Vitest unit test suite (`vitest.config.ts`, `environment: 'node'`) tests pure domain logic, session model, Gist merge/E2EE, time distribution, date helpers, NPC utilities, and stats selectors (`npm test`).
   - After any code change, always run `npm test && npm run lint && npm run build` (`vitest run`, `tsc --noEmit`, `vite build`) and confirm exit code `0`.
4. **Documentation sync**:
   - When adding/renaming modules, modifying data models, changing storage keys, or altering user-facing features, update `AGENTS.md` (agent index) and `README.md` (human-facing docs) to stay in sync.

---

## 3. Core Data Model & Business Invariants

- **`TaskItem` (`src/types.ts`, `src/domain/taskMutations.ts`)**:
  - `status`: `'backlog' | 'in_progress' | 'done' | 'paused'`.
  - `tags[0]` is the **Primary Tag**: determines Gantt grouping, Stats tag ring chart dimension, and quest category badge icon (`getQuestCategoryBadge`).
  - `order`: lane/global sort weight (re-indexed as `(idx + 1) * 1000` on reorder).
  - `startDate`: set on first valid check-in or move to `in_progress`; `completedDate`: set when entering `done`, cleared to `null` when leaving `done`.
- **`DailyLog` & Session Model (`src/types.ts`, `src/domain/sessionModel.ts`, `src/utils/timeDistribution.ts`)**:
  - Exactly **one** `DailyLog` per `(taskId, date)`.
  - Multiple check-ins on the same day live in `DailyLog.workSessions` (`WorkSession[]`). `aggregateLogFromSessions` derives day-level `hours` (1 decimal place), `note` (joined by `' ｜ '`), `progressType` (priority: `completed > progress > rest`), `isBackfill` (`true` only if all sessions are backfill), and `restSessions` / `totalRestMinutes`.
  - Legacy logs without `workSessions` are normalized via `normalizeWorkSessions` / `normalizeExistingWorkSessions` (`src/domain/sessionModel.ts`) and `extractLogWorkIntervals` (`src/utils/timeDistribution.ts`).
- **Key Business Thresholds**:
  - **Backfill (`isBackfill`)**: included in `DailyLog.hours` and `TaskItem.totalHours`, but **excluded** from `computeHourlyDistribution` and `computeTaskTimeSlotAffinity`.
  - **Auto Post-Work Rest Prompt**: triggered when `date === todayStr && !isBackfill && progressType !== 'rest' && hours > 0.3 && !restMinutes`.
  - **Stale Task Check (`getStaleInProgressTasks`)**: `status === 'in_progress'`, last active date `>= 3` days ago, and not logged today.
  - **Guild Exp Formula (`calculateGuildRank`)**: `exp = Math.round(totalProgressDays * 15 + totalHours * 10 + completedCount * 100)`, 200 exp per level.

---

## 4. `KanbanView.tsx` & Stage Architecture Anchors

`KanbanView.tsx` is a slim stage shell wrapping `PomodoroProvider` around `KanbanStageContent`. Search these modules/anchors to jump directly:

- **State machine types (`src/features/reception/types.ts`)**:
  - `OverlayMode`: `'none' | 'ledger' | 'gantt' | 'stats'`
  - `DialogueMode` (14 states): `'hub' | 'select_checkin_task' | 'inspect_task' | 'checkin_form' | 'pomodoro' | 'rest_prompt' | 'rest_dial' | 'rest_countdown' | 'checkin_done' | 'create_task' | 'edit_task' | 'random_pick' | 'stale_review' | 'sync_menu'`
- **Comment anchors in `src/components/KanbanView.tsx`**:
  - `// ── NPC Appearance & Cache State`
  - `// ── Overlay & Companion Layout State`
  - `// ── Derived Guild Stats & Alerts`
  - `// ── Selected Task & Sub-flow State`
  - `// ── Post-Work Rest State`
  - `// ── NPC Sprite/CG Preloading & Fallback`
  - `// ── Task Lists, Time-Slot Affinity & Prioritization`
  - `// ── Navigation & Dialogue Flow Actions`
  - `{/* ── Layer 0: Unified Guild Primary Navigation & Top HUD ── */}` (`GuildHudBar`)
  - `{/* ── Layer 1: Dynamic Center Reception / Left-Right Split Interactive Stage ── */}` (`NpcStageBackdrop` + dialogue workspace panels + `MobileTabBar` + lazy `QuestLedgerOverlay` / `GanttView` / `StatsView`)
- **Isolated timer & animation leaves**:
  - `src/features/pomodoro/`: `PomodoroContext.tsx` (split `PomodoroControlContext` + `PomodoroTickContext`, Document PiP portal), `PocketWatchDialSvg.tsx`, `PomodoroPanel.tsx`, `PomodoroHudPill.tsx`, `RestFlowPanel.tsx`, `pomodoroAudio.ts`
  - `src/features/reception/`: `TypewriterText.tsx` (local 18ms timer), `LiveClockBadge.tsx` (local 15s clock), `useDayPeriod.ts`, `GuildHudBar.tsx`, `NpcStageBackdrop.tsx`, `NpcSpriteStage.tsx` (memoized sprite renderer + local differential blink/micro-expression overlays), `MobileTabBar.tsx`, `panels/*.tsx`

---

## 5. Task -> Files Routing Table

| Task | Files to Check / Edit | Notes |
| :--- | :--- | :--- |
| Task or log schema & domain mutations | `src/types.ts`, `src/domain/sessionModel.ts`, `src/domain/taskMutations.ts`, `src/services/sync/payload.ts`, `src/services/sync/merge.ts` | Update `computeContentHash`, `mergeSyncPayloads`, and `useTaskHistory` snapshots for any new fields |
| Check-in form fields / validation / submit | `src/features/forms/useCheckInForm.ts`, `src/features/forms/CheckInFormFields.tsx`, `src/features/reception/panels/CheckInFormPanel.tsx`, `src/components/QuickCheckInModal.tsx`, `src/components/DurationStepperInput.tsx` | **Dual entry points** share one headless hook & field UI |
| Task create/edit form | `src/features/forms/useTaskForm.ts`, `src/features/forms/TaskFormFields.tsx`, `src/features/reception/panels/TaskFormPanel.tsx`, `src/components/TaskModal.tsx` | **Dual entry points** share one headless hook & field UI |
| Mobile / iOS / iPadOS virtual keyboard & modal layout | `src/context/ViewportContext.tsx`, `src/App.tsx`, `src/index.css`, `src/components/KanbanView.tsx`, `index.html`, modal components | Single `visualViewport` listener sets `--app-height` & `--app-offset-top`; modals use `.guild-modal-overlay` + `.guild-anim-modal` |
| Quest Ledger (4-tab board & drag-drop) | `src/features/ledger/QuestLedgerOverlay.tsx`, `src/features/ledger/QuestCard.tsx`, `src/features/ledger/useLedgerDragDrop.ts` | Lazy-loaded; precomputes `progressDaysMap` once |
| Gantt rendering, date window, or sorting | `src/components/GanttView.tsx`, `src/features/gantt/ganttSegments.ts`, `src/features/gantt/GanttTaskRow.tsx`, `src/features/gantt/GanttTooltipPortal.tsx`, `src/utils/date.ts` | Reuses `TaskDataContext` `indexes.logsByTaskId`; `React.memo` rows + Ref callbacks |
| Stats metrics, donut/bar charts, or 24h distribution | `src/components/StatsView.tsx`, `src/features/stats/statsSelectors.ts`, `src/features/stats/*.tsx`, `src/utils/timeDistribution.ts` | Pure selectors unit-tested in `statsSelectors.test.ts`; hover states localized inside chart cards |
| Pomodoro timer, rest flow, or Document PiP | `src/features/pomodoro/PomodoroContext.tsx`, `src/features/pomodoro/PomodoroPanel.tsx`, `src/features/pomodoro/RestFlowPanel.tsx`, `src/hooks/usePomodoroPip.ts`, `src/components/PomodoroPipClock.tsx` | `openPip` must run synchronously inside user-gesture stack (no preceding `await`) |
| NPC presets, motion patches, rank, stale review & image cache | `src/features/npc/{presets.ts,motionTimeline.ts,motionRegistry.ts,useNpcMotion.ts,rankAndStale.ts,dialogues.ts,imageCache.ts,promptTemplates.ts,NpcPromptGuideSection.tsx}`, `src/features/reception/NpcSpriteStage.tsx`, `src/utils/guildNpc.ts`, `src/utils/chromaKey.ts`, `src/components/NpcConfigModal.tsx`, `scripts/extract-npc-patches.py` | `decodedImagePool` & `blobUrlCache` only retain active `NpcConfig` assets + motion patches; presets live in `public/npc/` & differential patches in `public/npc/patches/` |
| GitHub Gist cloud sync / E2EE | `src/services/sync/{types.ts,payload.ts,crypto.ts,merge.ts,gistApi.ts,engine.ts,adapter.ts}`, `src/hooks/useGistSync.ts`, `src/context/SyncContext.tsx`, `src/components/DriveSyncModal.tsx` | `useGistSync` dynamically imports `engine.ts` only when syncing/verifying |
| Local folder sync | `src/services/localFolder.ts`, `src/hooks/useLocalSync.ts`, `src/components/LocalSyncModal.tsx` | `showDirectoryPicker` / `requestPermission` require user gesture |

---

## 6. Client Storage Registry

All keys and cache/DB identifiers are centralized in `src/constants/storageKeys.ts`:

| Storage | Key / Name | Owner File | Purpose |
| :--- | :--- | :--- | :--- |
| `localStorage` | `media_task_tracker_data_v1` | `TaskDataContext.tsx` | Core `{ tasks, logs }` payload |
| `localStorage` | `gantt_group_order_v1` | `TaskDataContext.tsx` | Gantt primary-tag group order (synced to Gist `meta.json`) |
| `localStorage` | `media_task_tracker_view_mode` | `TaskUiContext.tsx` | Active main view (`kanban` / `gantt` / `stats`) |
| `localStorage` | `media_tracker_gist_token_v1` | `useGistSync.ts` | GitHub Personal Access Token |
| `localStorage` | `media_tracker_gist_passphrase_v1` | `useGistSync.ts` | E2EE sync passphrase (never uploaded) |
| `localStorage` | `media_tracker_gist_id_v1` | `useGistSync.ts` | Bound Gist ID |
| `localStorage` | `media_tracker_gist_html_url_v1` | `useGistSync.ts` | Gist web URL |
| `localStorage` | `media_tracker_gist_user_v1` | `useGistSync.ts` | Cached GitHub user info |
| `localStorage` | `media_tracker_gist_last_sync_v1` | `useGistSync.ts` | Last successful sync timestamp |
| `localStorage` | `media_tracker_gist_last_sync_hash_v1` | `useGistSync.ts` | Content hash at last sync (dirty check) |
| `localStorage` | `media_tracker_gist_base_snapshot_v1` | `useGistSync.ts` | 3-way merge base snapshot `DriveSyncPayload` |
| `localStorage` | `media_tracker_gist_auto_sync_v1` | `useGistSync.ts` | Auto-sync toggle (`'0'` = off, default on) |
| `localStorage` | `media_tracker_local_sync_enabled` | `useLocalSync.ts` | Local folder sync enabled flag (`'1'`) |
| `localStorage` | `media_tracker_local_sync_last_write` | `useLocalSync.ts` | Last local folder write timestamp |
| `localStorage` | `guild_npc_custom_config_v2` | `src/features/npc/presets.ts` | Active NPC config `NpcConfig` |
| `localStorage` | `guild_npc_custom_slot_v1` | `src/features/npc/presets.ts` | Saved user custom NPC slot `NpcConfig` |
| `localStorage` | `guild_npc_affection_v1` | `src/features/npc/presets.ts` | NPC affection points |
| `localStorage` | `questkeeper_pomodoro_daily_v1` | `PomodoroContext.tsx` | Daily Pomodoro completions & focus minutes |
| `localStorage` | `questkeeper_pomodoro_auto_pip_v1` | `PomodoroContext.tsx` | Desktop Pomodoro auto-open PiP toggle (`'0'` = off, default on) |
| `sessionStorage` | `media_task_tracker_history_session_v1` | `useTaskHistory.ts` | 30-step undo/redo stack `{ undoStack, redoStack }` |
| `IndexedDB` | DB `task-tracker-local-sync` / Store `handles` / Key `dir` | `localFolder.ts` | Persisted directory handle `DirHandle` |
| `Cache Storage` | `guild_npc_image_cache_v1` | `src/features/npc/imageCache.ts` | Offline cache for NPC sprites & backgrounds |
| `Cache Storage` | `task-tracker-shell-<hash>` | `vite.config.ts` (`dist/sw.js`) | Precached PWA App Shell & assets (never deletes `guild_npc_image_cache_v1`) |

---

## 7. Critical Gotchas & Legacy Naming

1. **Legacy Naming**:
   - `KanbanView.tsx` is the **AVG Guild Reception + Main Stage container**, not a simple column board; the 4-tab board inside it is `src/features/ledger/QuestLedgerOverlay.tsx`.
   - `DriveSyncModal.tsx` and `DriveSyncPayload` / `hasUnsyncedDriveChanges` / `pushToDrive` / `pullFromDrive` in `SyncContext.tsx`, `useGistSync.ts`, & `src/services/sync/` come from an early Google Drive design — **sync is now 100% GitHub Gist** (Google Drive was removed).
2. **Legacy Unused Config Files**:
   - All unused template npm packages (`@google/genai`, `firebase`, `express`, `dotenv`) and `motion` have been removed from `package.json`. `.env.example` / `metadata.json` remain unused legacy files; **do not build backend services**.
3. **Unified Dual Entry Points**:
   - Check-in (`QuickCheckInModal.tsx` and `CheckInFormPanel.tsx`) shares `useCheckInForm` + `CheckInCoreFields`.
   - Task create/edit (`TaskModal.tsx` and `TaskFormPanel.tsx`) shares `useTaskForm` + `TaskFormFields`.
4. **Dark Mode & Animations**:
   - `src/index.css` uses `@media (prefers-color-scheme: dark)` directly for custom classes (`.guild-parchment`, `.guild-card`, `.guild-modal-shell`, etc.). **There is no `.dark` class toggle.**
   - Modals, drawers, and toasts use pure GPU CSS animations (`.guild-anim-backdrop`, `.guild-anim-modal`, `.guild-anim-toast`, `.guild-anim-drawer-in`, `.guild-anim-drawer-out`); `motion` is not installed.
5. **iOS / iPadOS Keyboard & Modal Rules**:
   - `ViewportContext.tsx` + `src/App.tsx` track both `visualViewport.height` (`--app-height`) and `visualViewport.offsetTop` (`--app-offset-top`) to prevent iPadOS/iOS first-focus upward layout shift and bottom black gap.
   - All modal backdrops must use `.guild-modal-overlay` (not `fixed inset-0`) so they stay aligned with the visual viewport when the soft keyboard opens.
   - `src/index.css` enforces `font-size: max(16px, 1rem)` on touch/small screens to prevent Safari focus zoom; `ViewportContext.tsx` computes `isPortraitMode` from `layoutHeight` (not `vvH`) so a shrinking keyboard viewport does not flip portrait mode to landscape.
   - Small-phone (`< 640px`, iPhone SE) layout optimizations (single-row HUD hiding duplicate clock pill, bottom Tab Bar in `MobileTabBar.tsx`, 2-col hub cards, 7-day Gantt / horizontal scroll in `GanttView.tsx`, 2-col KPI & scrollable charts in `StatsView.tsx`, mobile card reorder buttons) are strictly gated below `sm:` / `640px` so iPad (`>= 744px`) and PC layouts remain unaffected.
   - In `DurationStepperInput.tsx`, never call `e.preventDefault()` inside `onPointerDown` on step buttons (iOS Safari suppresses the subsequent `click`).
6. **Frozen Archive & HMR Flag**:
   - Never modify `public/v1/` (frozen v1 build archive).
   - Preserve `DISABLE_HMR === 'true'` handling in `vite.config.ts`.
