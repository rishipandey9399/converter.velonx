import { RefreshCw } from 'lucide-react';
import { useId, useMemo } from 'react';
import { CATEGORY_COLORS } from '../../engine/registry';
import type { DonutProfile, DonutSlice, FormatCategory } from '../../engine/types';

interface DonutWheelProps {
  profile: DonutProfile;
  side: 'front' | 'back';
  hoveredSliceId: string | null;
  disabledSlices?: Map<string, string>;
  progress: number | null;
  statusLabel?: string;
  subStatus?: string;
  fileCount?: number;
  categoryLabel?: string;
  isDragMode?: boolean;
  onHoverSlice: (sliceId: string | null) => void;
  onSelectSlice: (slice: DonutSlice) => void;
  onFlip: () => void;
  onDropHub?: () => void;
}

const SIZE = 336;
const CX = SIZE / 2;
const CY = SIZE / 2;
const OUTER_R = 150;
const INNER_R = 60;
const LABEL_R = 107;

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeRingSlice(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  startDeg: number,
  endDeg: number,
): string {
  const gap = 1.8;
  const s = startDeg + gap;
  const e = endDeg - gap;
  const p1 = polarToCartesian(cx, cy, rOuter, s);
  const p2 = polarToCartesian(cx, cy, rOuter, e);
  const p3 = polarToCartesian(cx, cy, rInner, e);
  const p4 = polarToCartesian(cx, cy, rInner, s);
  const large = e - s > 180 ? 1 : 0;
  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 ${large} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 ${large} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export function DonutWheel({
  profile,
  side,
  hoveredSliceId,
  disabledSlices,
  progress,
  statusLabel,
  subStatus,
  fileCount = 1,
  categoryLabel,
  isDragMode = false,
  onHoverSlice,
  onSelectSlice,
  onFlip,
  onDropHub,
}: DonutWheelProps) {
  const uid = useId().replace(/:/g, '');
  const sheenId = `lg-sheen-${uid}`;
  const glowId = `lg-glow-${uid}`;

  const slices = side === 'front' ? profile.front : profile.back;
  const count = Math.max(1, slices.length);
  const stepDeg = 360 / count;
  const catColor = CATEGORY_COLORS[profile.category as FormatCategory | 'universal'] ?? 'var(--accent)';

  const ringCircumference = useMemo(() => 2 * Math.PI * (INNER_R - 4), []);
  const ringOffset =
    progress !== null ? ringCircumference * (1 - Math.max(0.02, Math.min(1, progress))) : ringCircumference;

  return (
    <div
      className="relative select-none"
      style={{ width: SIZE, height: SIZE, opacity: 'var(--donut-opacity, 0.96)' }}
    >
      {/* Layer 1: Optical Frosted Ring Backdrop (blurs & saturates live background behind slices) */}
      <div className="lg-donut-ring-backdrop" aria-hidden="true" />

      {/* Layer 2: Translucent Liquid Glass Slices & Specular Rim Highlights */}
      <svg
        width={SIZE}
        height={SIZE}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="relative overflow-visible"
      >
        <defs>
          <linearGradient id={sheenId} x1="12%" y1="0%" x2="88%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.48" />
            <stop offset="46%" stopColor="#ffffff" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0.22" />
          </linearGradient>
          <filter id={glowId} x="-25%" y="-25%" width="150%" height="150%">
            <feDropShadow dx="0" dy="0" stdDeviation="3.5" floodColor="var(--accent)" floodOpacity="0.55" />
          </filter>
        </defs>

        {slices.map((slice, idx) => {
          const start = idx * stepDeg;
          const end = (idx + 1) * stepDeg;
          const mid = start + stepDeg / 2;
          const disabledReason = disabledSlices?.get(slice.id);
          const isDisabled = Boolean(disabledReason);
          const isHover = !isDisabled && hoveredSliceId === slice.id;
          const tint = slice.accentColor || catColor;
          const path = describeRingSlice(
            CX,
            CY,
            INNER_R + 4,
            isHover ? OUTER_R + 6 : OUTER_R,
            start,
            end,
          );
          const pos = polarToCartesian(CX, CY, LABEL_R + (isHover ? 2 : 0), mid);
          const numPos = polarToCartesian(CX, CY, OUTER_R - 11 + (isHover ? 3 : 0), mid);

          return (
            <g
              key={slice.id}
              data-slice-id={slice.id}
              className={isDisabled ? 'cursor-not-allowed opacity-35' : 'cursor-pointer'}
              onMouseEnter={() => onHoverSlice(slice.id)}
              onMouseLeave={() => onHoverSlice(null)}
              onDragOver={(e) => {
                e.preventDefault();
                if (!isDisabled) onHoverSlice(slice.id);
              }}
              onClick={() => {
                if (progress === null && !isDisabled) onSelectSlice(slice);
              }}
            >
              <title>{disabledReason || slice.label}</title>
              <path
                d={path}
                fill={
                  isHover
                    ? `color-mix(in srgb, ${tint} 38%, var(--glass-bg-strong))`
                    : 'var(--donut-slice-bg)'
                }
                stroke={isHover ? tint : 'var(--donut-slice-stroke)'}
                strokeWidth={isHover ? 1.75 : 1.1}
                className="transition-all duration-150"
              />
              {/* Curved Specular Reflection Sheen per Wedge */}
              <path
                d={path}
                fill={`url(#${sheenId})`}
                opacity={isHover ? 0.8 : 0.45}
                className="pointer-events-none"
              />

              <text
                x={pos.x}
                y={pos.y - (slice.sublabel ? 5 : 0)}
                textAnchor="middle"
                dominantBaseline="central"
                fill="var(--ink)"
                fontSize="11.5"
                fontWeight="650"
                className="pointer-events-none"
              >
                {slice.label}
              </text>
              {slice.sublabel && (
                <text
                  x={pos.x}
                  y={pos.y + 10}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="var(--ink-2)"
                  fontSize="9.5"
                  fontWeight="500"
                  className="pointer-events-none"
                >
                  {slice.sublabel}
                </text>
              )}
              <text
                x={numPos.x}
                y={numPos.y}
                textAnchor="middle"
                dominantBaseline="central"
                fill={isHover ? 'var(--ink)' : 'var(--ink-4)'}
                fontSize="8.5"
                fontWeight="600"
                className="pointer-events-none"
              >
                {idx + 1}
              </text>
            </g>
          );
        })}

        {/* Luminous Progress Ring */}
        {progress !== null && (
          <circle
            cx={CX}
            cy={CY}
            r={INNER_R - 4}
            fill="none"
            stroke="var(--accent)"
            strokeWidth={4.5}
            strokeLinecap="round"
            strokeDasharray={ringCircumference}
            strokeDashoffset={ringOffset}
            filter={`url(#${glowId})`}
            transform={`rotate(-90 ${CX} ${CY})`}
          />
        )}
      </svg>

      {/* Layer 3: Floating iOS / macOS Optical Glass Center Lens Hub */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div
          className={`lg-donut-hub-lens ${isDragMode && onDropHub ? 'pointer-events-auto cursor-pointer' : ''}`}
          onClick={() => {
            if (isDragMode && onDropHub) onDropHub();
          }}
        >
          {progress !== null ? (
            <>
              <div className="relative z-10 text-base font-bold text-[var(--accent)] tabular-nums">
                {Math.round(progress * 100)}%
              </div>
              <div className="relative z-10 text-[10px] font-medium leading-tight text-[var(--ink-2)] line-clamp-2 mt-0.5">
                {statusLabel || 'Converting...'}
              </div>
            </>
          ) : (
            <>
              <span className="relative z-10 nb-badge text-[9.5px] uppercase px-2 py-0.5 gap-1.5">
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ background: catColor, boxShadow: `0 0 6px ${catColor}` }}
                />
                <span>{categoryLabel || profile.category}</span>
              </span>
              <div className="relative z-10 text-[11.5px] font-semibold mt-1.5 text-[var(--ink)] leading-tight tabular-nums line-clamp-1">
                {statusLabel || `${fileCount} file${fileCount === 1 ? '' : 's'}`}
              </div>
              <div className="relative z-10 text-[9.5px] text-[var(--ink-3)] mt-0.5 leading-tight line-clamp-2">
                {subStatus || (side === 'front' ? 'Front · Tab flips' : 'Tools · Tab flips')}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Layer 4: Floating Liquid Glass Flip Capsule */}
      {progress === null && (
        <button
          type="button"
          onClick={onFlip}
          title="Flip donut side (Tab or Scroll Wheel)"
          className="lg-surface-strong rounded-full inline-flex items-center gap-1.5 text-[11px] font-medium py-1.5 px-3.5 text-[var(--ink)] hover:scale-[1.03] active:scale-[0.98] transition-transform cursor-pointer absolute -bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap"
        >
          <RefreshCw className="w-3 h-3 text-[var(--accent)]" />
          <span>{side === 'front' ? 'More Tools (Tab)' : 'Formats (Tab)'}</span>
        </button>
      )}
    </div>
  );
}
