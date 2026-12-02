"use client"

import * as React from "react"
import Link from "next/link"
import {
  ArrowRight,
  Banknote,
  CircleDollarSign,
  HandCoins,
  Info,
  Package,
  RefreshCw,
  Repeat,
  Truck,
  Users,
} from "lucide-react"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { cn } from "@workspace/ui/lib/utils"
import { fetchDashboard, formatCount, formatTaka, type DashboardData } from "@/lib/api"
import { CylinderMark, RefillRouteLine } from "@/components/landing/cylinder-art"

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

function useDashboard() {
  const [state, setState] = React.useState<LoadState>({ status: "loading" })
  const [reloadTick, setReloadTick] = React.useState(0)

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

  return { state, reload: () => setReloadTick((n) => n + 1) }
}

function todayLabel() {
  return new Intl.DateTimeFormat("en-GB", {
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

function AnimatedTaka({ poisha }: { poisha: number }) {
  const animated = useAnimatedNumber(poisha)
  return <>{formatTaka(Math.round(animated))}</>
}

function AnimatedCount({ value }: { value: number }) {
  const animated = useAnimatedNumber(value)
  return <>{formatCount(Math.round(animated))}</>
}

const CARD_SHADOW =
  "shadow-[0_1px_2px_rgb(12_53_39/0.05),0_14px_34px_-18px_rgb(12_53_39/0.22)] dark:shadow-[0_1px_2px_rgb(0_0_0/0.4),0_14px_34px_-18px_rgb(0_0_0/0.7)]"
const CARD_SHADOW_HOVER =
  "hover:shadow-[0_2px_4px_rgb(12_53_39/0.06),0_22px_44px_-18px_rgb(12_53_39/0.32)] dark:hover:shadow-[0_2px_4px_rgb(0_0_0/0.5),0_22px_44px_-18px_rgb(0_0_0/0.85)]"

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
          "group relative h-full overflow-hidden rounded-2xl border-border/70 transition-all duration-300 hover:-translate-y-1",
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
              "inline-flex rounded-xl p-2 ring-1 ring-inset ring-current/10 transition-transform duration-300 group-hover:scale-110",
              accent
            )}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
        </CardHeader>
        <CardContent className="px-5 pb-5">
          <div className="text-[28px] leading-none font-black tracking-tight tabular-nums">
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
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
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
          Your business data will appear here
        </h2>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">
          This dashboard reads live figures — today&apos;s sales, refills, stock and dues — from your
          GasHisab backend. It is not connected yet, so there is nothing honest to show. Once the
          backend is connected, this page fills itself from your real entries.
        </p>
        <ul className="mt-6 flex flex-wrap items-center justify-center gap-2" aria-label="What this page will show">
          {["Today's sales", "Godown stock", "Customer & supplier dues"].map((item) => (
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
          Try connecting again
        </button>
      </div>
    </div>
  )
}

const STOCK_BUCKETS = [
  { key: "fullQty", label: "Full", bar: "bg-[#175c3a] dark:bg-green-500", text: "text-[#175c3a] dark:text-green-400", anim: "ghd-bar" },
  { key: "emptyQty", label: "Empty", bar: "bg-[#e9a13b]", text: "text-[#9a6a14] dark:text-amber-300", anim: "ghd-bar-2" },
  { key: "damagedQty", label: "Damaged", bar: "bg-[#b3271e] dark:bg-red-500", text: "text-[#b3271e] dark:text-red-400", anim: "ghd-bar-3" },
  { key: "rejectedQty", label: "Rejected", bar: "bg-[#7a1610] dark:bg-red-800", text: "text-[#7a1610] dark:text-red-300", anim: "ghd-bar-4" },
] as const

function StockPanel({ data }: { data: DashboardData }) {
  const max = Math.max(1, ...STOCK_BUCKETS.map((b) => data.stock[b.key]), data.stock.newQty)
  return (
    <Card className={cn("h-full rounded-2xl border-border/70", CARD_SHADOW)}>
      <CardHeader className="px-6 pt-6">
        <CardTitle className="flex items-center gap-2.5 text-base font-bold tracking-tight">
          <span className="inline-flex rounded-xl bg-[#175c3a]/10 p-2 text-[#175c3a] ring-1 ring-inset ring-[#175c3a]/10 dark:bg-green-400/10 dark:text-green-400">
            <Package className="h-4 w-4" aria-hidden="true" />
          </span>
          Godown stock right now
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5 px-6 pb-6">
        {STOCK_BUCKETS.map((bucket) => (
          <div key={bucket.key}>
            <div className="flex items-baseline justify-between text-sm">
              <span className="font-medium text-foreground/85">{bucket.label}</span>
              <span className={cn("text-base font-black tabular-nums", bucket.text)}>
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
        <div className="ghd-sidebar-texture relative overflow-hidden rounded-2xl bg-[#0c3527] px-5 py-4 text-[#f3efe6] shadow-[0_16px_30px_-16px_rgb(12_53_39/0.65)] dark:bg-[#0a281c] dark:ring-1 dark:ring-white/10">
          <div className="relative flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <CylinderMark className="h-11 w-7 shrink-0" />
              <div>
                <p className="text-sm font-bold">New cylinders</p>
                <p className="text-xs text-[#b9cdc2]">Separate stock — never mixed with refill</p>
              </div>
            </div>
            <span className="text-[26px] leading-none font-black tabular-nums text-[#e9a13b]">
              <AnimatedCount value={data.stock.newQty} />
            </span>
          </div>
        </div>

        <Link
          href="/dashboard/stock"
          className="group inline-flex items-center gap-1.5 text-sm font-semibold text-[#175c3a] focus-visible:outline-2 focus-visible:outline-ring dark:text-green-400"
        >
          Open stock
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
        <span className="inline-flex rounded-lg bg-muted p-1.5 text-muted-foreground">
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
  return (
    <Card className={cn("h-full rounded-2xl border-border/70", CARD_SHADOW)}>
      <CardHeader className="px-6 pt-6">
        <CardTitle className="flex items-center gap-2.5 text-base font-bold tracking-tight">
          <span className="inline-flex rounded-xl bg-[#b3271e]/10 p-2 text-[#b3271e] ring-1 ring-inset ring-[#b3271e]/10 dark:bg-red-400/10 dark:text-red-400">
            <HandCoins className="h-4 w-4" aria-hidden="true" />
          </span>
          Due &amp; this month
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5 px-6 pb-6">
        <div>
          <p className="text-[11px] font-bold tracking-[0.14em] text-muted-foreground uppercase">
            Customers owe you
          </p>
          <dl className="mt-2">
            <MoneyRow icon={Users} label="Customer due outstanding" value={customerDue.outstandingDuePoisha} />
          </dl>
          <p className="mt-1 px-0 text-xs text-muted-foreground">
            {formatCount(customerDue.customersWithDue)} customers · {formatCount(customerDue.salesWithDue)} sales
            with due
          </p>
        </div>

        <div className="border-t border-dashed border-border pt-4">
          <p className="text-[11px] font-bold tracking-[0.14em] text-muted-foreground uppercase">
            Supplier — kept in two separate streams
          </p>
          <dl className="mt-2 space-y-1">
            <MoneyRow icon={Truck} label="Purchase due" value={supplierDue.purchaseDuePoisha} />
            <MoneyRow icon={Repeat} label="Refill plant credit" value={supplierDue.refillCreditPoisha} />
          </dl>
          <p className="mt-1 text-xs text-muted-foreground">
            Purchase due and refill credit are never merged into one number.
          </p>
        </div>

        <div className="border-t border-dashed border-border pt-4">
          <p className="text-[11px] font-bold tracking-[0.14em] text-muted-foreground uppercase">This month</p>
          <dl className="mt-2 space-y-1">
            <MoneyRow
              icon={Banknote}
              label="Money in (customer payments)"
              value={month.incomePoisha}
              tone="text-[#175c3a] dark:text-green-400"
            />
            <MoneyRow
              icon={HandCoins}
              label="Money out (supplier payments)"
              value={month.outflowPoisha}
              tone="text-[#b3271e] dark:text-red-400"
            />
          </dl>
          <div className="mt-2 flex items-baseline justify-between gap-3 border-t border-border px-0 pt-3">
            <span className="text-sm font-bold">Net this month</span>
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
                <span className="font-bold">Expenses are not included yet.</span> The expense module
                is not part of the connected backend, so no expense total is shown instead of an
                invented one.
              </p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

export function DashboardOverview() {
  const { state, reload } = useDashboard()

  return (
    <div className="space-y-6">
      <div className="ghd-rise flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold tracking-[0.16em] text-[#b3271e] uppercase dark:text-red-400">
            {todayLabel()} · Asia/Dhaka
          </p>
          <h1 className="mt-1.5 text-[32px] leading-tight font-black tracking-tight [font-family:var(--font-display)]">
            Today at the godown
          </h1>
          <p className="mt-1 text-muted-foreground">
            Live figures from your own entries — sales, refills, stock and dues.
          </p>
        </div>
        <button
          type="button"
          onClick={reload}
          className="inline-flex h-10 w-fit items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-semibold shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:bg-accent hover:shadow-md focus-visible:outline-2 focus-visible:outline-ring active:translate-y-0"
        >
          <RefreshCw
            className={cn("size-4", state.status === "loading" && "animate-spin")}
            aria-hidden="true"
          />
          Refresh
        </button>
      </div>

      {state.status === "loading" && <Skeleton />}
      {state.status === "unavailable" && <UnavailableState onRetry={reload} />}
      {state.status === "ready" && (
        <>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              title="Today's sales (new cylinders)"
              rawValue={state.data.today.sales.totalPoisha}
              format="taka"
              sub={`${formatCount(state.data.today.sales.count)} sales · ${formatTaka(state.data.today.sales.paidPoisha)} collected · ${formatTaka(state.data.today.sales.duePoisha)} due`}
              icon={CircleDollarSign}
              accent="bg-[#175c3a]/10 text-[#175c3a] dark:bg-green-400/10 dark:text-green-400"
              barClass="bg-[#175c3a] dark:bg-green-500"
              delay={0}
            />
            <KpiCard
              title="Today's refills received"
              rawValue={state.data.today.refill.cylindersReceived}
              format="count"
              sub={`${formatCount(state.data.today.refill.receiptCount)} plant receipts · charge ${formatTaka(state.data.today.refill.chargePoisha)} · ${formatCount(state.data.today.refill.dispatchedQty)} empties dispatched`}
              icon={Repeat}
              accent="bg-[#e9a13b]/15 text-[#9a6a14] dark:text-amber-300"
              barClass="bg-[#e9a13b]"
              delay={90}
            />
            <KpiCard
              title="Customer due outstanding"
              rawValue={state.data.customerDue.outstandingDuePoisha}
              format="taka"
              sub={`${formatCount(state.data.customerDue.customersWithDue)} customers with due across ${formatCount(state.data.customerDue.salesWithDue)} sales`}
              icon={Users}
              accent="bg-[#b3271e]/10 text-[#b3271e] dark:bg-red-400/10 dark:text-red-400"
              barClass="bg-[#b3271e] dark:bg-red-500"
              delay={180}
            />
            <KpiCard
              title="This month's net"
              rawValue={state.data.month.netPoisha}
              format="taka"
              sub={`${formatTaka(state.data.month.incomePoisha)} in · ${formatTaka(state.data.month.outflowPoisha)} out`}
              icon={Banknote}
              accent="bg-[#175c3a]/10 text-[#175c3a] dark:bg-green-400/10 dark:text-green-400"
              barClass="bg-[#175c3a] dark:bg-green-500"
              delay={270}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-7">
            <div className="ghd-rise lg:col-span-4" style={{ animationDelay: "200ms" }}>
              <StockPanel data={state.data} />
            </div>
            <div className="ghd-rise lg:col-span-3" style={{ animationDelay: "300ms" }}>
              <MoneyPanel data={state.data} />
            </div>
          </div>
        </>
      )}
    </div>
  )
}
