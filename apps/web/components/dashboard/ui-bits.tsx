"use client"

import * as React from "react"
import { AlertTriangle, X } from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"
import {
  formatCount,
  formatTaka,
  PAYMENT_METHODS,
  poishaToTakaInput,
  takaToPoisha,
  type PaymentMethod,
  type Product,
  type SaleItem,
} from "@/lib/api"
import { useDashboardLanguage, type Lang } from "./language"

/**
 * Shared building blocks for the dashboard module pages — one visual
 * language with the overview: same card shadows, brand accents, sheet
 * forms, badges and honest loading / empty / error states.
 */

export const CARD_SHADOW =
  "shadow-[0_1px_2px_rgb(12_53_39/0.05),0_14px_34px_-18px_rgb(12_53_39/0.22)] dark:shadow-[0_1px_2px_rgb(0_0_0/0.4),0_14px_34px_-18px_rgb(0_0_0/0.7)]"

export const BTN_PRIMARY =
  "inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#175c3a] px-5 text-sm font-semibold text-white shadow-[0_10px_24px_-10px_rgb(23_92_58/0.65)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#12492e] hover:shadow-[0_16px_30px_-10px_rgb(23_92_58/0.7)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:translate-y-0 disabled:pointer-events-none disabled:opacity-60 dark:bg-green-700 dark:hover:bg-green-600"

export const BTN_GHOST =
  "inline-flex h-10 items-center justify-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-semibold shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:bg-accent hover:shadow-md focus-visible:outline-2 focus-visible:outline-ring active:translate-y-0 disabled:pointer-events-none disabled:opacity-60"

/* Filled flame-amber companion to BTN_PRIMARY — same shape and motion,
   a clearly-a-button secondary action (e.g. Stock's "Adjust stock"). */
export const BTN_SECONDARY =
  "inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#e9a13b] px-4 text-sm font-semibold text-[#221a08] shadow-[0_10px_24px_-10px_rgb(233_161_59/0.7)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#d98f24] hover:shadow-[0_16px_30px_-10px_rgb(233_161_59/0.75)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:translate-y-0 disabled:pointer-events-none disabled:opacity-60 dark:bg-amber-500 dark:text-[#221a08] dark:hover:bg-amber-400"

/* Filled danger-red companion to BTN_PRIMARY — same shape and motion,
   for destructive actions (e.g. Products' "Delete"). */
export const BTN_DANGER =
  "inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#b3271e] px-4 text-sm font-semibold text-white shadow-[0_10px_24px_-10px_rgb(179_39_30/0.65)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#9c211a] hover:shadow-[0_16px_30px_-10px_rgb(179_39_30/0.7)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:translate-y-0 disabled:pointer-events-none disabled:opacity-60"

export const INPUT_CLASS =
  "flex h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"

export const SELECT_CLASS =
  "flex h-11 w-full appearance-none rounded-xl border border-input bg-background px-3.5 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"

/**
 * "beximco" → "Beximco · 12 kg" — the dealer's own words for a product.
 * Accessories have no brand/size; their own name is the label.
 */
export function productLabel(product: Product, lang?: Lang): string {
  if (product.kind === "accessory") {
    return (lang === "bn" ? product.nameBn || product.nameEn : product.nameEn || product.nameBn) ?? "—"
  }
  const brand = product.brand
    ? product.brand.charAt(0).toUpperCase() + product.brand.slice(1)
    : (product.brand ?? "—")
  return `${brand} · ${product.cylinderSizeKg} kg`
}

/** One sale line in the dealer's words — cylinder or accessory. */
export function saleItemLabel(item: SaleItem): string {
  if (item.kind === "accessory") return item.name ?? "—"
  const brand = item.brand
    ? item.brand.charAt(0).toUpperCase() + item.brand.slice(1)
    : (item.brand ?? "—")
  return `${brand} ${item.cylinderSizeKg}kg`
}

export function formatDate(iso: string | undefined, lang: Lang): string {
  if (!iso) return "—"
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return "—"
  return new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Dhaka",
  }).format(date)
}

/** Today's date as a yyyy-mm-dd value for date inputs (Asia/Dhaka). */
export function todayInputValue(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Asia/Dhaka",
  }).formatToParts(new Date())
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ""
  return `${get("year")}-${get("month")}-${get("day")}`
}

/** Current month as a yyyy-mm value for month inputs (Asia/Dhaka). */
export function currentMonthValue(): string {
  return todayInputValue().slice(0, 7)
}

/**
 * Load → ready / error state for module pages, mirroring the overview's
 * honesty rule: data renders only from a successful response.
 */
