import React from 'react';
import { createPortal } from 'react-dom';
import { PROGRESS_TYPE_CONFIG } from '../../types';
import { formatHours } from '../../utils/date';
import { formatRestDuration } from '../../utils/timeDistribution';
import { HoveredLogInfo, TIMELINE_TYPE_STYLE } from './ganttSegments';

interface GanttTooltipPortalProps {
  hoveredCell: HoveredLogInfo | null;
}

export const GanttTooltipPortal: React.FC<GanttTooltipPortalProps> = ({ hoveredCell }) => {
  if (typeof document === 'undefined' || !hoveredCell) return null;

  const { log, task, colMeta, cumulativeHours } = hoveredCell;
  const logRestMinutes =
    typeof log.totalRestMinutes === 'number' && !isNaN(log.totalRestMinutes)
      ? log.totalRestMinutes
      : Array.isArray(log.restSessions)
        ? log.restSessions.reduce((s, r) => s + r.durationMinutes, 0)
        : 0;
  const sessionCount = Array.isArray(log.workSessions) ? log.workSessions.length : 0;
  const typeStyle = TIMELINE_TYPE_STYLE[log.progressType];

  return createPortal(
    <div
      style={{
        position: 'fixed',
        left: `${hoveredCell.x}px`,
        top: `${hoveredCell.y}px`,
        transform: hoveredCell.placeBelow ? 'translate(-50%, 0)' : 'translate(-50%, -100%)',
        pointerEvents: 'none',
        zIndex: 60,
      }}
      className="bg-[#1c140e]/95 text-amber-50 border border-amber-500/50 rounded-xl px-3 py-2 shadow-2xl text-xs max-w-xs"
    >
      <div className="flex items-center justify-between gap-3 text-[11px] text-amber-300/80 border-b border-amber-700/40 pb-1 mb-1.5">
        <span className="font-mono">{colMeta.dateStr}</span>
        <span>{colMeta.weekdayFull}</span>
      </div>

      <div className="font-bold text-xs line-clamp-1 mb-1">{task.title}</div>

      <div className="flex items-center flex-wrap gap-1.5 mb-1">
        <div className="flex items-center gap-1.5 mr-auto">
          <span className={`w-2 h-2 rounded-full ${typeStyle.dotClass}`} />
          <span className="text-[11px] font-medium">
            {PROGRESS_TYPE_CONFIG[log.progressType].label}
          </span>
        </div>
        {sessionCount > 1 && (
          <span className="text-[10px] font-medium text-amber-200/80 bg-amber-950/70 px-1.5 py-0.5 rounded border border-amber-800/60">
            {sessionCount} 次记录
          </span>
        )}
        {typeof log.hours === 'number' && log.hours > 0 && (
          <span className="text-[10px] font-semibold text-sky-300 bg-sky-950/80 px-1.5 py-0.5 rounded border border-sky-800/80">
            投入 {formatHours(log.hours)}
          </span>
        )}
        {logRestMinutes > 0 && (
          <span className="text-[10px] font-semibold text-emerald-300 bg-emerald-950/80 px-1.5 py-0.5 rounded border border-emerald-800/80">
            休整 {formatRestDuration(logRestMinutes)}
          </span>
        )}
      </div>

      {log.note ? (
        <div className="text-[11px] text-amber-100/90 bg-black/35 p-1.5 rounded mt-1 line-clamp-3 italic">
          "{log.note}"
        </div>
      ) : (
        <div className="text-[10px] text-amber-200/60">无附加日志笔记</div>
      )}

      {cumulativeHours > 0 && (
        <div className="text-[10px] text-amber-200/75 mt-1.5 pt-1 border-t border-amber-700/40 flex justify-between">
          <span>截至当日累计:</span>
          <span className="font-semibold text-amber-300">{formatHours(cumulativeHours)}</span>
        </div>
      )}
    </div>,
    document.body
  );
};
