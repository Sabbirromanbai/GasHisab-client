"use client"

import * as React from "react"
import Link from "next/link"
import {
  ArrowRight,
  Banknote,
  Check,
  Clock3,
  HandCoins,
  Info,
  Package,
  Plus,
  RefreshCw,
  Repeat,
  TriangleAlert,
  Truck,
  Users,
  Wallet,
} from "lucide-react"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Avatar } from "@/components/ui/avatar"
import { cn } from "@workspace/ui/lib/utils"
import {
  emptySalesTrend,
  fetchBusinesses,
  fetchDashboard,
  fetchLowStock,
  fetchProducts,
  fetchSales,
  fetchSalesTrend,
  formatCount,
  formatTaka,
  type DashboardData,
  type LowStockItem,
  type Sale,
  type SalesTrendPoint,
} from "@/lib/api"
import { CylinderMark, RefillRouteLine } from "@/components/landing/cylinder-art"
import { useSession } from "@/lib/auth-client"
import { useToast } from "@/components/toast"
import { MoneySplitCard, SalesTrendCard } from "./charts"
import { SubscriptionCelebration } from "./celebration"
import { useDashboardLanguage, type Lang } from "./language"

/**
 * Dashboard overview — wired to the real Step 9 backend contract
 * (GET /api/reports/dashboard via lib/api.ts).
 *
 * Honesty rule: numbers render ONLY from a successful API response. While
 * loading, shimmering skeletons mirror the real layout. If the backend is
 * unreachable (e.g. the public landing deployment, where no backend is
 * hosted yet), a designed empty state says so plainly — no demo figures
 * are ever dressed up as real data.
 */

type LoadState =
  | { status: "loading" }
  | { status: "ready"; data: DashboardData }
  | { status: "unavailable" }

function useDashboard(reloadTick: number) {
  const [state, setState] = React.useState<LoadState>({ status: "loading" })

  React.useEffect(() => {
    const controller = new AbortController()
    setState({ status: "loading" })
    fetchDashboard(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setState({ status: "ready", data })
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: "unavailable" })
      })
    return () => controller.abort()
  }, [reloadTick])

  return state
}

/**
 * Sales trend for the chart. Kept independent of the dashboard load: while
 * pending the chart shows its own shimmer, and on ANY failure it degrades
 * silently to the honest zero series (flat baseline + note) instead of
 * taking the whole page down. Previous points stay on screen during a
 * refresh so the chart never flashes empty.
 */
function useSalesTrend(reloadTick: number) {
  const [points, setPoints] = React.useState<SalesTrendPoint[] | null>(null)

  React.useEffect(() => {
    const controller = new AbortController()
    fetchSalesTrend(14, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setPoints(data)
      })
      .catch(() => {
        if (!controller.signal.aborted) setPoints(emptySalesTrend(14))
      })
    return () => controller.abort()
  }, [reloadTick])

  return points
}

function todayLabel(lang: Lang) {
  return new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Asia/Dhaka",
  }).format(new Date())
}

/**
 * Ease a number toward its real value once data lands (and again on
 * refresh). Pure text updates — no layout motion — and reduced-motion
 * users get the final figure instantly.
 */
