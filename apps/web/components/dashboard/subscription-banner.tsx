"use client"

import * as React from "react"
import Link from "next/link"
import { AlertTriangle, X } from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"
import { fetchSubscription, formatCount, type Subscription } from "@/lib/api"
import { useToast } from "@/components/toast"
import { useDashboardLanguage } from "./language"

/**
 * Subscription expiry banner — mounted in the dashboard layout, so it
 * sits above the content of EVERY dashboard page once the plan enters
 * its last days. Escalation (owner's spec):
 *   daysLeft 4–2          → amber warning, "expires in X days — renew soon"
 *   daysLeft 1–0 (valid)  → red urgent, expires tomorrow / today
 *   status "expired"      → red, "renew now to keep using GasHisab"
 * More than 4 days left renders nothing at all.
 *
 * Dismissal is per session and level-aware: dismissing the amber
 * warning does not hide a later red escalation in the same session.
 * Inside the warning window, ONE warning toast fires per session on
 * dashboard load (amber style for the warning, red for urgent/expired).
 * This is a read-only nudge — it never blocks any functionality, and a
 * failed subscription fetch (backend not deployed yet) stays silent.
 */

type Level = "warning" | "urgent" | "expired"

const SEVERITY: Record<Level, number> = { warning: 1, urgent: 2, expired: 3 }
const DISMISS_KEY = "gh-sub-banner-dismissed"
const TOAST_KEY = "gh-sub-warn-toast-shown"

function levelFor(subscription: Subscription): Level | null {
  if (subscription.status === "expired" || subscription.status === "cancelled") return "expired"
  if (subscription.daysLeft <= 1) return "urgent"
  if (subscription.daysLeft <= 4) return "warning"
  return null
}

export function SubscriptionBanner() {
  const { lang, t } = useDashboardLanguage()
  const toast = useToast()
  const [subscription, setSubscription] = React.useState<Subscription | null>(null)
  const [dismissed, setDismissed] = React.useState<Level | null>(null)
  const [ready, setReady] = React.useState(false)

  React.useEffect(() => {
    try {
      const stored = window.sessionStorage.getItem(DISMISS_KEY)
      if (stored === "warning" || stored === "urgent" || stored === "expired") {
        setDismissed(stored)
      }
    } catch {
      // Storage unavailable — the banner simply stays dismissible in-memory.
    }
    setReady(true)
    const controller = new AbortController()
    fetchSubscription(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setSubscription(data)
      })
      .catch(() => {
        // No subscription endpoint yet / offline — stay silent by design.
      })
    return () => controller.abort()
  }, [])

  const level = subscription ? levelFor(subscription) : null

  const message = React.useMemo(() => {
    if (!subscription || !level) return ""
    if (level === "expired") {
      return subscription.status === "cancelled"
        ? t.billing.bannerCancelled
        : t.billing.bannerExpired
    }
    if (level === "urgent") {
      return subscription.daysLeft <= 0
        ? t.billing.bannerExpiresToday
        : t.billing.bannerExpiresTomorrow
    }
    return t.billing.bannerWarning(
      t.billing.daysLabel(formatCount(subscription.daysLeft, lang), subscription.daysLeft === 1)
    )
  }, [subscription, level, lang, t])

  // One warning toast per session, fired shortly after the dashboard
  // settles — the sessionStorage flag is set before the timer so a
  // route change can never queue a second one.
  React.useEffect(() => {
    if (!level || !message) return
    let alreadyShown = false
    try {
      alreadyShown = window.sessionStorage.getItem(TOAST_KEY) === "1"
      if (!alreadyShown) window.sessionStorage.setItem(TOAST_KEY, "1")
    } catch {
      alreadyShown = false
    }
    if (alreadyShown) return
    const timer = window.setTimeout(() => {
      if (level === "warning") toast.info(message)
      else toast.error(message)
    }, 600)
    return () => window.clearTimeout(timer)
  }, [level, message, toast])

  if (!ready || !subscription || !level) return null
  if (dismissed && SEVERITY[dismissed] >= SEVERITY[level]) return null

  const urgent = level !== "warning"

  const dismiss = () => {
    setDismissed(level)
    try {
      window.sessionStorage.setItem(DISMISS_KEY, level)
    } catch {
      // In-memory dismissal above still applies for this page view.
    }
  }

  return (
    <div
      role="alert"
      className={cn(
        "ghd-rise mb-5 flex items-center gap-3 rounded-2xl px-4 py-3 ring-1 ring-inset",
        urgent
          ? "bg-[#b3271e]/10 ring-[#b3271e]/25 dark:bg-red-400/[0.08] dark:ring-red-400/25"
          : "bg-[#e9a13b]/[0.13] ring-[#e9a13b]/40 dark:bg-amber-300/[0.07] dark:ring-amber-300/25"
      )}
    >
      <span
        className={cn(
          "inline-flex shrink-0 rounded-lg p-1.5",
          urgent
            ? "bg-[#b3271e]/15 text-[#b3271e] dark:text-red-300"
            : "bg-[#e9a13b]/20 text-[#9a6a14] dark:text-amber-300"
        )}
      >
        <AlertTriangle className="h-4 w-4" aria-hidden="true" />
      </span>
      <p
        className={cn(
          "min-w-0 flex-1 text-sm leading-snug font-semibold",
          urgent ? "text-[#7a1610] dark:text-red-200" : "text-[#6d4c0e] dark:text-amber-200"
        )}
      >
        {message}
      </p>
      <Link
        href="/dashboard/billing"
        className="inline-flex h-9 shrink-0 items-center rounded-full bg-[#175c3a] px-4 text-[13px] font-bold text-white shadow-[0_8px_18px_-8px_rgb(23_92_58/0.7)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#12492e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:translate-y-0 dark:bg-green-700 dark:hover:bg-green-600"
      >
        {t.billing.renew}
      </Link>
      <button
        type="button"
        onClick={dismiss}
        aria-label={t.billing.dismiss}
        className={cn(
          "shrink-0 rounded-full p-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-ring",
          urgent
            ? "text-[#b3271e]/70 hover:bg-[#b3271e]/10 hover:text-[#b3271e] dark:text-red-300/70 dark:hover:text-red-200"
            : "text-[#9a6a14]/70 hover:bg-[#e9a13b]/15 hover:text-[#9a6a14] dark:text-amber-300/70 dark:hover:text-amber-200"
        )}
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  )
}
