"use client"

import * as React from "react"
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"
import "./toast.css"

/**
 * GasHisab toast system — one small, brand-styled implementation shared by
 * the dashboard and the auth screens (they live under different providers,
 * so this lives at components/ level, not inside either subtree).
 *
 *   const { success, error, info } = useToast()
 *
 * Toasts stack top-centre on mobile, top-right on desktop — offset
 * below the dashboard's sticky topbar (4rem + safe-area inset) so they
 * never cover it — dismiss themselves after ~4s, and are announced
 * through an aria-live region.
 *
 * Cross-page messages: the auth forms and the dashboard sign-out navigate
 * with a full page load, which would unmount any toast mid-flight. For
 * those, call setPendingToast() BEFORE navigating — the next page's
 * ToastProvider picks the message up on mount and shows it there.
 */

export type ToastVariant = "success" | "error" | "info"

interface ToastItem {
  id: number
  variant: ToastVariant
  message: string
  leaving: boolean
}

interface ToastContextValue {
  toast: (variant: ToastVariant, message: string) => void
  success: (message: string) => void
  error: (message: string) => void
  info: (message: string) => void
}

const ToastContext = React.createContext<ToastContextValue>({
  toast: () => {},
  success: () => {},
  error: () => {},
  info: () => {},
})

export function useToast() {
  return React.useContext(ToastContext)
}

const PENDING_TOAST_KEY = "gh-pending-toast"
const AUTO_DISMISS_MS = 4000
const EXIT_MS = 260
const MAX_STACK = 4

/** Queue a toast to be shown by the next page's ToastProvider (see header). */
export function setPendingToast(variant: ToastVariant, message: string) {
  try {
    window.sessionStorage.setItem(PENDING_TOAST_KEY, JSON.stringify({ variant, message }))
  } catch {
    // Storage unavailable — the toast is a nicety, never a blocker.
  }
}

const VARIANT_STYLES: Record<ToastVariant, { classes: string; Icon: typeof CheckCircle2; iconClass: string }> = {
  success: {
    classes: "bg-[#0c3527] text-[#f3efe6] ring-white/12",
    Icon: CheckCircle2,
    iconClass: "text-[#7fd6a4]",
  },
  error: {
    classes: "bg-[#b3271e] text-white ring-white/15",
    Icon: AlertCircle,
    iconClass: "text-white",
  },
  info: {
    classes: "bg-[#e9a13b] text-[#221a08] ring-black/10",
    Icon: Info,
    iconClass: "text-[#221a08]",
  },
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<ToastItem[]>([])
  const toastsRef = React.useRef<ToastItem[]>([])
  const idRef = React.useRef(0)
  const timersRef = React.useRef<number[]>([])

  const dismiss = React.useCallback((id: number) => {
    setToasts((current) => {
      const next = current.map((item) => (item.id === id ? { ...item, leaving: true } : item))
      toastsRef.current = next
      return next
    })
    const removeTimer = window.setTimeout(() => {
      setToasts((current) => {
        const next = current.filter((item) => item.id !== id)
        toastsRef.current = next
        return next
      })
    }, EXIT_MS)
    timersRef.current.push(removeTimer)
  }, [])

  const push = React.useCallback(
    (variant: ToastVariant, message: string) => {
      // Dedupe: the same message already on screen is not stacked again
      // (repeated retry clicks used to pile up 4 identical red toasts).
      if (toastsRef.current.some((item) => !item.leaving && item.variant === variant && item.message === message)) {
        return
      }
      idRef.current += 1
      const id = idRef.current
      setToasts((current) => {
        const alive = current.filter((item) => !item.leaving)
        const trimmed = alive.length >= MAX_STACK ? alive.slice(alive.length - MAX_STACK + 1) : alive
        const next = [...trimmed, { id, variant, message, leaving: false }]
        toastsRef.current = next
        return next
      })
      const timer = window.setTimeout(() => dismiss(id), AUTO_DISMISS_MS)
      timersRef.current.push(timer)
    },
    [dismiss]
  )

  // Pick up a toast queued by the previous page (sign-out → login,
  // login/signup → dashboard). Slight delay so it slides in after the
  // new page has settled rather than during first paint.
  React.useEffect(() => {
    let raw: string | null = null
    try {
      raw = window.sessionStorage.getItem(PENDING_TOAST_KEY)
      if (raw) window.sessionStorage.removeItem(PENDING_TOAST_KEY)
    } catch {
      raw = null
    }
    if (!raw) return
    try {
      const parsed = JSON.parse(raw) as { variant?: ToastVariant; message?: string }
      if (parsed.message && (parsed.variant === "success" || parsed.variant === "error" || parsed.variant === "info")) {
        const timer = window.setTimeout(() => push(parsed.variant!, parsed.message!), 350)
        timersRef.current.push(timer)
      }
    } catch {
      // A malformed pending toast is dropped silently.
    }
  }, [push])

  React.useEffect(() => {
    const timers = timersRef.current
    return () => timers.forEach((timer) => window.clearTimeout(timer))
  }, [])

  const value = React.useMemo<ToastContextValue>(
    () => ({
      toast: push,
      success: (message) => push("success", message),
      error: (message) => push("error", message),
      info: (message) => push("info", message),
    }),
    [push]
  )

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-[calc(4rem+env(safe-area-inset-top)+0.5rem)] z-[120] flex flex-col items-center gap-2 px-4 sm:inset-x-auto sm:right-5 sm:items-end sm:px-0"
      >
        {toasts.map((item) => {
          const { classes, Icon, iconClass } = VARIANT_STYLES[item.variant]
          return (
            <div
              key={item.id}
              role={item.variant === "error" ? "alert" : "status"}
              className={cn(
                "gh-toast pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl px-4 py-3 shadow-[0_18px_38px_-14px_rgb(12_53_39/0.5)] ring-1",
                classes,
                item.leaving && "gh-toast-out"
              )}
            >
              <Icon className={cn("mt-0.5 h-5 w-5 shrink-0", iconClass)} aria-hidden="true" />
              <p className="min-w-0 flex-1 text-sm leading-snug font-semibold">{item.message}</p>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                aria-label="Dismiss notification"
                className="-mr-1 shrink-0 rounded-full p-1 opacity-70 transition-opacity hover:opacity-100 focus-visible:outline-2 focus-visible:outline-current"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}