export function useApiData<T>(
  loader: (signal: AbortSignal) => Promise<T>,
  deps: React.DependencyList
) {
  const [data, setData] = React.useState<T | null>(null)
  const [error, setError] = React.useState(false)
  const [tick, setTick] = React.useState(0)

  React.useEffect(() => {
    const controller = new AbortController()
    setError(false)
    loader(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setData(result)
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true)
      })
    return () => controller.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick])

  const reload = React.useCallback(() => setTick((n) => n + 1), [])
  return { data, error, loading: data === null && !error, reload }
}

export function PageHeader({
  title,
  sub,
  action,
}: {
  title: string
  sub: string
  action?: React.ReactNode
}) {
  return (
    <div className="ghd-rise flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-[32px] leading-tight font-black tracking-tight [font-family:var(--font-display)]">
          {title}
        </h1>
        <p className="mt-1 max-w-xl text-muted-foreground">{sub}</p>
      </div>
      {action}
    </div>
  )
}

export function SkeletonRows({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true">
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          className={cn("rounded-2xl border border-border/70 bg-card p-5", CARD_SHADOW)}
        >
          <div className="flex items-center justify-between gap-4">
            <div className="ghd-shimmer h-4 w-40 rounded bg-muted/70" />
            <div className="ghd-shimmer h-4 w-20 rounded bg-muted/70" />
          </div>
          <div className="ghd-shimmer mt-3 h-3 w-2/3 rounded bg-muted/70" />
        </div>
      ))}
    </div>
  )
}

export function ErrorState({ onRetry }: { onRetry: () => void }) {
  const { t } = useDashboardLanguage()
  return (
    <div
      className={cn(
        "ghd-rise rounded-3xl border border-border/70 bg-card px-6 py-12 text-center",
        CARD_SHADOW
      )}
    >
      <span className="mx-auto inline-flex rounded-2xl bg-[#b3271e]/10 p-3 text-[#b3271e] dark:bg-red-400/10 dark:text-red-400">
        <AlertTriangle className="h-6 w-6" aria-hidden="true" />
      </span>
      <p className="mx-auto mt-4 max-w-sm text-sm leading-relaxed text-muted-foreground">
        {t.common.loadFailed}
      </p>
      <button type="button" onClick={onRetry} className={cn(BTN_PRIMARY, "mt-6")}>
        {t.common.retry}
      </button>
    </div>
  )
}

/**
 * Slim amber notice for partial loads: some parallel fetches succeeded
 * and are on screen, others failed. The page stays usable; retry reloads
 * everything. Used instead of replacing a working page with ErrorState.
 */
export function PartialNotice({ onRetry }: { onRetry: () => void }) {
  const { t } = useDashboardLanguage()
  return (
    <div
      className="ghd-rise flex flex-wrap items-center gap-3 rounded-2xl border border-[#e9a13b]/40 bg-[#e9a13b]/10 px-4 py-3"
      role="status"
    >
      <span className="inline-flex shrink-0 rounded-lg bg-[#e9a13b]/15 p-1.5 text-[#9a6a14] dark:text-amber-300">
        <AlertTriangle className="h-4 w-4" aria-hidden="true" />
      </span>
      <p className="min-w-0 flex-1 text-sm leading-relaxed text-foreground/85">
        {t.common.partialLoadFailed}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="shrink-0 text-sm font-bold text-[#175c3a] hover:underline dark:text-green-300"
      >
        {t.common.retry}
      </button>
    </div>
  )
}

export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
}: {
  icon: React.ComponentType<{ className?: string }>
  title: string
  body: string
  action?: React.ReactNode
}) {
  return (
    <div
      className={cn(
        "ghd-rise rounded-3xl border border-dashed border-border bg-card/60 px-6 py-12 text-center",
        CARD_SHADOW
      )}
    >
      <span className="mx-auto inline-flex rounded-2xl bg-[#175c3a]/10 p-3 text-[#175c3a] dark:bg-green-400/10 dark:text-green-400">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </span>
      <h2 className="mt-4 text-lg font-bold tracking-tight">{title}</h2>
      <p className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-muted-foreground">{body}</p>
      {action && <div className="mt-6 flex justify-center">{action}</div>}
    </div>
  )
}

/**
 * Stack of currently-open sheets, in mount order. Escape closes only
 * the topmost sheet, so a sheet opened over another form (e.g. adding
 * a supplier from inside the purchase form) dismisses alone and the
 * form underneath keeps its half-typed state.
 */
const sheetStack: Array<object> = []

/**
 * Slide-over form sheet — right side on desktop, full-width on a phone.
 * One pattern for every create/edit form in the modules. `elevated`
 * lifts the sheet one layer up (z-[100]) so it can open OVER another
 * sheet without closing it.
 */
