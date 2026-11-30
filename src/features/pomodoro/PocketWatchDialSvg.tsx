import React from 'react';

export function dialPolarPoint(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + r * Math.sin(rad),
    y: cy - r * Math.cos(rad),
  };
}

export function describeDialArc(cx: number, cy: number, r: number, angleDeg: number): string {
  const clamped = Math.max(0.5, Math.min(359.9, angleDeg));
  const start = dialPolarPoint(cx, cy, r, 0);
  const end = dialPolarPoint(cx, cy, r, clamped);
  const largeArc = clamped > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

export function describeDialWedge(cx: number, cy: number, r: number, angleDeg: number): string {
  const clamped = Math.max(0.5, Math.min(359.9, angleDeg));
  const start = dialPolarPoint(cx, cy, r, 0);
  const end = dialPolarPoint(cx, cy, r, clamped);
  const largeArc = clamped > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)} Z`;
}

export function clientPointToDialMinutes(
  svg: SVGSVGElement | null,
  clientX: number,
  clientY: number,
  maxMinutes: number = 60
): number | null {
  if (!svg) return null;
  const rect = svg.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const dx = clientX - cx;
  const dy = clientY - cy;
  const angleDeg = ((Math.atan2(dy, dx) * 180) / Math.PI + 90 + 360) % 360;
  const rawMins = Math.round(angleDeg / 6);
  return rawMins === 0 ? Math.min(60, maxMinutes) : Math.max(1, Math.min(maxMinutes, rawMins));
}

export interface PocketWatchDialProps {
  dialRef: React.RefObject<SVGSVGElement | null>;
  dialAngle: number;
  activeMinuteMarker: number | null;
  accent: 'emerald' | 'rose';
  interactive: boolean;
  isDragging: boolean;
  onDraggingChange: (dragging: boolean) => void;
  onUpdatePoint: (clientX: number, clientY: number) => void;
}

const DIAL_NUMERALS = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60];

/** Shared interactive SVG pocket-watch dial for rest timer and Pomodoro phases. */
export const PocketWatchDialSvg: React.FC<PocketWatchDialProps> = ({
  dialRef,
  dialAngle,
  activeMinuteMarker,
  accent,
  interactive,
  isDragging,
  onDraggingChange,
  onUpdatePoint,
}) => {
  const isRose = accent === 'rose';
  const strokeHex = isRose ? '#e11d48' : '#10b981';
  const wedgeRgba = isRose ? 'rgba(225, 29, 72, 0.20)' : 'rgba(16, 185, 129, 0.22)';
  const handTip = dialPolarPoint(110, 110, 62, dialAngle);

  return (
    <svg
      ref={dialRef}
      viewBox="0 0 220 220"
      className={`w-44 h-44 sm:w-60 sm:h-60 select-none touch-none drop-shadow-md ${
        interactive ? 'cursor-pointer' : 'cursor-default'
      }`}
      style={{ touchAction: 'none' }}
      onPointerDown={(e) => {
        if (!interactive) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        onDraggingChange(true);
        onUpdatePoint(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (interactive && isDragging) {
          onUpdatePoint(e.clientX, e.clientY);
        }
      }}
      onPointerUp={() => onDraggingChange(false)}
      onPointerCancel={() => onDraggingChange(false)}
    >
      {/* Outer Watch Frame */}
      <circle
        cx={110}
        cy={110}
        r={104}
        className="fill-amber-950/90 dark:fill-[#140e09] stroke-amber-500/60"
        strokeWidth={3}
      />
      <circle
        cx={110}
        cy={110}
        r={94}
        className="fill-[#fdf6e7] dark:fill-[#241b13] stroke-amber-700/35"
        strokeWidth={1.5}
      />

      {/* Selected / Remaining Duration Wedge & Progress Arc */}
      {dialAngle >= 359.5 ? (
        <circle
          cx={110}
          cy={110}
          r={80}
          fill={wedgeRgba}
          stroke={strokeHex}
          strokeWidth={6}
        />
      ) : (
        <>
          <path d={describeDialWedge(110, 110, 80, dialAngle)} fill={wedgeRgba} />
          <path
            d={describeDialArc(110, 110, 80, dialAngle)}
            fill="none"
            stroke={strokeHex}
            strokeWidth={6}
            strokeLinecap="round"
          />
        </>
      )}

      {/* 60 Tick Marks */}
      {Array.from({ length: 60 }, (_, idx) => {
        const deg = idx * 6;
        const isMajor = idx % 5 === 0;
        const p1 = dialPolarPoint(110, 110, isMajor ? 89 : 88, deg);
        const p2 = dialPolarPoint(110, 110, isMajor ? 79 : 83, deg);
        return (
          <line
            key={idx}
            x1={p1.x}
            y1={p1.y}
            x2={p2.x}
            y2={p2.y}
            className={
              isMajor
                ? 'stroke-amber-900 dark:stroke-amber-200'
                : 'stroke-amber-800/35 dark:stroke-amber-400/30'
            }
            strokeWidth={isMajor ? 2 : 1}
            strokeLinecap="round"
          />
        );
      })}

      {/* Major Dial Numerals */}
      {DIAL_NUMERALS.map((num) => {
        const pos = dialPolarPoint(110, 110, 67, num * 6);
        const active = activeMinuteMarker === num;
        return (
          <text
            key={num}
            x={pos.x}
            y={pos.y}
            textAnchor="middle"
            dominantBaseline="central"
            className={`text-[10px] font-mono font-bold pointer-events-none ${
              active
                ? isRose
                  ? 'fill-rose-700 dark:fill-rose-300'
                  : 'fill-emerald-700 dark:fill-emerald-300'
                : 'fill-stone-600 dark:fill-amber-200/75'
            }`}
          >
            {num}
          </text>
        );
      })}

      {/* Dial Hand */}
      <line
        x1={110}
        y1={110}
        x2={handTip.x}
        y2={handTip.y}
        stroke="#d97706"
        strokeWidth={3.5}
        strokeLinecap="round"
      />
      <circle
        cx={handTip.x}
        cy={handTip.y}
        r={7}
        className={`${
          isRose ? 'fill-rose-500' : 'fill-emerald-500'
        } stroke-white dark:stroke-stone-900`}
        strokeWidth={2}
      />
      <circle
        cx={110}
        cy={110}
        r={6}
        className="fill-amber-600 stroke-amber-100"
        strokeWidth={2}
      />
    </svg>
  );
};
