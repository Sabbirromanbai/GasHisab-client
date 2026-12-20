"use client"

import { AlertTriangle, Banknote, Package, TrendingUp, Users, Wallet } from "lucide-react"

import { CountUp } from "@/components/landing/count-up"
import { formatNumber } from "@/components/landing/i18n"
import { useLanguage } from "@/components/landing/language"

const KPI_VALUES = [
  { value: 84500, icon: Banknote, chip: "bg-[#7c3aed]/10 text-[#7c3aed] dark:bg-emerald-400/10 dark:text-emerald-300" },
  { value: 32750, icon: Wallet, chip: "bg-[#c026d3]/10 text-[#c026d3] dark:bg-fuchsia-400/10 dark:text-fuchsia-300" },
  { value: 286, icon: Package, chip: "bg-[#10b981]/15 text-[#047857] dark:text-emerald-300" },
  { value: 74, icon: TrendingUp, chip: "bg-[#7c3aed]/10 text-[#7c3aed] dark:bg-emerald-400/10 dark:text-emerald-300" },
] as const

const STOCK_ROWS = [
  { count: 286, width: "86%", barClass: "bg-emerald-500 dark:bg-emerald-500", breathe: "5s" },
  { count: 118, width: "42%", barClass: "bg-emerald-500 dark:bg-emerald-400", breathe: "6.5s" },
  { count: 6, width: "6%", barClass: "bg-[#c026d3] dark:bg-fuchsia-400", breathe: "4.6s" },
  { count: 45, width: "18%", barClass: "bg-foreground/60", breathe: "7s" },
] as const

/**
 * JSX/CSS mock of the GasHisab dashboard.
 * Every number here is example data for illustration only — clearly labelled.
 */
export function DashboardPreview() {
  const { t, lang } = useLanguage()
  const p = t.preview

  return (
    <figure className="relative mx-auto w-full max-w-3xl" aria-label={p.aria}>
      <div aria-hidden="true" className="absolute inset-0 translate-x-3 translate-y-3 rounded-2xl border-2 border-dashed border-[#7c3aed]/30 dark:border-emerald-400/25" />
      <div className="gh-animate-float relative overflow-hidden rounded-2xl border border-border bg-card shadow-2xl shadow-[#1e0a45]/25 ring-1 ring-foreground/5 dark:shadow-black/50">
        <div aria-hidden="true" className="h-1 bg-[linear-gradient(to_right,#c026d3,#10b981,#7c3aed)]" />
        <div className="flex items-center justify-between border-b border-border bg-muted/60 px-4 py-2.5 sm:px-5">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="size-2.5 rounded-full bg-[#c026d3]" />
            <span className="size-2.5 rounded-full bg-emerald-400" />
            <span className="size-2.5 rounded-full bg-emerald-500" />
          </div>
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <span className="gh-animate-pulse-soft size-2 rounded-full bg-emerald-500 dark:bg-emerald-400" aria-hidden="true" />
            {p.title}
          </p>
          <span className="rounded-full border border-border bg-background px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
            {p.badge}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 p-4 sm:gap-4 sm:p-5 lg:grid-cols-4">
          {KPI_VALUES.map((kpi, index) => (
            <div key={kpi.value} className="rounded-xl border border-border bg-background p-3 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md sm:p-4">
              <span className={`inline-flex rounded-lg p-1.5 ${kpi.chip}`}>
                <kpi.icon className="size-4" aria-hidden="true" />
              </span>
              <p className="mt-2 text-base font-bold tracking-tight text-foreground tabular-nums sm:text-lg">
                <CountUp value={kpi.value} prefix={p.kpis[index]?.prefix ?? ""} />
              </p>
              <p className="text-[11px] leading-snug text-muted-foreground sm:text-xs">{p.kpis[index]?.label}</p>
            </div>
          ))}
        </div>

        <div className="grid gap-4 px-4 pb-4 sm:px-5 sm:pb-5 md:grid-cols-2">
          <div className="rounded-xl border border-border bg-background p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Package className="size-4 text-[#c026d3] dark:text-fuchsia-300" aria-hidden="true" />
              {p.stockTitle}
            </p>
            <ul className="mt-3 space-y-2.5">
              {STOCK_ROWS.map((row, index) => (
                <li key={row.count} className="flex items-center gap-3 text-xs">
                  <span className="w-24 shrink-0 text-muted-foreground">{p.stockRows[index]}</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                    <span className={`gh-bar-live block h-full rounded-full ${row.barClass}`} style={{ width: row.width, animationDuration: `1.3s, ${row.breathe}` }} />
                  </span>
                  <span className="w-8 text-right font-semibold text-foreground tabular-nums">{formatNumber(row.count, lang)}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-border bg-background p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Users className="size-4 text-[#7c3aed] dark:text-emerald-300" aria-hidden="true" />
              {p.activityTitle}
            </p>
            <ul className="mt-3 space-y-3">
              {p.activity.map((item) => (
                <li key={item.label} className="text-xs leading-snug">
                  <p className="font-medium text-foreground">{item.label}</p>
                  <p className="text-muted-foreground">{item.meta}</p>
                </li>
              ))}
            </ul>
            <p className="mt-3 flex items-center gap-1.5 rounded-lg bg-emerald-500/10 px-2.5 py-2 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
              <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
              {p.alert}
            </p>
          </div>
        </div>
      </div>
      <figcaption className="mt-3 text-center text-xs text-muted-foreground">{p.caption}</figcaption>
    </figure>
  )
}
