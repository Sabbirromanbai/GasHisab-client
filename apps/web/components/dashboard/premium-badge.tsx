"use client"

import { cn } from "@workspace/ui/lib/utils"
import { useDashboardLanguage } from "./language"

/**
 * The Premium crown: a small golden crown (inline SVG, brand gold)
 * that sits tilted on a dealer's avatar. It floats gently and wears
 * the shared shine sweep (dashboard.css .ghd-shine + .ghd-crown);
 * reduced motion settles it like everything else. Shown ONLY for an
 * ACTIVE PAID subscription — trial gets the Free Trial chip instead,
 * and expired/cancelled get nothing (the lock UI speaks for them).
 */
export function PremiumCrown({ className }: { className?: string }) {
  return (
    <span
      className={cn("ghd-crown pointer-events-none inline-flex", className)}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="h-full w-full drop-shadow-[0_2px_3px_rgb(154_106_20/0.45)]">
        <defs>
          <linearGradient id="gh-crown-gold" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f3c969" />
            <stop offset="55%" stopColor="#e9a13b" />
            <stop offset="100%" stopColor="#c07f1a" />
          </linearGradient>
        </defs>
        <path
          d="M2.5 18.5 4.2 7.8c.1-.5.7-.7 1-.3l3.9 3.9L12 4.6c.2-.5.8-.5 1 0l2.9 6.8 3.9-3.9c.3-.4.9-.2 1 .3l1.7 10.7c.1.4-.2.7-.6.7H3.1c-.4 0-.7-.3-.6-.7Z"
          fill="url(#gh-crown-gold)"
          stroke="#9a6a14"
          strokeWidth="0.8"
          strokeLinejoin="round"
        />
        <circle cx="12" cy="14.6" r="1.3" fill="#b3271e" />
        <circle cx="6.4" cy="15.4" r="0.9" fill="#175c3a" />
        <circle cx="17.6" cy="15.4" r="0.9" fill="#175c3a" />
      </svg>
    </span>
  )
}

/**
 * Plan chip for profile areas and admin dealer rows: gold "Premium"
 * for an active paid plan, a subtle "Free Trial" for trial, nothing
 * for anything else.
 */
export function PlanChip({
  status,
  className,
}: {
  status?: string | null
  className?: string
}) {
  const { t } = useDashboardLanguage()
  if (status === "active") {
    return (
      <span
        className={cn(
          "ghd-shine inline-flex shrink-0 items-center gap-1 rounded-full bg-[#e9a13b]/18 px-2.5 py-1 text-[11px] font-black tracking-wide text-[#9a6a14] ring-1 ring-inset ring-[#e9a13b]/40 dark:bg-amber-300/12 dark:text-amber-300 dark:ring-amber-300/30",
          className
        )}
      >
        <PremiumCrown className="h-3.5 w-3.5" />
        {t.billing.premiumLabel}
      </span>
    )
  }
  if (status === "trial") {
    return (
      <span
        className={cn(
          "inline-flex shrink-0 items-center rounded-full bg-muted px-2.5 py-1 text-[11px] font-bold text-muted-foreground ring-1 ring-inset ring-border",
          className
        )}
      >
        {t.billing.freeTrialLabel}
      </span>
    )
  }
  return null
}
