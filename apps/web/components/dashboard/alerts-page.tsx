"use client"

import * as React from "react"
import Link from "next/link"
import {
  Bell,
  CalendarRange,
  ClipboardList,
  HandCoins,
  MessageCircle,
  Package,
  RefreshCw,
  TrendingDown,
  TrendingUp,
} from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"
import {
  fetchNotifications,
  formatCount,
  formatTaka,
  markAllNotificationsRead,
  markNotificationRead,
  runAutomationsNow,
  type AutomationNotification,
  type AutomationNotificationType,
} from "@/lib/api"
import { useToast } from "@/components/toast"
import { useDashboardLanguage, type Lang } from "./language"
import {
  BTN_GHOST,
  BTN_PRIMARY,
  CARD_SHADOW,
  EmptyState,
  ErrorState,
  PageHeader,
  SkeletonRows,
  formatDate,
} from "./ui-bits"

/**
 * Automation Center — every alert GasHisab creates on its own: low
 * stock warnings, due reminders (with a one-tap WhatsApp button) and
 * the daily / monthly auto reports. Everything happens on THIS page:
 * "Check now" runs the rules and refreshes the list in place, tapping
 * an unread card marks it read, and no action sends the dealer off to
 * another screen to finish a simple job.
 */

const PAGE_SIZE = 50

/** Icon + chip colours per alert type; an urgent level always wins red. */
const TYPE_META: Record<
  AutomationNotificationType,
  { Icon: typeof Package; chip: string }
> = {
  low_stock: {
    Icon: Package,
    chip: "bg-[#e9a13b]/15 text-[#9a6a14] dark:bg-amber-400/10 dark:text-amber-300",
  },
  due_reminder: {
    Icon: HandCoins,
    chip: "bg-[#e9a13b]/15 text-[#9a6a14] dark:bg-amber-400/10 dark:text-amber-300",
  },
  daily_report: {
    Icon: ClipboardList,
    chip: "bg-sky-500/10 text-sky-700 dark:bg-sky-400/10 dark:text-sky-300",
  },
  monthly_report: {
    Icon: CalendarRange,
    chip: "bg-[#175c3a]/10 text-[#175c3a] dark:bg-green-400/10 dark:text-green-300",
  },
}

const URGENT_CHIP = "bg-[#b3271e]/10 text-[#b3271e] dark:bg-red-400/10 dark:text-red-400"

/** "6 Dec 2026 · 9:41 PM" in the active language (Asia/Dhaka). */
function formatDateTime(iso: string, lang: Lang): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return formatDate(iso, lang)
  const time = new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Dhaka",
  }).format(date)
  return `${formatDate(iso, lang)} · ${time}`
}

/** Signed percent with local digits, e.g. +১২.৫% in Bangla mode. */
function formatPct(pct: number, lang: Lang): string {
  if (!Number.isFinite(pct)) return "—"
  const text = pct.toLocaleString(lang === "bn" ? "bn-BD" : "en-IN", {
    maximumFractionDigits: 2,
  })
  return `${pct > 0 ? "+" : ""}${text}%`
}

/**
 * Server text made safe for the dealer: the literal words
 * "undefined"/"null" (a missing brand/size on the server used to
 * arrive as "undefined undefinedkg") are stripped, spacing and
 * dangling separators cleaned. Returns "" when nothing real is left,
 * so the caller can fall back to a proper label.
 */
function cleanText(value: unknown, replacement = ""): string {
  if (typeof value !== "string") return ""
  return value
    // Old stored alerts can carry a broken label like "undefinedkg"
    // (no word boundary before "kg") — strip the whole token, or swap
    // in the real product name when the caller knows it.
    .replace(/\b(?:undefined|null)(?:\s+(?:undefined|null))?\s*kg\b/gi, replacement)
    .replace(/\b(?:undefined|null)\b/gi, replacement)
    .replace(/\s+/g, " ")
    .replace(/\s+([·.,:;])/g, "$1")
    .replace(/^[\s·,:;-]+/, "")
    .replace(/[\s·,:;-]+$/, "")
    .trim()
}

/** Product name from the alert payload, whichever shape it arrives
 * in: a ready name, brand + size, or an accessory's own name. */
function alertProductName(data: Record<string, unknown>): string {
  const direct =
    cleanText(data.productName) || cleanText(data.nameBn) || cleanText(data.nameEn) || cleanText(data.name)
  if (direct) return direct
  const brand = cleanText(data.brand)
  const size =
    typeof data.cylinderSizeKg === "number" && Number.isFinite(data.cylinderSizeKg) && data.cylinderSizeKg > 0
      ? `${data.cylinderSizeKg} kg`
      : ""
  const brandLabel = brand ? brand.charAt(0).toUpperCase() + brand.slice(1) : ""
  return [brandLabel, size].filter(Boolean).join(" · ")
}

