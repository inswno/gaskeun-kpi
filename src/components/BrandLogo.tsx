import { useId } from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
}

// Upgraded GASKEUN KPI emblem matching public/favicon.svg: sculpted emerald-brass enamel badge,
// luminous rising KPI bars, sparkle accent, and crisp upward breakout arrow.
export function BrandLogo({ size = 'lg' }: BrandLogoProps) {
  const uid = useId().replace(/:/g, '');
  const bgId = `gk-bg-${uid}`;
  const rimId = `gk-rim-${uid}`;
  const bar1Id = `gk-bar1-${uid}`;
  const bar2Id = `gk-bar2-${uid}`;
  const bar3Id = `gk-bar3-${uid}`;
  const arrowId = `gk-arrow-${uid}`;

  const dim = size === 'sm' ? 'w-8 h-8' : size === 'md' ? 'w-12 h-12' : 'w-20 h-20';
  return (
    <svg
      viewBox="0 0 88 88"
      className={`${dim} shrink-0 drop-shadow-md`}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={bgId} cx="30%" cy="22%" r="85%">
          <stop offset="0%" stopColor="#1E604C" />
          <stop offset="55%" stopColor="#0E3026" />
          <stop offset="100%" stopColor="#061914" />
        </radialGradient>
        <linearGradient id={rimId} x1="10%" y1="6%" x2="90%" y2="94%">
          <stop offset="0%" stopColor="#F8DE95" />
          <stop offset="48%" stopColor="#D99B26" />
          <stop offset="100%" stopColor="#9A6612" />
        </linearGradient>
        <linearGradient id={bar1Id} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#4ADEB0" />
          <stop offset="100%" stopColor="#1A7A5E" />
        </linearGradient>
        <linearGradient id={bar2Id} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#F6D57C" />
          <stop offset="100%" stopColor="#C88A1A" />
        </linearGradient>
        <linearGradient id={bar3Id} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFF7E2" />
          <stop offset="100%" stopColor="#ECC062" />
        </linearGradient>
        <linearGradient id={arrowId} x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#FCFBF7" />
          <stop offset="100%" stopColor="#FFF9E6" />
        </linearGradient>
      </defs>

      {/* Outer enamel badge */}
      <rect x="4" y="4" width="80" height="80" rx="23" fill={`url(#${bgId})`} stroke={`url(#${rimId})`} strokeWidth="5" />

      {/* Subtle inner brass frame */}
      <rect x="11.5" y="11.5" width="65" height="65" rx="16.5" fill="none" stroke="#F8DE95" strokeWidth="1.2" opacity="0.28" />

      {/* Minimal top-left sparkle */}
      <path
        d="M24 19 L25.6 23.4 L30 25 L25.6 26.6 L24 31 L22.4 26.6 L18 25 L22.4 23.4 Z"
        fill="#F8DE95"
        opacity="0.95"
      />

      {/* Sculpted rising KPI bars */}
      <rect x="20" y="52" width="12" height="17" rx="3.5" fill={`url(#${bar1Id})`} />
      <rect x="37" y="41" width="12" height="28" rx="3.5" fill={`url(#${bar2Id})`} />
      <rect x="54" y="30" width="12" height="39" rx="3.5" fill={`url(#${bar3Id})`} />

      {/* Soft emerald shadow under arrow so it pops crisply */}
      <path
        d="M20 46 L37 31 L47 38 L66 19"
        fill="none"
        stroke="#071C16"
        strokeWidth="8.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.65"
      />
      <path
        d="M54 19 H67 V32"
        fill="none"
        stroke="#071C16"
        strokeWidth="8.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.65"
      />

      {/* Bold upward breakout arrow */}
      <path
        d="M20 46 L37 31 L47 38 L66 19"
        fill="none"
        stroke={`url(#${arrowId})`}
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M54 19 H67 V32"
        fill="none"
        stroke={`url(#${arrowId})`}
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
