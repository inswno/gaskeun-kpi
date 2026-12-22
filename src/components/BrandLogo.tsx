interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
}

// Iconic GASKEUN KPI emblem: rising KPI bars + bold upward rocket/bolt arrow on emerald badge
export function BrandLogo({ size = 'lg' }: BrandLogoProps) {
  const dim = size === 'sm' ? 'w-8 h-8' : size === 'md' ? 'w-12 h-12' : 'w-20 h-20';
  return (
    <svg
      viewBox="0 0 88 88"
      className={`${dim} shrink-0 drop-shadow-md`}
      aria-hidden="true"
    >
      {/* Rounded emerald shield badge with warm brass rim */}
      <rect
        x="6"
        y="6"
        width="76"
        height="76"
        rx="22"
        fill="#0E2F26"
        stroke="#D99B26"
        strokeWidth="4"
      />
      <rect
        x="12"
        y="12"
        width="64"
        height="64"
        rx="16"
        fill="none"
        stroke="#ECC062"
        strokeWidth="1.2"
        opacity="0.35"
      />
      {/* Rising KPI Bars */}
      <rect x="22" y="52" width="10" height="16" rx="3" fill="#2A7A62" />
      <rect x="37" y="42" width="10" height="26" rx="3" fill="#D99B26" />
      <rect x="52" y="31" width="10" height="37" rx="3" fill="#ECC062" />
      {/* Bold Upward Trend Arrow breaking out */}
      <path
        d="M21 44 L38 30 L48 37 L67 19"
        fill="none"
        stroke="#FCFBF7"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M55 19 H68 V32"
        fill="none"
        stroke="#FCFBF7"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