export function AlertsPage() {
  const { lang, t } = useDashboardLanguage()
  const toast = useToast()
  const [items, setItems] = React.useState<AutomationNotification[] | null>(null)
  const [error, setError] = React.useState(false)
  const [page, setPage] = React.useState(1)
  const [totalPages, setTotalPages] = React.useState(1)
  const [running, setRunning] = React.useState(false)
  const [loadingMore, setLoadingMore] = React.useState(false)
  const [tick, setTick] = React.useState(0)

  // First page load (and every retry / post-run refresh via `tick`).
  React.useEffect(() => {
    const controller = new AbortController()
    setError(false)
    fetchNotifications({ page: 1, limit: PAGE_SIZE, signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return
        setItems(Array.isArray(data.notifications) ? data.notifications : [])
        // Checking the alerts page = read: clear the bell badge on the
        // server. Local cards keep their "New" badge for this visit so
        // the dealer still sees what just came in.
        if ((data.unreadCount ?? 0) > 0) markAllNotificationsRead().catch(() => {})
        setPage(Math.max(1, data.page ?? 1))
        setTotalPages(Math.max(1, data.totalPages ?? 1))
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true)
      })
    return () => controller.abort()
  }, [tick])

  const reload = React.useCallback(() => {
    setItems(null)
    setTick((n) => n + 1)
  }, [])

  const loadMore = React.useCallback(async () => {
    if (loadingMore || page >= totalPages) return
    setLoadingMore(true)
    try {
      const data = await fetchNotifications({ page: page + 1, limit: PAGE_SIZE })
      setItems((prev) => [...(prev ?? []), ...(data.notifications ?? [])])
      setPage(Math.max(1, data.page ?? page + 1))
      setTotalPages(Math.max(1, data.totalPages ?? 1))
    } catch {
      toast.error(t.alerts.checkFailed)
    } finally {
      setLoadingMore(false)
    }
  }, [loadingMore, page, totalPages, toast, t])

  // Mark read is optimistic: the card calms down at once, and a failed
  // request quietly restores the unread state (the next load agrees).
  const handleMarkRead = React.useCallback(
    (item: AutomationNotification) => {
      if (item.isRead) return
      setItems((prev) =>
        prev?.map((n) => (n._id === item._id ? { ...n, isRead: true } : n)) ?? prev
      )
      markNotificationRead(item._id).catch(() => {
        setItems((prev) =>
          prev?.map((n) => (n._id === item._id ? { ...n, isRead: false } : n)) ?? prev
        )
      })
    },
    []
  )

  const handleCheckNow = React.useCallback(async () => {
    if (running) return
    setRunning(true)
    try {
      const counts = await runAutomationsNow()
      if (counts.total > 0) {
        toast.success(
          lang === "bn"
            ? `হয়ে গেছে — ${formatCount(counts.total, lang)}টি নতুন সতর্কতা পাওয়া গেছে।`
            : `Done — ${formatCount(counts.total, lang)} new ${counts.total === 1 ? "alert" : "alerts"} found.`
        )
      } else {
        toast.info(t.alerts.checkNone)
      }
      reload()
    } catch {
      toast.error(t.alerts.checkFailed)
    } finally {
      setRunning(false)
    }
  }, [running, toast, t, lang, reload])

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.alerts.heading}
        sub={t.alerts.sub}
        action={
          <div className="flex flex-wrap gap-2">
          {items?.some((i) => !i.isRead) && (
            <button
              type="button"
              onClick={() => {
                setItems((prev) => prev?.map((n) => ({ ...n, isRead: true })) ?? prev)
                markAllNotificationsRead().catch(() => {})
              }}
              className={BTN_GHOST}
            >
              {t.alerts.markAllRead}
            </button>
          )}
          <button
            type="button"
            onClick={handleCheckNow}
            disabled={running}
            className={BTN_PRIMARY}
          >
            <RefreshCw
              className={cn("h-4 w-4", running && "animate-spin")}
              aria-hidden="true"
            />
            {running ? t.alerts.checking : t.alerts.checkNow}
          </button>
          </div>
        }
      />

      {error ? (
        <ErrorState onRetry={reload} />
      ) : items === null ? (
        <SkeletonRows rows={4} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={t.alerts.emptyTitle}
          body={t.alerts.emptyBody}
          action={
            <button
              type="button"
              onClick={handleCheckNow}
              disabled={running}
              className={BTN_PRIMARY}
            >
              <RefreshCw
                className={cn("h-4 w-4", running && "animate-spin")}
                aria-hidden="true"
              />
              {running ? t.alerts.checking : t.alerts.checkNow}
            </button>
          }
        />
      ) : (
        <>
          <div className="space-y-3">
            {items.map((item) => (
              <AlertCard
                key={item._id}
                item={item}
                onMarkRead={handleMarkRead}
              />
            ))}
          </div>
          {page < totalPages && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={loadMore}
                disabled={loadingMore}
                className={BTN_GHOST}
              >
                {loadingMore ? t.alerts.checking : t.alerts.loadMore}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}

function AlertCard({
  item,
  onMarkRead,
}: {
  item: AutomationNotification
  onMarkRead: (item: AutomationNotification) => void
}) {
  const { lang, t } = useDashboardLanguage()
  const meta = TYPE_META[item.type] ?? TYPE_META.daily_report
  const { Icon } = meta
  const chip = item.level === "urgent" ? URGENT_CHIP : meta.chip
  const data = item.data ?? {}
  const isReport = item.type === "daily_report" || item.type === "monthly_report"
  // Never show "undefined" — clean the server text, and for low stock
  // rebuild the product name from the payload when it provides one.
  const dataRecord = data as Record<string, unknown>
  const productName = item.type === "low_stock" ? alertProductName(dataRecord) : ""
  const title = cleanText(item.title, productName) || productName || t.alerts.types[item.type]
  const body = cleanText(item.body, productName)
  const customerName = cleanText(dataRecord.customerName)

  // Report summary rows — only the numbers the backend actually sent.
  const summaryRows: Array<{ label: string; value: string }> = []
  if (isReport) {
    if (typeof data.saleTotalPoisha === "number")
      summaryRows.push({ label: t.alerts.sales, value: formatTaka(data.saleTotalPoisha, lang) })
    if (typeof data.cashCollectedPoisha === "number")
      summaryRows.push({ label: t.alerts.collected, value: formatTaka(data.cashCollectedPoisha, lang) })
    if (typeof data.newDuePoisha === "number")
      summaryRows.push({ label: t.alerts.newDue, value: formatTaka(data.newDuePoisha, lang) })
    if (typeof data.expenseTotalPoisha === "number")
      summaryRows.push({ label: t.alerts.expenses, value: formatTaka(data.expenseTotalPoisha, lang) })
    if (typeof data.estimatedProfitPoisha === "number")
      summaryRows.push({ label: t.alerts.profit, value: formatTaka(data.estimatedProfitPoisha, lang) })
    if (typeof data.salesCount === "number")
      summaryRows.push({ label: t.alerts.salesCount, value: formatCount(data.salesCount, lang) })
    // Separated counts when the server sends them — accessories are
    // never labelled as cylinders.
    const cylinderSold =
      typeof dataRecord.cylinderQuantitySold === "number"
        ? dataRecord.cylinderQuantitySold
        : typeof dataRecord.cylindersSold === "number"
          ? dataRecord.cylindersSold
          : null
    const accessorySold =
      typeof dataRecord.accessoryQuantitySold === "number"
        ? dataRecord.accessoryQuantitySold
        : typeof dataRecord.accessoriesSold === "number"
          ? dataRecord.accessoriesSold
          : null
    if (item.type === "monthly_report" && cylinderSold !== null) {
      summaryRows.push({ label: t.alerts.cylindersSold, value: formatCount(cylinderSold, lang) })
      if (accessorySold !== null && accessorySold > 0) {
        summaryRows.push({
          label: lang === "bn" ? "অন্য জিনিস বিক্রি" : "Other items sold",
          value: formatCount(accessorySold, lang),
        })
      }
    } else if (item.type === "monthly_report" && typeof data.totalQuantitySold === "number") {
      summaryRows.push({ label: t.alerts.cylindersSold, value: formatCount(data.totalQuantitySold, lang) })
    }
  }

  const comparison = item.type === "monthly_report" ? data.comparison : undefined
  const changeRows: Array<{ label: string; pct: number }> = []
  if (comparison) {
    if (typeof comparison.saleChangePct === "number")
      changeRows.push({ label: t.alerts.sales, pct: comparison.saleChangePct })
    if (typeof comparison.profitChangePct === "number")
      changeRows.push({ label: t.alerts.profit, pct: comparison.profitChangePct })
  }

  return (
    <article
      onClick={() => onMarkRead(item)}
      className={cn(
        "ghd-rise rounded-2xl border bg-card p-4 sm:p-5",
        CARD_SHADOW,
        item.isRead
          ? "border-border/70"
          : "cursor-pointer border-[#175c3a]/35 ring-1 ring-[#175c3a]/15 dark:border-green-400/30 dark:ring-green-400/10"
      )}
    >
      <div className="flex items-start gap-3">
        <span className={cn("inline-flex shrink-0 rounded-xl p-2.5", chip)}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h2
              className={cn(
                "min-w-0 text-[15px] leading-snug",
                item.isRead ? "font-semibold" : "font-bold"
              )}
            >
              {title}
            </h2>
            {!item.isRead && (
              <span className="inline-flex items-center rounded-full bg-[#b3271e] px-2 py-0.5 text-[10px] font-black tracking-wide text-white uppercase">
                {t.alerts.newBadge}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs font-medium text-muted-foreground">
            {t.alerts.types[item.type]} · {formatDateTime(item.createdAt, lang)}
          </p>
          {body && <p className="mt-2 text-sm leading-relaxed text-foreground/85">{body}</p>}
          {item.type === "due_reminder" && customerName && (
            <p className="mt-2 text-sm font-semibold">{customerName}</p>
          )}

          {/* Due reminder facts — amount + age in the dealer's words. */}
          {item.type === "due_reminder" &&
            (typeof data.duePoisha === "number" || typeof data.ageDays === "number") && (
              <p className="mt-2 text-sm font-semibold">
                {typeof data.duePoisha === "number" && (
                  <span>
                    {t.alerts.dueAmount}: {formatTaka(data.duePoisha, lang)}
                  </span>
                )}
                {typeof data.duePoisha === "number" && typeof data.ageDays === "number" && (
                  <span aria-hidden="true"> · </span>
                )}
                {typeof data.ageDays === "number" && (
                  <span>
                    {lang === "bn"
                      ? `${formatCount(data.ageDays, lang)} দিনের বাকি`
                      : `${formatCount(data.ageDays, lang)} ${data.ageDays === 1 ? "day" : "days"} due`}
                  </span>
                )}
              </p>
            )}

          {/* Low stock fact — which product, and how many are left. */}
          {item.type === "low_stock" && (productName || typeof data.totalQty === "number") && (
            <p className="mt-2 text-sm font-semibold">
              {productName && <span>{productName}</span>}
              {productName && typeof data.totalQty === "number" && <span aria-hidden="true"> — </span>}
              {typeof data.totalQty === "number" && (
                <span>
                  {lang === "bn"
                    ? `মাত্র ${formatCount(data.totalQty, lang)}টি বাকি`
                    : `Only ${formatCount(data.totalQty, lang)} left`}
                </span>
              )}
            </p>
          )}

          {/* Report summary — the auto report's own numbers. */}
          {summaryRows.length > 0 && (
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 rounded-xl bg-muted/50 px-3.5 py-3 sm:grid-cols-3">
              {summaryRows.map((row) => (
                <div key={row.label}>
                  <dt className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                    {row.label}
                  </dt>
                  <dd className="mt-0.5 text-sm font-bold">{row.value}</dd>
                </div>
              ))}
            </dl>
          )}

          {/* Monthly comparison vs the month before. */}
          {changeRows.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              <span className="font-semibold text-muted-foreground">
                {t.alerts.vsLastMonth}:
              </span>
              {changeRows.map((row) => (
                <span key={row.label} className="inline-flex items-center gap-1 font-bold">
                  {row.pct >= 0 ? (
                    <TrendingUp className="h-4 w-4 text-[#175c3a] dark:text-green-300" aria-hidden="true" />
                  ) : (
                    <TrendingDown className="h-4 w-4 text-[#b3271e] dark:text-red-300" aria-hidden="true" />
                  )}
                  {row.label} {formatPct(row.pct, lang)}
                </span>
              ))}
            </div>
          )}

          {/* Actions — each finishes right here on this page. */}
          {item.type === "due_reminder" && data.waLink && (
            <div className="mt-3.5">
              <a
                href={data.waLink}
                target="_blank"
                rel="noreferrer"
                onClick={(event) => {
                  event.stopPropagation()
                  onMarkRead(item)
                }}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#25d366] px-4 text-sm font-bold text-[#053418] shadow-[0_10px_24px_-10px_rgb(37_211_102/0.7)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#3bdc78] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:translate-y-0"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                {t.alerts.whatsapp}
              </a>
            </div>
          )}
          {item.type === "low_stock" && (
            <div className="mt-3.5">
              <Link
                href="/dashboard/stock"
                onClick={(event) => event.stopPropagation()}
                className={BTN_GHOST}
              >
                <Package className="h-4 w-4" aria-hidden="true" />
                {t.alerts.openStock}
              </Link>
            </div>
          )}
        </div>
      </div>
    </article>
  )
}