export function Sheet({
  open,
  title,
  onClose,
  elevated = false,
  children,
}: {
  open: boolean
  title: string
  onClose: () => void
  elevated?: boolean
  children: React.ReactNode
}) {
  const { t } = useDashboardLanguage()
  const stackTokenRef = React.useRef<object>({})
  React.useEffect(() => {
    if (!open) return
    const token = stackTokenRef.current
    sheetStack.push(token)
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && sheetStack[sheetStack.length - 1] === token) onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => {
      window.removeEventListener("keydown", onKey)
      const index = sheetStack.indexOf(token)
      if (index >= 0) sheetStack.splice(index, 1)
    }
  }, [open, onClose])

  if (!open) return null
  return (
    <div
      className={cn("fixed inset-0", elevated ? "z-[100]" : "z-[90]")}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" onClick={onClose} aria-hidden="true" />
      <div className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-background shadow-2xl">
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-5">
          <h2 className="truncate text-lg font-bold tracking-tight [font-family:var(--font-display)]">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">{children}</div>
      </div>
    </div>
  )
}

export function Field({
  label,
  children,
  hint,
}: {
  label: string
  children: React.ReactNode
  hint?: string
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-semibold text-foreground/85">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs leading-relaxed text-muted-foreground">{hint}</span>}
    </label>
  )
}

const STATUS_STYLES: Record<string, string> = {
  paid: "bg-[#175c3a]/12 text-[#175c3a] ring-[#175c3a]/20 dark:bg-green-400/10 dark:text-green-300 dark:ring-green-400/20",
  posted: "bg-[#175c3a]/12 text-[#175c3a] ring-[#175c3a]/20 dark:bg-green-400/10 dark:text-green-300 dark:ring-green-400/20",
  active: "bg-[#175c3a]/12 text-[#175c3a] ring-[#175c3a]/20 dark:bg-green-400/10 dark:text-green-300 dark:ring-green-400/20",
  received: "bg-[#175c3a]/12 text-[#175c3a] ring-[#175c3a]/20 dark:bg-green-400/10 dark:text-green-300 dark:ring-green-400/20",
  unpaid: "bg-[#b3271e]/10 text-[#b3271e] ring-[#b3271e]/20 dark:bg-red-400/10 dark:text-red-300 dark:ring-red-400/20",
  voided: "bg-muted text-muted-foreground ring-border",
  cancelled: "bg-muted text-muted-foreground ring-border",
  inactive: "bg-muted text-muted-foreground ring-border",
  suspended: "bg-muted text-muted-foreground ring-border",
  partially_paid: "bg-[#e9a13b]/15 text-[#9a6a14] ring-[#e9a13b]/30 dark:bg-amber-300/10 dark:text-amber-300 dark:ring-amber-300/25",
  partially_received: "bg-[#e9a13b]/15 text-[#9a6a14] ring-[#e9a13b]/30 dark:bg-amber-300/10 dark:text-amber-300 dark:ring-amber-300/25",
  dispatched: "bg-[#e9a13b]/15 text-[#9a6a14] ring-[#e9a13b]/30 dark:bg-amber-300/10 dark:text-amber-300 dark:ring-amber-300/25",
  pending: "bg-[#e9a13b]/15 text-[#9a6a14] ring-[#e9a13b]/30 dark:bg-amber-300/10 dark:text-amber-300 dark:ring-amber-300/25",
  approved: "bg-[#175c3a]/12 text-[#175c3a] ring-[#175c3a]/20 dark:bg-green-400/10 dark:text-green-300 dark:ring-green-400/20",
  completed: "bg-[#175c3a]/12 text-[#175c3a] ring-[#175c3a]/20 dark:bg-green-400/10 dark:text-green-300 dark:ring-green-400/20",
  rejected: "bg-[#b3271e]/10 text-[#b3271e] ring-[#b3271e]/20 dark:bg-red-400/10 dark:text-red-300 dark:ring-red-400/20",
  failed: "bg-[#b3271e]/10 text-[#b3271e] ring-[#b3271e]/20 dark:bg-red-400/10 dark:text-red-300 dark:ring-red-400/20",
}

export function StatusBadge({ status }: { status: string }) {
  const { t } = useDashboardLanguage()
  const label =
    (t.common.statuses as Record<string, string>)[status] ?? status.replace(/_/g, " ")
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ring-inset",
        STATUS_STYLES[status] ?? "bg-muted text-muted-foreground ring-border"
      )}
    >
      {label}
    </span>
  )
}

/**
 * Amount + method payment form shared by sale payments (customers,
 * sales) and purchase payments. The parent owns the API call + toast;
 * this owns taka→poisha conversion and validation.
 */
