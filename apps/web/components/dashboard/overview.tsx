"use client"

import * as React from "react"
import Link from "next/link"
import {
  AlertCircle,
  ArrowRight,
  Banknote,
  CircleDollarSign,
  HandCoins,
  Package,
  PlugZap,
  RefreshCw,
  Repeat,
  Truck,
  Users,
} from "lucide-react"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { cn } from "@workspace/ui/lib/utils"
import { fetchDashboard, formatCount, formatTaka, type DashboardData } from "@/lib/api"

/**
 * Dashboard overview — wired to the real Step 9 backend contract
 * (GET /api/reports/dashboard via lib/api.ts).
 *
 * Honesty rule: numbers render ONLY from a successful API response. While
 * loading, skeletons show. If the backend is unreachable (e.g. the public
 * landing deployment, where no backend is hosted yet), a designed empty
 * state says so plainly — no demo figures are ever dressed up as real data.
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

function KpiCard({
  title,
  value,
  sub,
  icon: Icon,
  accent,
}: {
  title: string
  value: string
  sub: string
  icon: React.ComponentType<{ className?: string }>
  accent: string
}) {
  return (
    <Card className="overflow-hidden transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <span className={cn("inline-flex rounded-lg p-1.5", accent)}>
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </CardHeader>
      <CardContent>
        <div className="text-[26px] leading-none font-black tracking-tight tabular-nums">{value}</div>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{sub}</p>
      </CardContent>
    </Card>
  )
}

function Skeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-32 animate-pulse rounded-2xl border border-border bg-muted/50" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-7">
        <div className="h-64 animate-pulse rounded-2xl border border-border bg-muted/50 lg:col-span-4" />
        <div className="h-64 animate-pulse rounded-2xl border border-border bg-muted/50 lg:col-span-3" />
      </div>
    </div>
  )
}

function UnavailableState({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="rounded-3xl border border-dashed border-border bg-card px-6 py-14 text-center sm:px-12">
      <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-[#175c3a]/10 dark:bg-green-400/10">
        <PlugZap className="size-7 text-[#175c3a] dark:text-green-400" aria-hidden="true" />
      </span>
      <h2 className="mt-5 text-xl font-bold tracking-tight">Your business data will appear here</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
        This dashboard reads live figures — today&apos;s sales, refills, stock and dues — from your
        GasHisab backend. It is not connected yet, so there is nothing honest to show. Once the
        backend is connected, this page fills itself from your real entries.
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-[#175c3a] px-6 text-sm font-semibold text-white shadow-lg shadow-[#175c3a]/25 transition-transform hover:-translate-y-0.5 hover:bg-[#12492e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:bg-green-700 dark:hover:bg-green-600"
      >
        <RefreshCw className="size-4" aria-hidden="true" />
        Try connecting again
      </button>
    </div>
  )
}

const STOCK_BUCKETS = [
  { key: "fullQty", label: "Full", bar: "bg-[#175c3a] dark:bg-green-500", text: "text-[#175c3a] dark:text-green-400" },
  { key: "emptyQty", label: "Empty", bar: "bg-[#e9a13b]", text: "text-[#9a6a14] dark:text-amber-300" },
  { key: "damagedQty", label: "Damaged", bar: "bg-[#b3271e] dark:bg-red-500", text: "text-[#b3271e] dark:text-red-400" },
  { key: "rejectedQty", label: "Rejected", bar: "bg-[#7a1610] dark:bg-red-800", text: "text-[#7a1610] dark:text-red-300" },
] as const

function StockPanel({ data }: { data: DashboardData }) {
  const max = Math.max(1, ...STOCK_BUCKETS.map((b) => data.stock[b.key]), data.stock.newQty)
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Package className="h-4.5 w-4.5 text-[#175c3a] dark:text-green-400" aria-hidden="true" />
          Godown stock right now
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {STOCK_BUCKETS.map((bucket) => (
          <div key={bucket.key}>
            <div className="flex items-baseline justify-between text-sm">
              <span className="font-medium">{bucket.label}</span>
              <span className={cn("font-black tabular-nums", bucket.text)}>
                {formatCount(data.stock[bucket.key])}
              </span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
              <div
                className={cn("h-full rounded-full transition-[width] duration-700", bucket.bar)}
                style={{ width: `${Math.max(2, (data.stock[bucket.key] / max) * 100)}%` }}
              />
            </div>
          </div>
        ))}
        <div className="flex items-center justify-between rounded-xl border border-dashed border-[#175c3a]/40 bg-[#175c3a]/5 px-4 py-3 dark:border-green-400/30 dark:bg-green-400/5">
          <span className="text-sm font-semibold">New cylinders (separate stock)</span>
          <span className="text-lg font-black tabular-nums text-[#175c3a] dark:text-green-400">
            {formatCount(data.stock.newQty)}
          </span>
        </div>
        <Link
          href="/dashboard/stock"
          className="inline-flex items-center gap-1 text-sm font-semibold text-[#175c3a] hover:underline focus-visible:outline-2 focus-visible:outline-ring dark:text-green-400"
        >
          Open stock
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </CardContent>
    </Card>
  )
}

function MoneyPanel({ data }: { data: DashboardData }) {
  const { supplierDue, month } = data
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <HandCoins className="h-4.5 w-4.5 text-[#b3271e] dark:text-red-400" aria-hidden="true" />
          Due &amp; this month
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <div>
          <p className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
            Supplier — kept in two separate streams
          </p>
          <dl className="mt-2.5 space-y-2.5">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="flex items-center gap-2 text-sm">
                <Truck className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                Purchase due
              </dt>
              <dd className="font-black tabular-nums">{formatTaka(supplierDue.purchaseDuePoisha)}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="flex items-center gap-2 text-sm">
                <Repeat className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                Refill plant credit
              </dt>
              <dd className="font-black tabular-nums">{formatTaka(supplierDue.refillCreditPoisha)}</dd>
            </div>
          </dl>
          <p className="mt-2 text-xs text-muted-foreground">
            Purchase due and refill credit are never merged into one number.
          </p>
        </div>

        <div className="border-t border-dashed border-border pt-4">
          <p className="text-xs font-bold tracking-wider text-muted-foreground uppercase">This month</p>
          <dl className="mt-2.5 space-y-2.5">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-sm">Money in (customer payments)</dt>
              <dd className="font-black tabular-nums text-[#175c3a] dark:text-green-400">
                {formatTaka(month.incomePoisha)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-sm">Money out (supplier payments)</dt>
              <dd className="font-black tabular-nums text-[#b3271e] dark:text-red-400">
                {formatTaka(month.outflowPoisha)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3 border-t border-border pt-2.5">
              <dt className="text-sm font-semibold">Net</dt>
              <dd className="font-black tabular-nums">{formatTaka(month.netPoisha)}</dd>
            </div>
          </dl>
          {month.expensePoisha === null && (
            <p className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Expenses are not included yet — the expense module is not part of the connected
              backend, so no expense total is shown instead of an invented one.
            </p>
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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold tracking-widest text-[#b3271e] uppercase dark:text-red-400">
            {todayLabel()} · Asia/Dhaka
          </p>
          <h1 className="mt-1 text-3xl font-black tracking-tight [font-family:var(--font-display)]">
            Today at the godown
          </h1>
          <p className="mt-1 text-muted-foreground">
            Live figures from your own entries — sales, refills, stock and dues.
          </p>
        </div>
        <button
          type="button"
          onClick={reload}
          className="inline-flex h-10 w-fit items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-semibold transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
        >
          <RefreshCw className="size-4" aria-hidden="true" />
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
              value={formatTaka(state.data.today.sales.totalPoisha)}
              sub={`${formatCount(state.data.today.sales.count)} sales · ${formatTaka(state.data.today.sales.paidPoisha)} collected · ${formatTaka(state.data.today.sales.duePoisha)} due`}
              icon={CircleDollarSign}
              accent="bg-[#175c3a]/10 text-[#175c3a] dark:bg-green-400/10 dark:text-green-400"
            />
            <KpiCard
              title="Today's refills received"
              value={formatCount(state.data.today.refill.cylindersReceived)}
              sub={`${formatCount(state.data.today.refill.receiptCount)} plant receipts · charge ${formatTaka(state.data.today.refill.chargePoisha)} · ${formatCount(state.data.today.refill.dispatchedQty)} empties dispatched`}
              icon={Repeat}
              accent="bg-[#e9a13b]/15 text-[#9a6a14] dark:text-amber-300"
            />
            <KpiCard
              title="Customer due outstanding"
              value={formatTaka(state.data.customerDue.outstandingDuePoisha)}
              sub={`${formatCount(state.data.customerDue.customersWithDue)} customers with due across ${formatCount(state.data.customerDue.salesWithDue)} sales`}
              icon={Users}
              accent="bg-[#b3271e]/10 text-[#b3271e] dark:bg-red-400/10 dark:text-red-400"
            />
            <KpiCard
              title="This month's net"
              value={formatTaka(state.data.month.netPoisha)}
              sub={`${formatTaka(state.data.month.incomePoisha)} in · ${formatTaka(state.data.month.outflowPoisha)} out`}
              icon={Banknote}
              accent="bg-[#175c3a]/10 text-[#175c3a] dark:bg-green-400/10 dark:text-green-400"
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-7">
            <div className="lg:col-span-4">
              <StockPanel data={state.data} />
            </div>
            <div className="lg:col-span-3">
              <MoneyPanel data={state.data} />
            </div>
          </div>
        </>
      )}
    </div>
  )
}
