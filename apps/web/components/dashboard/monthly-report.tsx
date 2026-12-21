"use client"

import * as React from "react"
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Crown,
  HandCoins,
  Package,
  PiggyBank,
  ReceiptText,
  RotateCcw,
  Sparkles,
  TrendingUp,
} from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"
import { fetchMonthlyReport, formatCount, formatTaka } from "@/lib/api"
import { useDashboardLanguage } from "./language"
import { MonthlyBrandRows } from "./monthly-brands"
import { CARD_SHADOW, SkeletonRows, useApiData } from "./ui-bits"

/**
 * পুরো মাসের হিসাব — the complete month at the top of Reports:
 * month switcher, big cylinder numbers (total / full refill / new /
 * empty returned), brand-wise sales with real logos, money (sales,
 * due collection, new due, expense, estimated profit) and the full
 * daily table. Data: GET /api/reports/monthly?month=YYYY-MM.
 */

function dhakaMonth(offset: number): string {
  const shifted = new Date(Date.now() + 6 * 60 * 60 * 1000)
  const date = new Date(
    Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth() + offset, 1)
  )
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`
}

function shiftMonth(month: string, offset: number): string {
  const [year, mon] = month.split("-").map(Number)
  const date = new Date(Date.UTC(year!, mon! - 1 + offset, 1))
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`
}