export function PaymentForm({
  maxPoisha,
  onSubmit,
  submitLabel,
}: {
  maxPoisha: number
  onSubmit: (amountPoisha: number, method: PaymentMethod) => Promise<void>
  submitLabel: string
}) {
  const { lang, t } = useDashboardLanguage()
  const [amount, setAmount] = React.useState(() => poishaToTakaInput(maxPoisha))
  const [method, setMethod] = React.useState<PaymentMethod>("cash")
  const [busy, setBusy] = React.useState(false)
  const [invalid, setInvalid] = React.useState(false)

  React.useEffect(() => {
    setAmount(poishaToTakaInput(maxPoisha))
  }, [maxPoisha])

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const poisha = takaToPoisha(amount)
    if (poisha === null || poisha <= 0 || poisha > maxPoisha) {
      setInvalid(true)
      return
    }
    setInvalid(false)
    setBusy(true)
    try {
      await onSubmit(poisha, method)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Field label={t.common.amount}>
          <input
            className={INPUT_CLASS}
            inputMode="decimal"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            aria-invalid={invalid}
          />
        </Field>
        <Field label={t.common.method}>
          <select
            className={SELECT_CLASS}
            value={method}
            onChange={(event) => setMethod(event.target.value as PaymentMethod)}
          >
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {t.common.methods[m]}
              </option>
            ))}
          </select>
        </Field>
      </div>
      {invalid && (
        <p className="text-xs font-semibold text-[#b3271e] dark:text-red-300">
          {t.common.amountUpTo(formatTaka(maxPoisha, lang))}
        </p>
      )}
      <button type="submit" disabled={busy} className={cn(BTN_PRIMARY, "w-full")}>
        {busy ? t.common.saving : submitLabel}
      </button>
    </form>
  )
}

/** Red due pill / quiet green "no due" — used across money lists. */
export function DueBadge({ poisha }: { poisha: number }) {
  const { lang, t } = useDashboardLanguage()
  if (poisha <= 0) {
    return (
      <span className="inline-flex shrink-0 items-center rounded-full bg-[#175c3a]/12 px-2.5 py-1 text-[11px] font-bold text-[#175c3a] ring-1 ring-inset ring-[#175c3a]/20 dark:bg-green-400/10 dark:text-green-300 dark:ring-green-400/20">
        {t.common.noDue}
      </span>
    )
  }
  return (
    <span className="inline-flex shrink-0 items-center rounded-full bg-[#b3271e]/10 px-2.5 py-1 text-[11px] font-bold text-[#b3271e] ring-1 ring-inset ring-[#b3271e]/20 dark:bg-red-400/10 dark:text-red-300 dark:ring-red-400/20">
      {t.pages.customers.dueBadge(formatTaka(poisha, lang))}
    </span>
  )
}

/**
 * Shared prev/next pagination with an honest count: "Showing X of Y ·
 * Page P of Q". Renders nothing for a single page with no total to
 * report; when `total` is given it always shows, so a displayed list
 * never silently truncates. `showing` defaults to the total (callers
 * pass the on-screen count when it differs).
 */
export function Pagination({
  page,
  totalPages,
  total,
  showing,
  onPage,
  disabled,
}: {
  page: number
  totalPages: number
  total?: number
  showing?: number
  onPage: (page: number) => void
  disabled?: boolean
}) {
  const { lang, t } = useDashboardLanguage()
  const pages = Math.max(1, totalPages || 1)
  if (pages <= 1 && total === undefined) return null
  const current = Math.min(Math.max(1, page), pages)
  return (
    <nav
      className="flex flex-wrap items-center justify-between gap-3 pt-1"
      aria-label={t.common.pageOf(formatCount(current, lang), formatCount(pages, lang))}
    >
      <button
        type="button"
        disabled={disabled || current <= 1}
        onClick={() => onPage(current - 1)}
        className={cn(BTN_GHOST, "disabled:pointer-events-none disabled:opacity-50")}
      >
        {t.common.previous}
      </button>
      <span className="text-center text-sm font-semibold text-muted-foreground tabular-nums">
        {total !== undefined && (
          <>
            {t.common.showingOf(
              formatCount(showing ?? total, lang),
              formatCount(total, lang)
            )}
            {" · "}
          </>
        )}
        {t.common.pageOf(formatCount(current, lang), formatCount(pages, lang))}
      </span>
      <button
        type="button"
        disabled={disabled || current >= pages}
        onClick={() => onPage(current + 1)}
        className={cn(BTN_GHOST, "disabled:pointer-events-none disabled:opacity-50")}
      >
        {t.common.next}
      </button>
    </nav>
  )
}
