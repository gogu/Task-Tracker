import React from 'react';
import { BarChart3, BookOpen, Home, ScrollText } from 'lucide-react';
import { useTaskUi } from '../../context/TaskUiContext';
import { useViewport } from '../../context/ViewportContext';
import { OverlayMode } from './types';

interface MobileTabBarProps {
  activeOverlay: OverlayMode;
  onSwitchSection: (next: OverlayMode) => void;
}

export const MobileTabBar: React.FC<MobileTabBarProps> = ({
  activeOverlay,
  onSwitchSection,
}) => {
  const { filteredTasks } = useTaskUi();
  const { isSoftKeyboardOpen } = useViewport();

  if (isSoftKeyboardOpen) return null;

  return (
    <nav
      aria-label="主导航栏"
      className="sm:hidden shrink-0 z-40 bg-[#231811]/95 backdrop-blur-md border-t border-amber-600/40 grid grid-cols-4 gap-1 px-1.5 pt-1"
      style={{ paddingBottom: 'max(0.25rem, env(safe-area-inset-bottom, 0px))' }}
    >
      <button
        type="button"
        onClick={() => onSwitchSection('none')}
        className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
          activeOverlay === 'none'
            ? 'bg-amber-500 text-amber-950 shadow-sm'
            : 'text-amber-100/80 hover:bg-white/10'
        }`}
      >
        <Home className="w-4 h-4 shrink-0" />
        <span>大厅</span>
      </button>

      <button
        type="button"
        onClick={() => onSwitchSection(activeOverlay === 'ledger' ? 'none' : 'ledger')}
        className={`relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
          activeOverlay === 'ledger'
            ? 'bg-amber-500 text-amber-950 shadow-sm'
            : 'text-amber-100/80 hover:bg-white/10'
        }`}
      >
        <BookOpen className="w-4 h-4 shrink-0" />
        <span>账本</span>
        <span
          className={`absolute top-1 right-2.5 text-[9px] font-mono px-1 rounded-full leading-tight ${
            activeOverlay === 'ledger'
              ? 'bg-black/20 text-amber-950'
              : 'bg-amber-500/25 text-amber-200'
          }`}
        >
          {filteredTasks.length}
        </span>
      </button>

      <button
        type="button"
        onClick={() => onSwitchSection(activeOverlay === 'gantt' ? 'none' : 'gantt')}
        className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
          activeOverlay === 'gantt'
            ? 'bg-amber-500 text-amber-950 shadow-sm'
            : 'text-amber-100/80 hover:bg-white/10'
        }`}
      >
        <ScrollText className="w-4 h-4 shrink-0" />
        <span>卷轴</span>
      </button>

      <button
        type="button"
        onClick={() => onSwitchSection(activeOverlay === 'stats' ? 'none' : 'stats')}
        className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
          activeOverlay === 'stats'
            ? 'bg-amber-500 text-amber-950 shadow-sm'
            : 'text-amber-100/80 hover:bg-white/10'
        }`}
      >
        <BarChart3 className="w-4 h-4 shrink-0" />
        <span>圣殿</span>
      </button>
    </nav>
  );
};