function useAnimatedNumber(value: number, durationMs = 950): number {
  const [display, setDisplay] = React.useState(0)
  const fromRef = React.useRef(0)

  React.useEffect(() => {
    const from = fromRef.current
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || from === value) {
      fromRef.current = value
      setDisplay(value)
      return
    }
    let frame = 0
    const start = performance.now()
    const tick = (now: number) => {
      const progress = Math.min((now - start) / durationMs, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      const current = from + (value - from) * eased
      fromRef.current = current
      setDisplay(current)
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value, durationMs])

  return display
}

/**
 * Money renders the REAL figure immediately — no count-up. Animating
 * taka showed fake intermediate amounts (and decimals) that a dealer
 * could read as his actual balance. Counts below still ease; money
 * never does. (Name kept so call sites stay unchanged.)
 */
function AnimatedTaka({ poisha }: { poisha: number }) {
  const { lang } = useDashboardLanguage()
  return <>{formatTaka(poisha, lang)}</>
}

/** English singular/plural without a library: plural(1,"sale") → "1 sale". */
function pluralEn(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`
}

function AnimatedCount({ value }: { value: number }) {
  const animated = useAnimatedNumber(value)
  const { lang } = useDashboardLanguage()
  return <>{formatCount(Math.round(animated), lang)}</>
}

const CARD_SHADOW =
  "shadow-[0_18px_44px_-20px_rgb(124_58_237/0.45),inset_0_1px_0_rgb(255_255_255/0.55)] dark:shadow-[0_22px_54px_-22px_rgb(0_0_0/0.8),0_0_28px_-12px_rgb(168_85_247/0.55),inset_0_1px_0_rgb(255_255_255/0.16)]"
const CARD_SHADOW_HOVER =
  "hover:shadow-[0_24px_54px_-20px_rgb(124_58_237/0.55),inset_0_1px_0_rgb(255_255_255/0.6)] dark:hover:shadow-[0_26px_60px_-22px_rgb(0_0_0/0.85),0_0_36px_-10px_rgb(16_185_129/0.45),inset_0_1px_0_rgb(255_255_255/0.2)]"
const GLASS_CARD =
  "border-violet-300/50 bg-[linear-gradient(160deg,rgb(255_255_255/0.92),rgb(245_243_255/0.72))] backdrop-blur-xl dark:border-white/15 dark:bg-[linear-gradient(160deg,rgb(255_255_255/0.11),rgb(255_255_255/0.035))]"

function KpiCard({
  title,
  rawValue,
  format,
  sub,
  icon: Icon,
  accent,
  barClass,
  delay,
}: {
  title: string
  rawValue: number
  format: "taka" | "count"
  sub: string
  icon: React.ComponentType<{ className?: string }>
  accent: string
  barClass: string
  delay: number
}) {
  return (
    <div className="ghd-rise" style={{ animationDelay: `${delay}ms` }}>
      <Card
        className={cn(
          "group relative h-full overflow-hidden rounded-[22px] transition-all duration-300 hover:-translate-y-1",
          GLASS_CARD,
          CARD_SHADOW,
          CARD_SHADOW_HOVER
        )}
      >
        {/* Brand accent rule across the top edge */}
        <span className={cn("absolute inset-x-0 top-0 h-[3px]", barClass)} aria-hidden="true" />
        <CardHeader className="flex flex-row items-center justify-between space-y-0 px-5 pt-5 pb-2">
          <CardTitle className="text-[13px] font-semibold tracking-wide text-muted-foreground">
            {title}
          </CardTitle>
          <span
            className={cn(
              "inline-flex rounded-[14px] p-2.5 text-white shadow-lg transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3",
              accent
            )}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
        </CardHeader>
        <CardContent className="px-5 pb-5">
          <div className="text-[32px] leading-none font-black tracking-tight tabular-nums">
            {format === "taka" ? <AnimatedTaka poisha={rawValue} /> : <AnimatedCount value={rawValue} />}
          </div>
          <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">{sub}</p>
        </CardContent>
      </Card>
    </div>
  )
}

function SkeletonBlock({ className }: { className?: string }) {
  return <div className={cn("ghd-shimmer rounded-lg bg-muted/70", className)} aria-hidden="true" />
}

function Skeleton() {
  const { t } = useDashboardLanguage()
  return (
    <div className="space-y-6" aria-busy="true" aria-label={t.overview.loadingAria}>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className={cn("rounded-2xl border border-border/70 bg-card p-5", CARD_SHADOW)}
            style={{ animationDelay: `${i * 90}ms` }}
          >
            <div className="flex items-center justify-between">
              <SkeletonBlock className="h-3.5 w-24" />
              <SkeletonBlock className="size-8 rounded-xl" />
            </div>
            <SkeletonBlock className="mt-4 h-8 w-32" />
            <SkeletonBlock className="mt-3 h-3 w-full" />
            <SkeletonBlock className="mt-1.5 h-3 w-2/3" />
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-7">
        <div className={cn("rounded-2xl border border-border/70 bg-card p-6 lg:col-span-4", CARD_SHADOW)}>
          <SkeletonBlock className="h-5 w-44" />
          <div className="mt-6 space-y-5">
            {[0, 1, 2, 3].map((i) => (
              <div key={i}>
                <div className="flex justify-between">
                  <SkeletonBlock className="h-3.5 w-16" />
                  <SkeletonBlock className="h-3.5 w-8" />
                </div>
                <SkeletonBlock className="mt-2 h-2.5 w-full rounded-full" />
              </div>
            ))}
          </div>
          <SkeletonBlock className="mt-6 h-14 w-full rounded-2xl" />
        </div>
        <div className={cn("rounded-2xl border border-border/70 bg-card p-6 lg:col-span-3", CARD_SHADOW)}>
          <SkeletonBlock className="h-5 w-36" />
          <div className="mt-6 space-y-3">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center justify-between">
                <SkeletonBlock className="h-4 w-32" />
                <SkeletonBlock className="h-4 w-16" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

function UnavailableState({ onRetry }: { onRetry: () => void }) {
  const { t } = useDashboardLanguage()
  return (
    <div
      className={cn(
        "ghd-rise relative overflow-hidden rounded-3xl border border-border/70 bg-card px-6 py-14 text-center sm:px-12",
        CARD_SHADOW
      )}
    >
      {/* Faint cylinder pattern, echoing the sidebar texture */}
      <div
        className="ghd-sidebar-texture pointer-events-none absolute inset-0 opacity-60 invert-[0.92] dark:invert-0 dark:opacity-40"
        aria-hidden="true"
      />
      <div className="relative">
        <div className="ghd-float mx-auto w-fit">
          <CylinderMark className="h-28 w-[4.7rem] drop-shadow-[0_14px_18px_rgb(179_39_30/0.28)]" />
        </div>
        <RefillRouteLine className="mx-auto mt-6 w-56 max-w-full text-[#175c3a]/60 dark:text-green-400/50" />
        <h2 className="mt-6 text-2xl font-black tracking-tight [font-family:var(--font-display)]">
          {t.overview.unavailable.heading}
        </h2>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">
          {t.overview.unavailable.body}
        </p>
        <ul className="mt-6 flex flex-wrap items-center justify-center gap-2" aria-label={t.overview.unavailable.chipsAria}>
          {t.overview.unavailable.chips.map((item) => (
            <li
              key={item}
              className="rounded-full border border-border bg-background/70 px-3.5 py-1.5 text-xs font-semibold text-foreground/80"
            >
              {item}
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={onRetry}
          className="group mt-8 inline-flex h-11 items-center gap-2 rounded-full bg-[#175c3a] px-6 text-sm font-semibold text-white shadow-[0_10px_24px_-10px_rgb(23_92_58/0.65)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#12492e] hover:shadow-[0_16px_30px_-10px_rgb(23_92_58/0.7)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:translate-y-0 dark:bg-green-700 dark:hover:bg-green-600"
        >
          <RefreshCw className="ghd-retry-icon size-4" aria-hidden="true" />
          {t.overview.unavailable.retry}
        </button>
      </div>
    </div>
  )
}

const STOCK_BUCKETS = [
  { key: "fullQty", labelKey: "full", bar: "bg-gradient-to-r from-emerald-500 to-green-400", text: "text-emerald-700 dark:text-emerald-300", anim: "ghd-bar" },
  { key: "emptyQty", labelKey: "empty", bar: "bg-gradient-to-r from-amber-500 to-yellow-400", text: "text-amber-700 dark:text-amber-300", anim: "ghd-bar-2" },
  { key: "damagedQty", labelKey: "damaged", bar: "bg-gradient-to-r from-rose-500 to-red-500", text: "text-rose-700 dark:text-rose-300", anim: "ghd-bar-3" },
  { key: "rejectedQty", labelKey: "rejected", bar: "bg-gradient-to-r from-violet-500 to-fuchsia-400", text: "text-violet-700 dark:text-violet-300", anim: "ghd-bar-4" },
] as const

function StockPanel({ data }: { data: DashboardData }) {
  const { lang, t } = useDashboardLanguage()
  // Bangla-first labels (i18n.ts is shared; these dealer words lead).
  const stockTitle = lang === "bn" ? t.overview.stock.title : "গোডাউন স্টক / Godown stock"
  const bucketLabel = (labelKey: string) =>
    labelKey === "empty"
      ? lang === "bn"
        ? "খালি বোতল"
        : "খালি বোতল / Empty bottles"
      : t.overview.stock[labelKey as "full" | "damaged" | "rejected"]
  const max = Math.max(1, ...STOCK_BUCKETS.map((b) => data.stock[b.key]), data.stock.newQty)
  return (
    <Card className={cn("h-full rounded-[22px]", GLASS_CARD, CARD_SHADOW)}>
      <CardHeader className="px-5 pt-5">
        <CardTitle className="flex items-center gap-2.5 text-base font-bold tracking-tight">
          <span className="inline-flex rounded-[14px] bg-gradient-to-br from-violet-500 to-violet-700 p-2.5 text-white shadow-[0_8px_20px_rgb(147_51_234/0.45)]">
            <Package className="h-4 w-4" aria-hidden="true" />
          </span>
          {stockTitle}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5 px-5 pb-5">
        {STOCK_BUCKETS.map((bucket) => (
          <div key={bucket.key}>
            <div className="flex items-baseline justify-between text-sm">
              <span className="font-bold text-foreground/85">{bucketLabel(bucket.labelKey)}</span>
              <span className={cn("text-[26px] leading-none font-black tabular-nums", bucket.text)}>
                <AnimatedCount value={data.stock[bucket.key]} />
              </span>
            </div>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-muted shadow-[inset_0_1px_2px_rgb(12_53_39/0.12)] dark:shadow-[inset_0_1px_2px_rgb(0_0_0/0.5)]">
              <div
                className={cn("h-full rounded-full", bucket.bar, bucket.anim)}
                style={{ width: `${Math.max(2, (data.stock[bucket.key] / max) * 100)}%` }}
              />
            </div>
          </div>
        ))}

        {/* New-cylinder stock is a different business — it gets its own panel,
            in the deep bottle green of the brand, never merged into the bars. */}
        <div className="relative overflow-hidden rounded-[20px] bg-[linear-gradient(135deg,#0ea5e9,#2563eb_55%,#7c3aed)] px-5 py-4 text-white shadow-[0_18px_36px_-16px_rgb(37_99_235/0.7)] ring-1 ring-white/25">
          <div className="relative flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <CylinderMark className="h-11 w-7 shrink-0" />
              <div>
                <p className="text-sm font-bold">{t.overview.stock.newTitle}</p>
                <p className="text-xs text-sky-100">{t.overview.stock.newSub}</p>
              </div>
            </div>
            <span className="text-[34px] leading-none font-black tabular-nums text-white drop-shadow">
              <AnimatedCount value={data.stock.newQty} />
            </span>
          </div>
        </div>

        <Link
          href="/dashboard/stock"
          className="group inline-flex items-center gap-1.5 text-sm font-bold text-violet-700 focus-visible:outline-2 focus-visible:outline-ring dark:text-violet-300"
        >
          {t.overview.stock.open}
          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
        </Link>
      </CardContent>
    </Card>
  )
}

function MoneyRow({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  value: number
  tone?: string
}) {
  return (
    <div className="-mx-3 flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 transition-colors duration-200 hover:bg-accent/70">
      <dt className="flex items-center gap-2.5 text-sm">
        <span className="inline-flex rounded-[10px] bg-gradient-to-br from-violet-500/15 to-emerald-500/15 p-1.5 text-violet-700 ring-1 ring-inset ring-violet-500/20 dark:text-violet-300">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
        {label}
      </dt>
      <dd className={cn("font-black tabular-nums", tone)}>
        <AnimatedTaka poisha={value} />
      </dd>
    </div>
  )
}

function MoneyPanel({ data }: { data: DashboardData }) {
  const { customerDue, supplierDue, month } = data
  const { lang, t } = useDashboardLanguage()
  const customerDueLabel =
    lang === "bn" ? t.overview.money.customerDueRow : "বাকি / Customer due outstanding"
  const customersSalesLine =
    lang === "bn"
      ? t.overview.money.customersSalesLine(
          formatCount(customerDue.customersWithDue, lang),
          formatCount(customerDue.salesWithDue, lang)
        )
      : `${pluralEn(customerDue.customersWithDue, "customer")} · ${pluralEn(customerDue.salesWithDue, "sale")} with due`
  return (
    <Card className={cn("h-full rounded-[22px]", GLASS_CARD, CARD_SHADOW)}>
      <CardHeader className="px-5 pt-5">
        <CardTitle className="flex items-center gap-2.5 text-base font-bold tracking-tight">
          <span className="inline-flex rounded-[14px] bg-gradient-to-br from-rose-400 to-rose-700 p-2.5 text-white shadow-[0_8px_20px_rgb(244_63_94/0.42)]">
            <HandCoins className="h-4 w-4" aria-hidden="true" />
          </span>
          {t.overview.money.title}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5 px-5 pb-5">
        <div>
          <p className="text-[11px] font-bold tracking-[0.14em] text-muted-foreground uppercase">
            {t.overview.money.customersOweYou}
          </p>
          <dl className="mt-2">
            <MoneyRow icon={Users} label={customerDueLabel} value={customerDue.outstandingDuePoisha} />
          </dl>
          <p className="mt-1 px-0 text-xs text-muted-foreground">{customersSalesLine}</p>
        </div>

        <div className="border-t border-dashed border-border pt-4">
          <p className="text-[11px] font-bold tracking-[0.14em] text-muted-foreground uppercase">
            {t.overview.money.supplierHeading}
          </p>
          <dl className="mt-2 space-y-1">
            <MoneyRow icon={Truck} label={t.overview.money.purchaseDue} value={supplierDue.purchaseDuePoisha} />
            <MoneyRow icon={Repeat} label={t.overview.money.refillCredit} value={supplierDue.refillCreditPoisha} />
          </dl>
          <p className="mt-1 text-xs text-muted-foreground">
            {t.overview.money.supplierNote}
          </p>
        </div>

        <div className="border-t border-dashed border-border pt-4">
          <p className="text-[11px] font-bold tracking-[0.14em] text-muted-foreground uppercase">{t.overview.money.thisMonth}</p>
          <dl className="mt-2 space-y-1">
            <MoneyRow
              icon={Banknote}
              label={t.overview.money.moneyIn}
              value={month.incomePoisha}
              tone="text-emerald-700 dark:text-emerald-300"
            />
            <MoneyRow
              icon={HandCoins}
              label={t.overview.money.moneyOut}
              value={month.outflowPoisha}
              tone="text-rose-700 dark:text-rose-300"
            />
          </dl>
          <div className="mt-2 flex items-baseline justify-between gap-3 border-t border-border px-0 pt-3">
            <span className="text-sm font-bold">{t.overview.money.net}</span>
            <span className="text-lg font-black tabular-nums">
              <AnimatedTaka poisha={month.netPoisha} />
            </span>
          </div>
          {month.expensePoisha === null && (
            <div className="mt-4 flex items-start gap-3 rounded-xl border border-[#e9a13b]/45 bg-[#e9a13b]/10 px-4 py-3 dark:border-amber-300/25 dark:bg-amber-300/[0.07]">
              <span className="mt-0.5 inline-flex shrink-0 rounded-lg bg-[#e9a13b]/20 p-1.5 text-[#9a6a14] dark:text-amber-300">
                <Info className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <p className="text-xs leading-relaxed text-foreground/80">
                <span className="font-bold">{t.overview.money.expenseTitle}</span>{" "}
                {t.overview.money.expenseBody}
              </p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

/**
 * Home is a workplace, not just a display: the three daily jobs start
 * here with one tap. Below them, a guided first run for a brand-new
 * shop (Products → Stock → first Sale) that disappears step by step as
 * the dealer does them, and a low-stock warning card. The extras load
 * independently and degrade silently — the KPI grid never waits on
 * them, and a failed check never invents a step state.
 */
function HomeActions({ data, reloadTick }: { data: DashboardData; reloadTick: number }) {
  const { lang, t } = useDashboardLanguage()
  const [lowStock, setLowStock] = React.useState<LowStockItem[] | null>(null)
  const [steps, setSteps] = React.useState<{ products: boolean; sold: boolean } | null>(null)

  React.useEffect(() => {
    const controller = new AbortController()
    fetchLowStock(controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) setLowStock(items)
      })
      .catch(() => {
        if (!controller.signal.aborted) setLowStock(null)
      })
    Promise.allSettled([fetchProducts(controller.signal), fetchSales({ signal: controller.signal })])
      .then(([productsResult, salesResult]) => {
        if (controller.signal.aborted) return
        if (productsResult.status === "fulfilled" && salesResult.status === "fulfilled") {
          setSteps({
            products: productsResult.value.length > 0,
            sold: salesResult.value.length > 0,
          })
        }
      })
    return () => controller.abort()
  }, [reloadTick])

  const stockDone =
    data.stock.fullQty + data.stock.emptyQty + data.stock.newQty + data.stock.damagedQty + data.stock.rejectedQty > 0
  const stepStates = steps
    ? [
        { label: t.overview.firstRun.step1, done: steps.products, href: "/dashboard/products" },
        { label: t.overview.firstRun.step2, done: steps.products && stockDone, href: "/dashboard/stock" },
        { label: t.overview.firstRun.step3, done: steps.sold, href: "/dashboard/sales" },
      ]
    : null
  const showFirstRun = stepStates !== null && stepStates.some((step) => !step.done)

  const actionClass =
    "flex h-14 items-center justify-center gap-2 rounded-[18px] px-4 text-[15px] font-black ring-1 ring-white/25 transition-all duration-300 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-ring active:translate-y-0"

  return (
    <div className="space-y-4">
      <div className="ghd-rise grid grid-cols-3 gap-3" style={{ animationDelay: "40ms" }}>
        <Link href="/dashboard/sales" className={cn(actionClass, "bg-gradient-to-br from-violet-500 to-violet-700 text-white shadow-[0_12px_28px_-10px_rgb(124_58_237/0.7)] hover:brightness-110")}>
          <Plus className="size-5" aria-hidden="true" />
          {t.overview.quick.sale}
        </Link>
        <Link href="/dashboard/purchases" className={cn(actionClass, "bg-gradient-to-br from-sky-500 to-blue-700 text-white shadow-[0_12px_28px_-10px_rgb(37_99_235/0.7)] hover:brightness-110")}>
          <Truck className="size-5" aria-hidden="true" />
          {t.overview.quick.purchase}
        </Link>
        <Link href="/dashboard/customers" className={cn(actionClass, "bg-gradient-to-br from-emerald-500 to-emerald-700 text-white shadow-[0_12px_28px_-10px_rgb(16_185_129/0.7)] hover:brightness-110")}>
          <HandCoins className="size-5" aria-hidden="true" />
          {t.overview.quick.due}
        </Link>
      </div>

      {showFirstRun && stepStates && (
        <div className={cn("ghd-rise rounded-[22px] p-5", GLASS_CARD, CARD_SHADOW)} style={{ animationDelay: "80ms" }}>
          <p className="text-base font-black tracking-tight">{t.overview.firstRun.title}</p>
          <ol className="mt-3 space-y-2">
            {stepStates.map((step, i) => (
              <li key={step.label}>
                <Link
                  href={step.href}
                  className="flex items-center gap-3 rounded-xl px-2 py-1.5 transition-colors hover:bg-accent/70"
                >
                  <span
                    className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-black",
                      step.done ? "bg-gradient-to-br from-emerald-500 to-emerald-700 text-white" : "bg-muted text-muted-foreground"
                    )}
                  >
                    {step.done ? <Check className="size-4" aria-hidden="true" /> : formatCount(i + 1, lang)}
                  </span>
                  <span className={cn("text-sm font-semibold", step.done && "text-muted-foreground line-through")}>
                    {step.label}
                  </span>
                  {!step.done && <ArrowRight className="ml-auto h-4 w-4 text-muted-foreground" aria-hidden="true" />}
                </Link>
              </li>
            ))}
          </ol>
        </div>
      )}

      {lowStock && lowStock.length > 0 && (
        <div
          className={cn("ghd-rise rounded-2xl border border-amber-600/30 bg-amber-50 p-5 dark:bg-amber-950/20", CARD_SHADOW)}
          style={{ animationDelay: "120ms" }}
        >
          <p className="flex items-center gap-2 text-base font-black tracking-tight text-amber-800 dark:text-amber-200">
            <TriangleAlert className="size-5" aria-hidden="true" />
            {t.overview.lowStock.title}
          </p>
          <ul className="mt-2 space-y-1 text-sm">
            {lowStock.map((item) => (
              <li key={item.productId}>
                {item.sellable <= 0
                  ? t.overview.lowStock.out(`${item.brand} ${item.cylinderSizeKg}kg`)
                  : lang === "en" && item.sellable === 1
                    ? `${item.brand} ${item.cylinderSizeKg}kg — only 1 full cylinder left`
                    : t.overview.lowStock.line(
                        `${item.brand} ${item.cylinderSizeKg}kg`,
                        formatCount(item.sellable, lang)
                      )}
              </li>
            ))}
          </ul>
          <Link
            href="/dashboard/stock"
            className="group mt-3 inline-flex items-center gap-1.5 text-sm font-bold text-amber-800 dark:text-amber-200"
          >
            {t.overview.lowStock.open}
            <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
          </Link>
        </div>
      )}
    </div>
  )
}


/** Recent activity — the dealer's latest real sales (existing fetchSales
 *  contract, newest first). Degrades to an honest empty line on failure;
 *  never invents a customer or an amount. */
function RecentActivity({ reloadTick }: { reloadTick: number }) {
  const { lang } = useDashboardLanguage()
  const [sales, setSales] = React.useState<Sale[] | null>(null)
  React.useEffect(() => {
    const controller = new AbortController()
    fetchSales({ signal: controller.signal })
      .then((rows) => {
        if (!controller.signal.aborted)
          setSales(
            [...rows]
              .filter((row) => row.status !== "cancelled")
              .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
              .slice(0, 5)
          )
      })
      .catch(() => {
        if (!controller.signal.aborted) setSales([])
      })
    return () => controller.abort()
  }, [reloadTick])
  const avatars = [
    "from-violet-500 to-violet-700",
    "from-amber-500 to-orange-600",
    "from-emerald-500 to-emerald-700",
    "from-sky-500 to-blue-700",
    "from-rose-400 to-rose-700",
  ]
  return (
    <section className={cn("ghd-rise rounded-[22px] p-5", GLASS_CARD, CARD_SHADOW)} style={{ animationDelay: "320ms" }}>
      <h2 className="flex items-center gap-2.5 text-base font-black tracking-tight">
        <span className="inline-flex rounded-[14px] bg-gradient-to-br from-sky-500 to-blue-700 p-2.5 text-white shadow-[0_8px_20px_rgb(14_165_233/0.45)]">
          <Clock3 className="h-4 w-4" aria-hidden="true" />
        </span>
        {lang === "bn" ? "সাম্প্রতিক কাজ" : "সাম্প্রতিক কাজ / Recent activity"}
      </h2>
      {sales === null ? (
        <div className="mt-4 space-y-3" aria-busy="true">
          {[0, 1, 2].map((i) => <SkeletonBlock key={i} className="h-12 w-full rounded-2xl" />)}
        </div>
      ) : sales.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">
          {lang === "bn" ? "এখনো কোনো বিক্রি লেখা হয়নি।" : "No sales recorded yet."}
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-violet-500/10">
          {sales.map((sale, i) => {
            const name = sale.customerName?.trim() || sale.invoiceNumber
            const itemText = sale.items
              .map((item) =>
                item.brand
                  ? `${item.brand} ${item.cylinderSizeKg ?? ""}kg × ${formatCount(item.quantity, lang)}`
                  : `${item.name ?? ""} × ${formatCount(item.quantity, lang)}`
              )
              .join(" · ")
            return (
              <li key={sale._id} className="ghd-rise flex items-center gap-3 py-3" style={{ animationDelay: `${i * 70}ms` }}>
                <span className={cn("grid size-11 shrink-0 place-items-center rounded-[14px] bg-gradient-to-br text-base font-black text-white shadow-lg", avatars[i % avatars.length])} aria-hidden="true">
                  {name.charAt(0)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-black">{name}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {itemText} · {new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Dhaka" }).format(new Date(sale.createdAt))}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block font-black tabular-nums"><AnimatedTaka poisha={sale.total} /></span>
                  <span className={cn("block text-xs font-bold", sale.dueAmount > 0 ? "text-rose-600 dark:text-rose-300" : "text-emerald-600 dark:text-emerald-300")}>
                    {sale.dueAmount > 0
                      ? `${lang === "bn" ? "বাকি" : "Due"} ${formatTaka(sale.dueAmount, lang)}`
                      : lang === "bn" ? "টাকা পেয়েছি" : "Paid"}
                  </span>
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

type GreetingBand = "morning" | "afternoon" | "evening" | "night"

/** Time band for the personal greeting, from the visitor's local clock. */
function greetingBand(date: Date): GreetingBand {
  const hour = date.getHours()
  if (hour >= 5 && hour < 12) return "morning"
  if (hour >= 12 && hour < 17) return "afternoon"
  if (hour >= 17 && hour < 21) return "evening"
  return "night"
}

export function DashboardOverview() {
  const [reloadTick, setReloadTick] = React.useState(0)
  const state = useDashboard(reloadTick)
  const trendPoints = useSalesTrend(reloadTick)
  const { lang, t } = useDashboardLanguage()
  const toast = useToast()
  const { data: session } = useSession()

  // Personal greeting: the band comes from the visitor's own clock, so it
  // is computed only after mount — the server render keeps the neutral
  // heading/sub and there is no hydration mismatch.
  const [band, setBand] = React.useState<GreetingBand | null>(null)
  React.useEffect(() => {
    setBand(greetingBand(new Date()))
  }, [])
  const [shopName, setShopName] = React.useState<string | null>(null)
  React.useEffect(() => {
    const controller = new AbortController()
    fetchBusinesses(controller.signal)
      .then((businesses) => {
        if (!controller.signal.aborted) setShopName(businesses[0]?.name ?? null)
      })
      .catch(() => {})
    return () => controller.abort()
  }, [])
  const userImage = (session?.user as { image?: string | null } | undefined)?.image
  const fullName = (session?.user as { name?: string } | undefined)?.name?.trim()
  const firstName = fullName ? fullName.split(/\s+/)[0] : undefined
  const greeting = band ? t.overview.greeting[band] : null

  // Refresh feedback: only a USER-triggered reload earns a toast — the
  // initial page load stays quiet. The flag is consumed when the load
  // settles, whichever way it lands.
  const manualRefreshRef = React.useRef(false)
  const reload = React.useCallback(() => {
    // One load at a time: extra clicks while loading only stacked
    // duplicate error toasts.
    if (state.status === "loading") return
    manualRefreshRef.current = true
    setReloadTick((n) => n + 1)
  }, [state.status])

  // Auto-retry while unavailable (backend still waking): quiet reload
  // every 15s, no toast — data appears by itself once the server is up.
  React.useEffect(() => {
    if (state.status !== "unavailable") return
    const timer = window.setTimeout(() => setReloadTick((n) => n + 1), 15000)
    return () => window.clearTimeout(timer)
  }, [state.status, reloadTick])

  React.useEffect(() => {
    if (!manualRefreshRef.current) return
    if (state.status === "ready") {
      manualRefreshRef.current = false
      toast.success(t.toast.refreshed)
    } else if (state.status === "unavailable") {
      manualRefreshRef.current = false
      toast.error(t.toast.refreshFailed)
    }
  }, [state.status, toast, t])

  // Today's-sales card: the total includes accessories, so the title
  // must not claim "new cylinders" only. When the API sends the
  // optional cylinder/accessory split, show it; older payloads without
  // those fields fall back to the combined sale count.
  const salesKpi = (data: DashboardData) => {
    const sales = data.today.sales
    const cylinderQty = sales.cylinderQuantity ?? sales.cylinderCount
    const accessoryQty = sales.accessoryQuantity ?? sales.accessoryCount
    const paid = formatTaka(sales.paidPoisha, lang)
    const due = formatTaka(sales.duePoisha, lang)
    let countPart: string
    if (cylinderQty !== undefined || accessoryQty !== undefined) {
      const parts: string[] = []
      if (cylinderQty !== undefined)
        parts.push(
          lang === "bn"
            ? `${formatCount(cylinderQty, lang)}টি সিলিন্ডার`
            : pluralEn(cylinderQty, "cylinder")
        )
      if (accessoryQty !== undefined && accessoryQty > 0)
        parts.push(
          lang === "bn"
            ? `${formatCount(accessoryQty, lang)}টি অ্যাক্সেসরি`
            : pluralEn(accessoryQty, "accessory").replace("accessorys", "accessories")
        )
      countPart = parts.join(" · ")
    } else {
      countPart =
        lang === "bn" ? `${formatCount(sales.count, lang)}টি বিক্রি` : pluralEn(sales.count, "sale")
    }
    return lang === "bn"
      ? `${countPart} · ${paid} আদায় হয়েছে · ${due} বাকি`
      : `${countPart} · ${paid} collected · ${due} বাকি / due`
  }
  const refillSub = (data: DashboardData) =>
    lang === "bn"
      ? t.overview.kpi.refillSub(
          formatCount(data.today.refill.receiptCount, lang),
          formatTaka(data.today.refill.chargePoisha, lang),
          formatCount(data.today.refill.dispatchedQty, lang)
        )
      : `${pluralEn(data.today.refill.receiptCount, "plant receipt")} · charge ${formatTaka(data.today.refill.chargePoisha, lang)} · ${pluralEn(data.today.refill.dispatchedQty, "খালি বোতল / empty bottle")} sent`
  const customerDueSub = (data: DashboardData) =>
    lang === "bn"
      ? t.overview.kpi.customerDueSub(
          formatCount(data.customerDue.customersWithDue, lang),
          formatCount(data.customerDue.salesWithDue, lang)
        )
      : `${pluralEn(data.customerDue.customersWithDue, "customer")} with বাকি / due across ${pluralEn(data.customerDue.salesWithDue, "sale")}`

  return (
    <div className="space-y-6">
      {/* One-time congratulations when a payment activates/extends the
          plan (self-checking; renders nothing otherwise). */}
      <SubscriptionCelebration />
      <div className={cn("ghd-rise flex items-center gap-3.5 rounded-[22px] p-4", GLASS_CARD, CARD_SHADOW)}>
        <span className="shrink-0 rounded-full bg-[conic-gradient(from_210deg,#a855f7,#10b981,#e879f9,#a855f7)] p-[2.5px] shadow-[0_10px_26px_rgb(124_58_237/0.5)]">
          <Avatar
            key={userImage ?? "no-photo"}
            className="size-14 bg-gradient-to-br from-violet-700 to-emerald-700 text-lg font-black text-white [&_span]:text-white"
            src={userImage || undefined}
            fallback={(fullName ?? "?").split(/\s+/).map((w) => w.charAt(0)).slice(0, 2).join("")}
            alt={fullName || t.topbar.avatarAlt}
          />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold tracking-[0.14em] text-violet-600 uppercase dark:text-violet-300">
            {todayLabel(lang)}
          </p>
          <h1 className="truncate text-[22px] leading-tight font-black tracking-tight [font-family:var(--font-display)]">
            {greeting ? `${greeting}${firstName ? `, ${firstName}` : ""}` : fullName || t.overview.heading}
          </h1>
          <p className="truncate text-sm font-semibold text-muted-foreground">
            {shopName || (greeting ? t.overview.greeting.welcomeBack : t.overview.sub)}
          </p>
        </div>
        <button
          type="button"
          onClick={reload}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-gradient-to-br from-violet-500 to-emerald-500 px-4 text-sm font-bold text-white shadow-[0_10px_24px_-8px_rgb(124_58_237/0.7)] ring-1 ring-white/30 transition-all duration-300 hover:-translate-y-0.5 hover:brightness-110 focus-visible:outline-2 focus-visible:outline-ring active:translate-y-0"
        >
          <RefreshCw className={cn("size-4", state.status === "loading" && "animate-spin")} aria-hidden="true" />
          <span className="hidden sm:inline">{t.overview.refresh}</span>
        </button>
      </div>

      {state.status === "loading" && <Skeleton />}
      {state.status === "unavailable" && <UnavailableState onRetry={reload} />}
      {state.status === "ready" && (
        <>
          {/* Hero: today's sales, big — the one number the dealer opens
              the app for. Real totalPoisha only; no invented trend %. */}
          <section className="ghd-rise relative overflow-hidden rounded-[26px] bg-[radial-gradient(120%_150%_at_8%_0%,rgb(232_121_249/0.5),transparent_52%),radial-gradient(110%_140%_at_96%_12%,rgb(16_185_129/0.5),transparent_55%),linear-gradient(135deg,rgb(109_40_217/0.92),rgb(30_27_75/0.96)_58%,rgb(6_78_59/0.92))] px-6 py-6 text-white shadow-[0_30px_70px_-24px_rgb(76_29_149/0.75)] ring-1 ring-white/25" style={{ animationDelay: "60ms" }}>
            <p className="flex items-center gap-2 text-[13px] font-bold tracking-[0.14em] text-violet-200 uppercase">
              <span className="size-2 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_12px_rgb(52_211_153/0.9)]" aria-hidden="true" />
              আজকের বিক্রি / Today&apos;s sales
            </p>
            <p className="mt-2 text-[52px] leading-none font-black tracking-tight tabular-nums drop-shadow-[0_6px_24px_rgb(0_0_0/0.45)]">
              <AnimatedTaka poisha={state.data.today.sales.totalPoisha} />
            </p>
            <p className="mt-3 text-sm font-semibold text-emerald-200">{salesKpi(state.data)}</p>
            <p className="mt-1 text-xs font-medium text-violet-200/90">
              {t.overview.kpi.refillTitle}: <AnimatedCount value={state.data.today.refill.cylindersReceived} /> · {refillSub(state.data)}
            </p>
          </section>

          <HomeActions data={state.data} reloadTick={reloadTick} />

          {/* No all-buttons tile grid (Sabbir's locked rule): only the
              four numbers a dealer checks at a glance. */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <KpiCard
              title={lang === "bn" ? "হাতে টাকা (আজ আদায়)" : "হাতে টাকা / Collected today"}
              rawValue={state.data.today.sales.paidPoisha}
              format="taka"
              sub={lang === "bn" ? "আজকের বিক্রি থেকে আদায়" : "Collected from today's sales"}
              icon={Wallet}
              accent="bg-gradient-to-br from-emerald-500 to-emerald-700 shadow-[0_8px_20px_rgb(16_185_129/0.45)]"
              barClass="bg-gradient-to-r from-emerald-500 to-green-400"
              delay={0}
            />
            <KpiCard
              title={lang === "bn" ? "বাকি পাবো" : "বাকি পাবো / Due to collect"}
              rawValue={state.data.customerDue.outstandingDuePoisha}
              format="taka"
              sub={customerDueSub(state.data)}
              icon={Clock3}
              accent="bg-gradient-to-br from-rose-400 to-rose-700 shadow-[0_8px_20px_rgb(244_63_94/0.42)]"
              barClass="bg-gradient-to-r from-rose-500 to-red-500"
              delay={90}
            />
            <KpiCard
              title={lang === "bn" ? "ভরা সিলিন্ডার (Full)" : "ভরা / Full stock"}
              rawValue={state.data.stock.fullQty}
              format="count"
              sub={lang === "bn" ? "বিক্রির জন্য তৈরি" : "Ready to sell"}
              icon={Package}
              accent="bg-gradient-to-br from-violet-500 to-violet-700 shadow-[0_8px_20px_rgb(147_51_234/0.45)]"
              barClass="bg-gradient-to-r from-violet-500 to-fuchsia-400"
              delay={180}
            />
            <KpiCard
              title={lang === "bn" ? "খালি বোতল (Empty)" : "খালি বোতল / Empty"}
              rawValue={state.data.stock.emptyQty}
              format="count"
              sub={lang === "bn" ? "প্ল্যান্টে পাঠানোর জন্য" : "Waiting for refill"}
              icon={Repeat}
              accent="bg-gradient-to-br from-amber-500 to-orange-600 shadow-[0_8px_20px_rgb(245_158_11/0.42)]"
              barClass="bg-gradient-to-r from-amber-500 to-yellow-400"
              delay={270}
            />
          </div>

          {/* Month net kept from the old KPI row — one slim glass strip,
              same real fields, no extra tile grid. */}
          <div className={cn("ghd-rise flex flex-wrap items-center gap-x-4 gap-y-1 rounded-[20px] px-5 py-3.5", GLASS_CARD, CARD_SHADOW)} style={{ animationDelay: "300ms" }}>
            <span className="inline-flex rounded-[12px] bg-gradient-to-br from-sky-500 to-blue-700 p-2 text-white shadow-[0_8px_20px_rgb(14_165_233/0.42)]">
              <Banknote className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-sm font-bold">{t.overview.kpi.monthNetTitle}</span>
            <span className="text-xl font-black tabular-nums"><AnimatedTaka poisha={state.data.month.netPoisha} /></span>
            <span className="text-xs text-muted-foreground">
              {t.overview.kpi.monthNetSub(formatTaka(state.data.month.incomePoisha, lang), formatTaka(state.data.month.outflowPoisha, lang))}
            </span>
          </div>

          <div className="grid gap-4 lg:grid-cols-7">
            <div className="ghd-rise lg:col-span-4" style={{ animationDelay: "150ms" }}>
              <SalesTrendCard points={trendPoints} />
            </div>
            <div className="ghd-rise lg:col-span-3" style={{ animationDelay: "250ms" }}>
              <MoneySplitCard
                collectedPoisha={state.data.month.incomePoisha}
                duePoisha={state.data.customerDue.outstandingDuePoisha}
              />
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-7">
            <div className="ghd-rise lg:col-span-4" style={{ animationDelay: "200ms" }}>
              <StockPanel data={state.data} />
            </div>
            <div className="ghd-rise lg:col-span-3" style={{ animationDelay: "300ms" }}>
              <MoneyPanel data={state.data} />
            </div>
          </div>

          <RecentActivity reloadTick={reloadTick} />
        </>
      )}
    </div>
  )
}
