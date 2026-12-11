/**
 * Subtle Ethiopian geometric identity:
 * Draws selectively from traditional Habesha woven diamond geometry (Tibeb)
 * distilled into minimal, contemporary vector lines.
 */
export function UniPayMark({ size = 34 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="10" fill="#1F1B18" stroke="#463D35" />
      <path
        d="M18 6L28 16L18 26L8 16L18 6Z"
        stroke="#F59E0B"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M18 11L23 16L18 21L13 16L18 11Z"
        fill="#10B981"
      />
      <path
        d="M11 27.5H25"
        stroke="#F59E0B"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Abstract woven diamond lattice used sparingly in landing hero & empty states.
 */
export function EthiopianGeometricAccent({ className = "" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 240 160"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <g stroke="#F59E0B" strokeOpacity="0.18" strokeWidth="1.2">
        <path d="M40 20L70 50L40 80L10 50L40 20Z" />
        <path d="M100 20L130 50L100 80L70 50L100 20Z" />
        <path d="M160 20L190 50L160 80L130 50L160 20Z" />
        <path d="M70 50L100 80L70 110L40 80L70 50Z" />
        <path d="M130 50L160 80L130 110L100 80L130 50Z" />
        <path d="M190 50L220 80L190 110L160 80L190 50Z" />
      </g>
      <g stroke="#10B981" strokeOpacity="0.16" strokeWidth="1">
        <path d="M40 36L54 50L40 64L26 50L40 36Z" />
        <path d="M100 36L114 50L100 64L86 50L100 36Z" />
        <path d="M160 36L174 50L160 64L146 50L160 36Z" />
      </g>
    </svg>
  );
}
