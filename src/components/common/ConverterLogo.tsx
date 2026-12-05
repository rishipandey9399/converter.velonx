import { useId } from 'react';

interface ConverterLogoProps {
  size?: number;
  variant?: 'app' | 'mark';
  animated?: boolean;
  decorative?: boolean;
  className?: string;
}

export function ConverterLogo({
  size = 32,
  variant = 'app',
  animated = false,
  decorative = false,
  className = '',
}: ConverterLogoProps) {
  const rawId = useId().replace(/:/g, '');
  const bgGradId = `cv-bg-${rawId}`;
  const glowGradId = `cv-glow-${rawId}`;
  const sheenGradId = `cv-sheen-${rawId}`;
  const arcGradId = `cv-arc-${rawId}`;
  const titleId = `cv-title-${rawId}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      role={decorative ? undefined : 'img'}
      aria-labelledby={decorative ? undefined : titleId}
      aria-hidden={decorative ? true : undefined}
      focusable={decorative ? false : undefined}
    >
      {!decorative && <title id={titleId}>Converter</title>}
      <defs>
        <linearGradient id={bgGradId} x1="8" y1="4" x2="56" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#261b14" />
          <stop offset="100%" stopColor="#101010" />
        </linearGradient>
        <radialGradient id={glowGradId} cx="50%" cy="50%" r="54%">
          <stop offset="0%" stopColor="#ff8a3d" stopOpacity="0.28" />
          <stop offset="68%" stopColor="#ff8a3d" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#ff8a3d" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={sheenGradId} x1="10" y1="2" x2="54" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.15" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={arcGradId} x1="12" y1="12" x2="52" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffc382" />
          <stop offset="55%" stopColor="#ff8a3d" />
          <stop offset="100%" stopColor="#e65c14" />
        </linearGradient>
      </defs>

      {variant === 'app' && (
        <>
          <rect x="2" y="2" width="60" height="60" rx="15" fill={`url(#${bgGradId})`} />
          <rect x="2" y="2" width="60" height="60" rx="15" fill={`url(#${glowGradId})`} />
          <path
            d="M4 17C4 9.27 10.27 3 18 3h28c7.73 0 14 6.27 14 14v10C48 21 20 21 4 27V17Z"
            fill={`url(#${sheenGradId})`}
          />
          <rect
            x="2.5"
            y="2.5"
            width="59"
            height="59"
            rx="14.5"
            stroke="#ffe0c6"
            strokeOpacity="0.22"
          />
        </>
      )}

      {/* Segmented Kinetic C-Donut Ring + Conversion Arrowhead */}
      <g className={animated ? 'converter-logo-ring' : undefined}>
        <path
          d="M45.21 43.48A17.5 17.5 0 0 1 25.73 48.34"
          stroke={`url(#${arcGradId})`}
          strokeWidth="5.8"
          strokeLinecap="round"
        />
        <path
          d="M17.66 42.04A17.5 17.5 0 0 1 17.66 21.96"
          stroke={`url(#${arcGradId})`}
          strokeWidth="5.8"
          strokeLinecap="round"
        />
        <path
          d="M25.73 15.66A17.5 17.5 0 0 1 43.71 18.99"
          stroke={`url(#${arcGradId})`}
          strokeWidth="5.8"
          strokeLinecap="round"
        />
        <path
          d="M40.09 22.14L49.35 25.48L47.33 15.84Z"
          fill="#ff944d"
          stroke="#ff944d"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      </g>

      {/* Center Radial Hub Core */}
      <circle cx="32" cy="32" r="8.2" fill="#ff8a3d" fillOpacity="0.22" />
      <circle cx="32" cy="32" r="4.6" fill="#f2ede6" />
    </svg>
  );
}
