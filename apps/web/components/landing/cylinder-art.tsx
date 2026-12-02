/**
 * Hand-drawn LPG cylinder artwork for GasHisab — original inline SVG,
 * drawn for this brand (not a stock icon). Cylinder red body, brass valve,
 * flame-amber flame cut-out, bottle-green base ring.
 */
export function CylinderMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 96" fill="none" className={className} aria-hidden="true" role="presentation">
      {/* valve */}
      <rect x="27" y="3" width="10" height="7" rx="1.5" fill="#8a6d3b" />
      <rect x="24" y="10" width="16" height="4" rx="2" fill="#6d5626" />
      {/* neck */}
      <path d="M25 14h14l3 7H22l3-7Z" fill="#9c1f16" />
      {/* body */}
      <path
        d="M14 32c0-6.6 5.4-11 11-11h14c5.6 0 11 4.4 11 11v38c0 7.7-6.3 14-14 14h-8c-7.7 0-14-6.3-14-14V32Z"
        fill="#b3271e"
      />
      {/* side shading — a human touch, not a flat fill */}
      <path d="M21 26c-2.8 1.8-4.5 4.6-4.5 8v34c0 5.4 3.4 10 8 12.2C22.7 76 21 66 21 52V26Z" fill="#ffffff" opacity="0.14" />
      {/* stamped band */}
      <rect x="14" y="34" width="36" height="5" fill="#8f1d15" />
      {/* flame cut-out — flickers gently where landing.css is loaded */}
      <g className="gh-flame">
        <path
          d="M32 45c4.8 6.4 8.2 9.9 8.2 15a8.2 8.2 0 1 1-16.4 0c0-5.1 3.4-8.6 8.2-15Z"
          fill="#e9a13b"
        />
        <path d="M32 55.5c2 2.7 3.4 4.2 3.4 6.4a3.4 3.4 0 1 1-6.8 0c0-2.2 1.4-3.7 3.4-6.4Z" fill="#faf3e3" />
      </g>
      {/* base ring */}
      <path d="M16 82h32l2 7H14l2-7Z" fill="#0e3b2e" />
    </svg>
  )
}

/** Dashed journey line for the refill cycle — plant route, drawn by hand. */
export function RefillRouteLine({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 1200 24"
      fill="none"
      preserveAspectRatio="none"
      className={className}
      aria-hidden="true"
      role="presentation"
    >
      <path
        d="M4 12h180l40-8h220l40 16h220l40-16h220l40 8h192"
        stroke="currentColor"
        strokeWidth="2"
        strokeDasharray="7 8"
        strokeLinecap="round"
        opacity="0.55"
      />
      <circle cx="4" cy="12" r="4.5" fill="currentColor" />
      <circle cx="1196" cy="12" r="4.5" fill="currentColor" />
    </svg>
  )
}
