"use client"

/**
 * Premium password visibility toggle — no cartoon eye. A glass disc
 * with a conic gradient ring holds a padlock whose shackle swings
 * open (password visible, ring spins, sparkle burst) or clicks shut
 * (hidden). Used by login, signup and reset-password.
 */
export function PasswordToggle({
  show,
  onToggle,
  showLabel,
  hideLabel,
  disabled,
}: {
  show: boolean
  onToggle: () => void
  showLabel: string
  hideLabel: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      aria-label={show ? hideLabel : showLabel}
      aria-pressed={show}
      className="group absolute top-1/2 right-2 grid size-10 -translate-y-1/2 place-items-center rounded-full transition-transform duration-300 hover:scale-110 active:scale-90 focus-visible:outline-2 focus-visible:outline-violet-500 disabled:opacity-50"
    >
      {/* Conic gradient ring — still when locked, slowly spinning open */}
      <span
        aria-hidden="true"
        className={`absolute inset-0 rounded-full bg-[conic-gradient(from_210deg,#7c3aed,#e879f9,#10b981,#2563eb,#7c3aed)] transition-opacity duration-500 ${
          show ? "gh-lock-ring opacity-100" : "opacity-35 group-hover:opacity-70"
        }`}
      />
      <span
        aria-hidden="true"
        className="absolute inset-[2px] rounded-full bg-white/90 backdrop-blur dark:bg-[#241047]/90"
      />
      {/* Sparkle burst when the lock opens */}
      <span aria-hidden="true" className="pointer-events-none absolute inset-0">
        {[0, 72, 144, 216, 288].map((deg) => (
          <span
            key={deg}
            className={`absolute top-1/2 left-1/2 size-1 rounded-full bg-fuchsia-400 transition-all duration-500 ${
              show ? "opacity-100" : "opacity-0"
            }`}
            style={{
              transform: show
                ? `translate(-50%,-50%) rotate(${deg}deg) translateY(-17px) scale(1)`
                : `translate(-50%,-50%) rotate(${deg}deg) translateY(-6px) scale(0.3)`,
            }}
          />
        ))}
      </span>
      {/* Padlock: shackle swings open, keyhole becomes a sparkle */}
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className={`relative size-5 transition-colors duration-300 ${
          show ? "text-emerald-600 dark:text-emerald-300" : "text-violet-700 dark:text-violet-300"
        }`}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path
          d="M8 11V7a4 4 0 0 1 8 0v4"
          className="origin-[8px_11px] transition-transform duration-500 [transition-timing-function:cubic-bezier(.2,1.6,.3,1)]"
          style={{ transform: show ? "rotate(-38deg)" : "rotate(0deg)" }}
        />
        <rect x="5" y="11" width="14" height="9" rx="2.5" />
        <circle
          cx="12"
          cy="15.5"
          r="1.6"
          fill="currentColor"
          stroke="none"
          className="transition-all duration-300"
          style={{ opacity: show ? 0 : 1, transform: show ? "scale(0.4)" : "scale(1)", transformOrigin: "12px 15.5px" }}
        />
        <path
          d="M12 13.2l.7 1.6 1.6.7-1.6.7-.7 1.6-.7-1.6-1.6-.7 1.6-.7z"
          fill="currentColor"
          stroke="none"
          className="transition-all duration-500 [transition-timing-function:cubic-bezier(.2,1.8,.3,1)]"
          style={{
            opacity: show ? 1 : 0,
            transform: show ? "scale(1) rotate(0deg)" : "scale(0.3) rotate(-60deg)",
            transformOrigin: "12px 15.5px",
          }}
        />
      </svg>
      <style>{`
        @keyframes gh-lock-spin { to { transform: rotate(360deg) } }
        .gh-lock-ring { animation: gh-lock-spin 3.5s linear infinite }
        @media (prefers-reduced-motion: reduce) { .gh-lock-ring { animation: none } }
      `}</style>
    </button>
  )
}
