"use client"

import * as React from "react"
import Link from "next/link"
import { ShieldAlert, X } from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"
import { ApiError } from "@/lib/api"
import { useDashboardLanguage, type Lang } from "./language"
import { BTN_GHOST, BTN_PRIMARY, CARD_SHADOW } from "./ui-bits"

/**
 * Shared building blocks for the platform admin pages (/admin/*) — the
 * same visual language as the dealer modules, plus the two things only
 * admin screens need: a loader that can tell "you are not the admin"
 * (403) apart from an ordinary failure, and an honest not-authorized
 * state for direct navigation by a non-admin account.
 */

export type AdminLoadError = "forbidden" | "failed" | null

/**
 * useApiData's admin sibling: identical load/reload rhythm, but the
 * error state keeps the ApiError's status so a 403 renders the
 * not-authorized panel instead of a generic retry card.
 */
export function useAdminData<T>(
  loader: (signal: AbortSignal) => Promise<T>,
  deps: React.DependencyList
) {
  const [data, setData] = React.useState<T | null>(null)
  const [error, setError] = React.useState<AdminLoadError>(null)
  const [tick, setTick] = React.useState(0)
  const generationRef = React.useRef(0)
  const depsRef = React.useRef<React.DependencyList>(deps)

  // When the caller's deps change (tab, filter, search, id — but NOT a
  // reload() tick bump), the previous data belongs to a different query
  // and must never stay on screen: e.g. the deleted-dealers tab must not
  // briefly render the active list with its restore/erase buttons.
  // Clear it during render (React's render-phase state adjustment) so
  // consumers go straight to their loading state. reload() only bumps
  // `tick`, which is not part of `deps`, so mutations keep the current
  // data visible while refetching — no skeleton flash.
  const depsChanged =
    deps.length !== depsRef.current.length ||
    deps.some((dep, index) => !Object.is(dep, depsRef.current[index]))
  if (depsChanged) {
    depsRef.current = deps
    if (data !== null) setData(null)
    if (error !== null) setError(null)
  }

  React.useEffect(() => {
    // Sequence guard: only the newest fetch may write state, so a slow
    // earlier response can never overwrite a newer one (even when a
    // loader ignores the abort signal).
    const generation = ++generationRef.current
    const controller = new AbortController()
    setError(null)
    loader(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted && generation === generationRef.current) {
          setData(result)
        }
      })
      .catch((loadError: unknown) => {
        if (controller.signal.aborted || generation !== generationRef.current) return
        setError(
          loadError instanceof ApiError && loadError.status === 403 ? "forbidden" : "failed"
        )
      })
    return () => controller.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick])

  const reload = React.useCallback(() => setTick((n) => n + 1), [])
  return { data, error, loading: data === null && error === null, reload }
}

/** Full-page state for a non-admin who navigates to /admin directly. */
export function NotAuthorizedState() {
  const { t } = useDashboardLanguage()
  return (
    <div
      className={cn(
        "ghd-rise rounded-3xl border border-border/70 bg-card px-6 py-12 text-center",
        CARD_SHADOW
      )}
    >
      <span className="mx-auto inline-flex rounded-2xl bg-[#b3271e]/10 p-3 text-[#b3271e] dark:bg-red-400/10 dark:text-red-400">
        <ShieldAlert className="h-6 w-6" aria-hidden="true" />
      </span>
      <h2 className="mt-4 text-lg font-bold tracking-tight">{t.admin.notAuthorizedTitle}</h2>
      <p className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-muted-foreground">
        {t.admin.notAuthorizedBody}
      </p>
      <Link href="/dashboard" className={cn(BTN_PRIMARY, "mt-6")}>
        {t.admin.backToDashboard}
      </Link>
    </div>
  )
}

/**
 * Subscription state chip in the billing page's own colours: trial is
 * amber, active is brand green, expired is cylinder red.
 */
export function SubscriptionChip({
  status,
  isTrial,
}: {
  status: string
  isTrial?: boolean
}) {
  const { t } = useDashboardLanguage()
  if (status === "trial" || isTrial) {
    return (
      <span className="inline-flex shrink-0 items-center rounded-full bg-[#e9a13b]/15 px-2.5 py-1 text-[11px] font-bold text-[#9a6a14] ring-1 ring-inset ring-[#e9a13b]/30 dark:bg-amber-300/10 dark:text-amber-300 dark:ring-amber-300/25">
        {t.billing.statusTrial}
      </span>
    )
  }
  if (status === "active") {
    return (
      <span className="inline-flex shrink-0 items-center rounded-full bg-[#175c3a]/12 px-2.5 py-1 text-[11px] font-bold text-[#175c3a] ring-1 ring-inset ring-[#175c3a]/20 dark:bg-green-400/10 dark:text-green-300 dark:ring-green-400/20">
        {t.billing.statusActive}
      </span>
    )
  }
  if (status === "expired") {
    return (
      <span className="inline-flex shrink-0 items-center rounded-full bg-[#b3271e]/10 px-2.5 py-1 text-[11px] font-bold text-[#b3271e] ring-1 ring-inset ring-[#b3271e]/20 dark:bg-red-400/10 dark:text-red-300 dark:ring-red-400/20">
        {t.billing.statusExpired}
      </span>
    )
  }
  if (status === "cancelled") {
    return (
      <span className="inline-flex shrink-0 items-center rounded-full bg-[#b3271e]/10 px-2.5 py-1 text-[11px] font-bold text-[#b3271e] ring-1 ring-inset ring-[#b3271e]/20 dark:bg-red-400/10 dark:text-red-300 dark:ring-red-400/20">
        {t.billing.statusCancelled}
      </span>
    )
  }
  return (
    <span className="inline-flex shrink-0 items-center rounded-full bg-muted px-2.5 py-1 text-[11px] font-bold text-muted-foreground ring-1 ring-inset ring-border">
      {status.replace(/_/g, " ")}
    </span>
  )
}

/** Date + time in Asia/Dhaka, for claim submission timestamps. */
export function formatDateTime(iso: string | undefined, lang: Lang): string {
  if (!iso) return "—"
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return "—"
  return new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Dhaka",
  }).format(date)
}

/**
 * Centred confirm dialog for the admin's irreversible taps (approve a
 * claim, extend a plan). Mirrors the Sheet's overlay + Escape handling,
 * sized as a dialog rather than a slide-over. `children` renders extra
 * body content (e.g. the reject-reason field) above the buttons.
 */
export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  danger = false,
  busy = false,
  onConfirm,
  onCancel,
  children,
}: {
  open: boolean
  title: string
  body?: string
  confirmLabel: string
  danger?: boolean
  busy?: boolean
  onConfirm: () => void
  onCancel: () => void
  children?: React.ReactNode
}) {
  const { t } = useDashboardLanguage()

  React.useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCancel()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, onCancel])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center p-4 sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" onClick={onCancel} aria-hidden="true" />
      <div className={cn("ghd-rise relative w-full max-w-md rounded-3xl border border-border/70 bg-card p-6", CARD_SHADOW)}>
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-lg font-bold tracking-tight [font-family:var(--font-display)]">{title}</h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label={t.common.close}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        {body && <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>}
        {children}
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onCancel} disabled={busy} className={BTN_GHOST}>
            {t.common.cancel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={cn(
              danger
                ? "inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#b3271e] px-5 text-sm font-semibold text-white shadow-[0_10px_24px_-10px_rgb(179_39_30/0.65)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#9c211a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:translate-y-0 disabled:pointer-events-none disabled:opacity-60"
                : BTN_PRIMARY
            )}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