export function MonthlyReportSection() {
  const { lang } = useDashboardLanguage()
  const bn = lang === "bn"
  const [month, setMonth] = React.useState(() => dhakaMonth(0))
  const { data, error, loading, reload } = useApiData(
    (signal) => fetchMonthlyReport(month, signal),
    [month]
  )

  const thisMonth = dhakaMonth(0)
  const prevMonth = dhakaMonth(-1)
  const monthLabel = new Intl.DateTimeFormat(bn ? "bn-BD" : "en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "Asia/Dhaka",
  }).format(new Date(`${month}-15T00:00:00+06:00`))
  const todayDate = new Date(Date.now() + 6 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10)

  const totals = data?.totals
  const days = data?.days ?? []
  const bestDay = days.reduce<(typeof days)[number] | null>(
    (best, day) =>
      day.salesAmountPoisha > (best?.salesAmountPoisha ?? 0) ? day : best,
    null
  )

  const cylinderTiles = totals
    ? [
        {
          label: bn ? "মোট সিলিন্ডার বিক্রি" : "Total cylinders sold",
          value: totals.cylinderQty,
          gradient: "from-violet-600 to-fuchsia-600",
          icon: Package,
        },
        {
          label: bn ? "ভরা সিলিন্ডার (রিফিল)" : "Full cylinders (refill)",
          value: totals.fullRefillQty,
          gradient: "from-emerald-500 to-teal-600",
          icon: Sparkles,
        },
        {
          label: bn ? "নতুন সিলিন্ডার" : "New cylinders",
          value: totals.newCylinderQty,
          gradient: "from-blue-500 to-indigo-600",
          icon: TrendingUp,
        },
        {
          label: bn ? "খালি সিলিন্ডার ফেরত" : "Empty cylinders returned",
          value: totals.emptyReturnedQty,
          gradient: "from-orange-500 to-amber-600",
          icon: RotateCcw,
        },
      ]
    : []

  const moneyTiles = totals
    ? [
        {
          label: bn ? "মাসের বিক্রি" : "Month sales",
          value: totals.salesAmountPoisha,
          sub: `${formatCount(totals.salesCount, lang)} ${bn ? "টা বিক্রি" : "sales"}`,
          icon: ReceiptText,
          cls: "text-violet-600 dark:text-violet-400",
        },
        {
          label: bn ? "বাকি আদায়" : "Due collected",
          value: totals.collectedPoisha,
          sub: bn ? "কাস্টমারের কাছ থেকে পেয়েছি" : "Collected from customers",
          icon: HandCoins,
          cls: "text-emerald-600 dark:text-emerald-400",
        },
        {
          label: bn ? "নতুন বাকি" : "New due",
          value: totals.newDuePoisha,
          sub: bn ? "এই মাসে বাকি পড়েছে" : "Due added this month",
          icon: ReceiptText,
          cls: "text-rose-600 dark:text-rose-400",
        },
        {
          label: bn ? "খরচ" : "Expense",
          value: totals.expensePoisha,
          sub: bn ? "মাসের মোট খরচ" : "Total month expense",
          icon: PiggyBank,
          cls: "text-orange-600 dark:text-orange-400",
        },
        {
          label: bn ? "আনুমানিক লাভ" : "Estimated profit",
          value: totals.estimatedProfitPoisha,
          sub: bn ? "বিক্রির লাভ − খরচ" : "Sales margin − expense",
          icon: TrendingUp,
          cls:
            totals.estimatedProfitPoisha >= 0
              ? "text-emerald-600 dark:text-emerald-400"
              : "text-rose-600 dark:text-rose-400",
        },
      ]
    : []

  return (
    <section
      className={cn(
        "ghd-rise overflow-hidden rounded-3xl border border-border/70 bg-card",
        CARD_SHADOW
      )}
      aria-label={bn ? "পুরো মাসের হিসাব" : "Full month hisab"}
    >
      <div
        className="h-2 bg-gradient-to-r from-violet-600 via-fuchsia-500 to-emerald-500"
        aria-hidden="true"
      />
      <div className="p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-black tracking-tight sm:text-2xl">
              <CalendarDays className="size-6 text-violet-500" aria-hidden="true" />
              {bn ? "পুরো মাসের হিসাব" : "Full month hisab"}
            </h2>
            <p className="mt-1 bg-gradient-to-r from-violet-600 to-fuchsia-600 bg-clip-text text-lg font-black text-transparent">
              {monthLabel}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label={bn ? "আগের মাস" : "Previous month"}
              onClick={() => setMonth((m) => shiftMonth(m, -1))}
              className="flex size-10 items-center justify-center rounded-full border border-border bg-card transition hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
            >
              <ChevronLeft className="size-5" aria-hidden="true" />
            </button>
            {[
              { key: thisMonth, label: bn ? "এই মাস" : "This month" },
              { key: prevMonth, label: bn ? "আগের মাস" : "Last month" },
            ].map((option) => (
              <button
                key={option.key}
                type="button"
                aria-pressed={month === option.key}
                onClick={() => setMonth(option.key)}
                className={cn(
                  "rounded-full px-4 py-2.5 text-sm font-black transition focus-visible:outline-2 focus-visible:outline-ring",
                  month === option.key
                    ? "bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-lg shadow-violet-600/30"
                    : "border border-border bg-card text-muted-foreground hover:bg-accent"
                )}
              >
                {option.label}
              </button>
            ))}
            <button
              type="button"
              aria-label={bn ? "পরের মাস" : "Next month"}
              disabled={month >= thisMonth}
              onClick={() => setMonth((m) => shiftMonth(m, 1))}
              className="flex size-10 items-center justify-center rounded-full border border-border bg-card transition hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-40"
            >
              <ChevronRight className="size-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {loading && !data && (
          <div className="mt-6">
            <SkeletonRows rows={3} />
          </div>
        )}
        {error && !data && (
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <p className="text-sm text-muted-foreground">
              {bn
                ? "মাসের হিসাব লোড হয়নি। সংযোগ দেখে আবার চেষ্টা করুন।"
                : "Monthly hisab could not load. Check connection and retry."}
            </p>
            <button
              type="button"
              onClick={reload}
              className="rounded-full border border-border px-4 py-2 text-sm font-bold hover:bg-accent"
            >
              {bn ? "আবার চেষ্টা" : "Retry"}
            </button>
          </div>
        )}

        {data && totals && (
          <>
            {/* Cylinder numbers — the dealer's first question. */}
            <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
              {cylinderTiles.map((tile) => (
                <div
                  key={tile.label}
                  className={cn(
                    "rounded-3xl bg-gradient-to-br p-4 text-white shadow-lg sm:p-5",
                    tile.gradient
                  )}
                >
                  <tile.icon className="size-6 opacity-90" aria-hidden="true" />
                  <p className="mt-2 text-3xl font-black tabular-nums sm:text-4xl">
                    {formatCount(tile.value, lang)}
                  </p>
                  <p className="mt-1 text-[13px] leading-snug font-bold text-white/90">
                    {tile.label}
                  </p>
                </div>
              ))}
            </div>
            {totals.accessoryQty > 0 && (
              <p className="mt-3 text-sm font-semibold text-muted-foreground tabular-nums">
                {bn ? "আনুষঙ্গিক (রেগুলেটর/পাইপ ইত্যাদি) বিক্রি" : "Accessories sold"}:{" "}
                {formatCount(totals.accessoryQty, lang)} {bn ? "টা" : "pcs"}
              </p>
            )}

            {/* Brand-wise */}
            <h3 className="mt-8 text-lg font-black tracking-tight">
              {bn ? "কোন ব্র্যান্ড কয়টা বিক্রি" : "Brand-wise sales"}
            </h3>
            <MonthlyBrandRows
              brands={data.brands}
              lang={lang}
              emptyText={
                bn
                  ? "এই মাসে কোনো সিলিন্ডার বিক্রি হয়নি।"
                  : "No cylinder sold this month."
              }
            />

            {/* Money */}
            <h3 className="mt-8 text-lg font-black tracking-tight">
              {bn ? "টাকার হিসাব" : "Money hisab"}
            </h3>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {moneyTiles.map((tile) => (
                <div
                  key={tile.label}
                  className="rounded-2xl bg-muted/50 px-4 py-3.5 dark:bg-white/[0.04]"
                >
                  <p className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
                    <tile.icon className={cn("size-4", tile.cls)} aria-hidden="true" />
                    {tile.label}
                  </p>
                  <p className={cn("mt-1.5 text-lg font-black break-words tabular-nums", tile.cls)}>
                    {formatTaka(tile.value, lang)}
                  </p>
                  <p className="mt-0.5 text-xs font-medium text-muted-foreground">
                    {tile.sub}
                  </p>
                </div>
              ))}
            </div>
            {bestDay && bestDay.salesAmountPoisha > 0 && (
              <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-amber-500/15 px-4 py-2 text-sm font-black text-amber-700 tabular-nums dark:text-amber-300">
                <Crown className="size-4" aria-hidden="true" />
                {bn ? "সেরা দিন" : "Best day"}: {formatCount(bestDay.day, lang)}{" "}
                {bn ? "তারিখ" : ""} · {formatCount(bestDay.cylinderQty, lang)}{" "}
                {bn ? "টা সিলিন্ডার" : "cylinders"} ·{" "}
                {formatTaka(bestDay.salesAmountPoisha, lang)}
              </p>
            )}

            {/* Daily table */}
            <h3 className="mt-8 text-lg font-black tracking-tight">
              {bn ? "প্রতিদিনের হিসাব" : "Daily hisab"}
            </h3>
            <div className="mt-4 overflow-hidden rounded-2xl border border-border/70">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/40 text-left dark:bg-white/[0.03]">
                      {[
                        bn ? "তারিখ" : "Date",
                        bn ? "সিলিন্ডার বিক্রি" : "Cylinders",
                        bn ? "খালি ফেরত" : "Empty back",
                        bn ? "বিক্রির টাকা" : "Sales",
                        bn ? "আদায়" : "Collected",
                        bn ? "খরচ" : "Expense",
                      ].map((header) => (
                        <th
                          key={header}
                          className="px-4 py-3 text-[11px] font-bold tracking-wide whitespace-nowrap text-muted-foreground uppercase"
                        >
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {days.map((day) => {
                      const active =
                        day.salesCount > 0 || day.collectedPoisha > 0 || day.expensePoisha > 0
                      return (
                        <tr
                          key={day.date}
                          className={cn(
                            !active && "text-muted-foreground/70",
                            day.date === todayDate && "bg-emerald-500/10 font-bold"
                          )}
                        >
                          <td className="px-4 py-2.5 font-semibold whitespace-nowrap tabular-nums">
                            {formatCount(day.day, lang)}
                            {day.date === todayDate && (
                              <span className="ml-2 rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-black text-white">
                                {bn ? "আজ" : "Today"}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 tabular-nums">
                            {active ? formatCount(day.cylinderQty, lang) : "—"}
                          </td>
                          <td className="px-4 py-2.5 tabular-nums">
                            {active ? formatCount(day.emptyReturnedQty, lang) : "—"}
                          </td>
                          <td className="px-4 py-2.5 tabular-nums">
                            {active ? formatTaka(day.salesAmountPoisha, lang) : "—"}
                          </td>
                          <td className="px-4 py-2.5 tabular-nums">
                            {active ? formatTaka(day.collectedPoisha, lang) : "—"}
                          </td>
                          <td className="px-4 py-2.5 tabular-nums">
                            {active ? formatTaka(day.expensePoisha, lang) : "—"}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="bg-gradient-to-r from-violet-600/15 to-emerald-500/15 font-black">
                      <td className="px-4 py-3">{bn ? "মাসের মোট" : "Month total"}</td>
                      <td className="px-4 py-3 tabular-nums">
                        {formatCount(totals.cylinderQty, lang)}
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        {formatCount(totals.emptyReturnedQty, lang)}
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        {formatTaka(totals.salesAmountPoisha, lang)}
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        {formatTaka(totals.collectedPoisha, lang)}
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        {formatTaka(totals.expensePoisha, lang)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  )
}
