/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { TaskProvider } from './context/TaskContext';
import { useTaskUi } from './context/TaskUiContext';
import { ViewportProvider, useViewport } from './context/ViewportContext';
import { KanbanView } from './components/KanbanView';
import { ConfirmModal } from './components/ConfirmModal';
import { Toast } from './components/Toast';
import { usePwaUpdate } from './hooks/usePwaUpdate';

const QuickCheckInModal = lazy(() =>
  import('./components/QuickCheckInModal').then((m) => ({ default: m.QuickCheckInModal }))
);
const TaskModal = lazy(() =>
  import('./components/TaskModal').then((m) => ({ default: m.TaskModal }))
);
const DriveSyncModal = lazy(() =>
  import('./components/DriveSyncModal').then((m) => ({ default: m.DriveSyncModal }))
);
const LocalSyncModal = lazy(() =>
  import('./components/LocalSyncModal').then((m) => ({ default: m.LocalSyncModal }))
);

const AppContent: React.FC = () => {
  const {
    checkInModalTask,
    taskModalData,
    driveSyncModalOpen,
    localSyncModalOpen,
  } = useTaskUi();
  const { isStandalonePwa, isSoftKeyboardOpen } = useViewport();
  const [dismissedUpdateBanner, setDismissedUpdateBanner] = useState<boolean>(false);
  const {
    hasUpdate,
    isChecking: isCheckingPwaUpdate,
    checkForUpdate,
    applyUpdate,
  } = usePwaUpdate();

  return (
    <div
      className="fixed inset-x-0 w-full max-w-[100vw] overflow-hidden bg-[#120c08] text-amber-50 flex flex-col antialiased"
      style={
        isSoftKeyboardOpen
          ? {
              top: 'var(--app-offset-top, 0px)',
              height: 'var(--app-height, 100dvh)',
              maxHeight: 'var(--app-height, 100dvh)',
            }
          : { top: 0, bottom: 0 }
      }
    >
      <main
        className={
          isStandalonePwa
            ? 'w-full h-full flex flex-col min-w-0 min-h-0 overflow-hidden'
            : 'w-full h-full mx-auto flex flex-col min-w-0 min-h-0 overflow-hidden xl:max-w-[1440px] xl:p-3'
        }
      >
        <KanbanView
          isStandalonePwa={isStandalonePwa}
          hasPwaUpdate={hasUpdate}
          isCheckingPwaUpdate={isCheckingPwaUpdate}
          onCheckPwaUpdate={checkForUpdate}
          onApplyPwaUpdate={applyUpdate}
        />
      </main>

      {/* PWA Update Available Banner */}
      {hasUpdate && !dismissedUpdateBanner && (
        <div
          className="fixed left-1/2 -translate-x-1/2 z-50 px-3 pointer-events-none w-full max-w-md"
          style={{
            top: 'calc(var(--app-offset-top, 0px) + env(safe-area-inset-top, 0px) + 0.75rem)',
          }}
        >
          <div className="pointer-events-auto flex items-center justify-between gap-2.5 px-3.5 py-2 rounded-xl bg-[#231811]/95 border border-amber-400/60 shadow-2xl backdrop-blur-md text-xs sm:text-sm text-amber-50">
            <div className="flex items-center gap-2 min-w-0">
              <RefreshCw className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="truncate font-semibold">发现新版本，刷新即可启用</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={applyUpdate}
                className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-amber-950 font-extrabold text-xs cursor-pointer transition-colors"
              >
                立即更新
              </button>
              <button
                type="button"
                onClick={() => setDismissedUpdateBanner(true)}
                aria-label="忽略更新提示"
                className="p-1 rounded-lg text-amber-200/70 hover:text-amber-50 hover:bg-white/10 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Global Modals & Notifications */}
      <Suspense fallback={null}>
        {checkInModalTask && <QuickCheckInModal />}
        {taskModalData.isOpen && <TaskModal />}
        {driveSyncModalOpen && <DriveSyncModal />}
        {localSyncModalOpen && <LocalSyncModal />}
      </Suspense>
      <ConfirmModal />
      <Toast />
    </div>
  );
};

export default function App() {
  return (
    <ViewportProvider>
      <TaskProvider>
        <AppContent />
      </TaskProvider>
    </ViewportProvider>
  );
}
