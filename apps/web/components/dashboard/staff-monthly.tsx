"use client"

import * as React from "react"
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Crown,
  HandCoins,
  ShoppingCart,
  Sparkles,
} from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"
import {
  fetchStaffMonthly,
  formatCount,
  formatTaka,
  type StaffMonthlyDay,
} from "@/lib/api"
import { useDashboardLanguage } from "./language"
import { CARD_SHADOW, SkeletonRows, useApiData } from "./ui-bits"
import { MonthlyBrandRows } from "./monthly-brands"

/**
 * পুরো মাসের হিসাব — one staff member's full-month daily hisab,
 * beautifully arranged: month switcher (this month / last month +
 * arrows), gradient month totals, a calendar heatmap (darker =
 * more sales that day, tap a day to see it), a daily bar chart and
 * the complete day-by-day table. Data: GET staff/:userId/monthly,
 * Dhaka calendar days counted by createdAt on the server.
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

export function StaffMonthlySection({
  userId,
  gradient,
}: {
  userId: string
  gradient: string
}) {
  const { lang, t } = useDashboardLanguage()
  const [month, setMonth] = React.useState(() => dhakaMonth(0))
  const [selectedDay, setSelectedDay] = React.useState<number | null>(null)

  const { data, error, loading, reload } = useApiData(
    (signal) => fetchStaffMonthly(userId, month, signal),
    [userId, month]
  )

  const thisMonth = dhakaMonth(0)
  const prevMonth = dhakaMonth(-1)
  const monthLabel = new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "Asia/Dhaka",
  }).format(new Date(`${month}-15T00:00:00+06:00`))

  const days = data?.days ?? []
  const maxAmount = Math.max(1, ...days.map((d) => d.salesAmountPoisha))
  const activeDays = days.filter(
    (d) => d.salesCount > 0 || d.collectedPoisha > 0
  )
  const bestDay = days.reduce<StaffMonthlyDay | null>(
    (best, day) =>
      day.salesAmountPoisha > (best?.salesAmountPoisha ?? 0) ? day : best,
    null
  )
  const selected =
    days.find((d) => d.day === selectedDay) ?? bestDay ?? null
  const firstWeekday = days.length
    ? new Date(`${month}-01T00:00:00+06:00`).getDay()
    : 0
  const todayDate = new Date(Date.now() + 6 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10)
  const weekdayNames =
    lang === "bn"
      ? ["রবি", "সোম", "মঙ্গল", "বুধ", "বৃহঃ", "শুক্র", "শনি"]
      : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

  const heatClass = (day: StaffMonthlyDay) => {
    if (day.salesAmountPoisha <= 0 && day.collectedPoisha <= 0)
      return "bg-muted/50 text-muted-foreground"
    const ratio = day.salesAmountPoisha / maxAmount
    if (ratio >= 0.75) return "bg-violet-600 text-white shadow-lg shadow-violet-600/30"
    if (ratio >= 0.5) return "bg-violet-600/90 text-white"
    if (ratio >= 0.25) return "bg-violet-300 text-violet-950 dark:bg-violet-500/45 dark:text-white"
    if (ratio > 0) return "bg-violet-500/20 text-violet-700 dark:text-violet-200"
    return "bg-emerald-500/25 text-emerald-700 dark:text-emerald-200"
  }

  return (
    <section
      className={cn(
        "ghd-rise overflow-hidden rounded-3xl border border-border/70 bg-card",
        CARD_SHADOW
      )}
      style={{ animationDelay: "40ms" }}
      aria-label={t.staff.monthlyTitle}
    >
      <div className={cn("h-2 bg-gradient-to-r", gradient)} aria-hidden="true" />
      <div className="p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-black tracking-tight">
              <CalendarDays className="size-5 text-violet-500" aria-hidden="true" />
              {t.staff.monthlyTitle}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {t.staff.monthlySub}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setMonth(shiftMonth(month, -1))
                setSelectedDay(null)
              }}
              className="rounded-full border border-border/70 p-2 transition hover:bg-muted"
              aria-label="Previous month"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </button>
            {[
              { value: thisMonth, label: t.staff.thisMonth },
              { value: prevMonth, label: t.staff.prevMonth },
            ].map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  setMonth(option.value)
                  setSelectedDay(null)
                }}
                className={cn(
                  "rounded-full px-4 py-2 text-sm font-bold transition",
                  month === option.value
                    ? cn("bg-gradient-to-r text-white shadow-lg", gradient)
                    : "border border-border/70 hover:bg-muted"
                )}
              >
                {option.label}
              </button>
            ))}
            <button
              type="button"
              disabled={month >= thisMonth}
              onClick={() => {
                setMonth(shiftMonth(month, 1))
                setSelectedDay(null)
              }}
              className="rounded-full border border-border/70 p-2 transition hover:bg-muted disabled:opacity-35"
              aria-label="Next month"
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <p
          className={cn(
            "mt-5 bg-gradient-to-r bg-clip-text text-2xl font-black text-transparent capitalize",
            gradient
          )}
        >
          {monthLabel}
        </p>

        {loading && <SkeletonRows rows={3} />}
        {error && (
          <div className="mt-4 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-bold text-red-600 dark:text-red-300">
            {t.staff.monthlyFailed}{" "}
            <button type="button" onClick={reload} className="underline">
              {t.staff.retry}
            </button>
          </div>
        )}

        {data && (
          <>
            {/* Month totals */}
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
              {[
                {
                  icon: ShoppingCart,
                  label: t.staff.monthTotalSales,
                  value: formatCount(data.totals.salesCount, lang),
                },
                {
                  icon: Sparkles,
                  label: t.staff.monthTotalAmount,
                  value: formatTaka(data.totals.salesAmountPoisha, lang),
                },
                {
                  icon: HandCoins,
                  label: t.staff.monthTotalCollected,
                  value: formatTaka(data.totals.collectedPoisha, lang),
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className={cn(
                    "rounded-3xl bg-gradient-to-br p-4 text-white shadow-xl",
                    gradient
                  )}
                >
                  <stat.icon className="size-5 opacity-90" aria-hidden="true" />
                  <p className="mt-2 text-2xl font-black tabular-nums">
                    {stat.value}
                  </p>
                  <p className="mt-0.5 text-xs font-bold opacity-90">
                    {stat.label}
                  </p>
                </div>
              ))}
            </div>

            {/* Cylinder + brand breakdown of the month */}
            <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
              {[
                { label: lang === "bn" ? "মোট সিলিন্ডার বিক্রি" : "Cylinders sold", value: data.totals.cylinderQty },
                { label: lang === "bn" ? "ভরা (রিফিল)" : "Full (refill)", value: data.totals.fullRefillQty },
                { label: lang === "bn" ? "নতুন সিলিন্ডার" : "New cylinders", value: data.totals.newCylinderQty },
                { label: lang === "bn" ? "খালি ফেরত" : "Empty returned", value: data.totals.emptyReturnedQty },
              ].map((stat) => (
                <div key={stat.label} className="rounded-2xl bg-muted/50 px-4 py-3.5 dark:bg-white/[0.04]">
                  <p className="text-2xl font-black tabular-nums">{formatCount(stat.value, lang)}</p>
                  <p className="mt-0.5 text-xs font-bold text-muted-foreground">{stat.label}</p>
                </div>
              ))}
            </div>
            <h3 className="mt-6 text-base font-black tracking-tight">
              {lang === "bn" ? "কোন ব্র্যান্ড কয়টা বিক্রি" : "Brand-wise sales"}
            </h3>
            <MonthlyBrandRows
              brands={data.brands}
              lang={lang}
              emptyText={lang === "bn" ? "এই মাসে কোনো সিলিন্ডার বিক্রি হয়নি।" : "No cylinder sold this month."}
            />

            <div className="mt-3 flex flex-wrap gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3.5 py-1.5 text-sm font-bold text-amber-600 ring-1 ring-inset ring-amber-500/30 dark:text-amber-300">
                <Crown className="size-4" aria-hidden="true" />
                {t.staff.bestDay}:{" "}
                {bestDay && bestDay.salesAmountPoisha > 0
                  ? `${formatCount(bestDay.day, lang)} · ${formatTaka(bestDay.salesAmountPoisha, lang)}`
                  : "—"}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3.5 py-1.5 text-sm font-bold text-emerald-600 ring-1 ring-inset ring-emerald-500/30 dark:text-emerald-300">
                <CalendarDays className="size-4" aria-hidden="true" />
                {t.staff.activeDays}: {formatCount(activeDays.length, lang)}/
                {formatCount(days.length, lang)}
              </span>
            </div>

            {activeDays.length === 0 ? (
              <p className="mt-6 rounded-2xl bg-muted/50 px-4 py-6 text-center text-sm font-bold text-muted-foreground">
                {t.staff.monthlyEmpty}
              </p>
            ) : (
              <>
                {/* Calendar heatmap */}
                <div className="mt-6 grid grid-cols-7 gap-1.5 sm:gap-2">
                  {weekdayNames.map((name) => (
                    <p
                      key={name}
                      className="pb-1 text-center text-[11px] font-black tracking-wide text-muted-foreground uppercase"
                    >
                      {name}
                    </p>
                  ))}
                  {Array.from({ length: firstWeekday }).map((_, i) => (
                    <span key={`blank-${i}`} aria-hidden="true" />
                  ))}
                  {days.map((day) => (
                    <button
                      key={day.date}
                      type="button"
                      onClick={() => setSelectedDay(day.day)}
                      title={`${day.date} · ${formatTaka(day.salesAmountPoisha, lang)}`}
                      className={cn(
                        "flex aspect-square flex-col items-center justify-center rounded-2xl text-sm font-black tabular-nums transition hover:scale-105",
                        heatClass(day),
                        selected?.day === day.day &&
                          "ring-2 ring-offset-2 ring-violet-500 dark:ring-offset-card",
                        day.date === todayDate &&
                          "outline outline-2 outline-emerald-400"
                      )}
                    >
                      {formatCount(day.day, lang)}
                      {day.salesCount > 0 && (
                        <span className="text-[10px] leading-none font-bold opacity-90">
                          {formatCount(day.salesCount, lang)}
                        </span>
                      )}
                    </button>
                  ))}
                </div>

                {selected && (
                  <p className="mt-4 rounded-2xl border border-border/70 bg-background/60 px-4 py-3 text-center text-[15px] font-bold dark:bg-white/[0.02]">
                    {formatCount(selected.day, lang)} {monthLabel} ·{" "}
                    {t.staff.salesColumn}: {formatCount(selected.salesCount, lang)}{" "}
                    · {formatTaka(selected.salesAmountPoisha, lang)} ·{" "}
                    {t.staff.collectedColumn}:{" "}
                    {formatTaka(selected.collectedPoisha, lang)}
                  </p>
                )}

                {/* Daily bar chart */}
                <div
                  className="mt-6 flex h-28 items-end gap-[3px]"
                  role="img"
                  aria-label={t.staff.monthlyTitle}
                >
                  {days.map((day) => (
                    <button
                      key={day.date}
                      type="button"
                      onClick={() => setSelectedDay(day.day)}
                      title={`${day.date} · ${formatTaka(day.salesAmountPoisha, lang)}`}
                      className={cn(
                        "min-w-0 flex-1 rounded-t-md bg-gradient-to-t transition hover:opacity-80",
                        day.salesAmountPoisha > 0
                          ? gradient
                          : "bg-muted",
                        selected?.day === day.day && "ring-1 ring-violet-400"
                      )}
                      style={{
                        height: `${Math.max(4, (day.salesAmountPoisha / maxAmount) * 100)}%`,
                      }}
                    />
                  ))}
                </div>
              </>
            )}

            {/* Complete daily table */}
            <div className="mt-6 overflow-hidden rounded-2xl border border-border/70">
              <table className="w-full text-sm">
                <thead>
                  <tr
                    className={cn(
                      "bg-gradient-to-r text-left text-white",
                      gradient
                    )}
                  >
                    <th className="px-4 py-3 font-black">{t.staff.dayColumn}</th>
                    <th className="px-3 py-3 text-right font-black">
                      {t.staff.salesColumn}
                    </th>
                    <th className="px-3 py-3 text-right font-black">
                      {t.staff.amountColumn}
                    </th>
                    <th className="px-4 py-3 text-right font-black">
                      {t.staff.collectedColumn}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {days.map((day) => {
                    const worked =
                      day.salesCount > 0 || day.collectedPoisha > 0
                    return (
                      <tr
                        key={day.date}
                        onClick={() => setSelectedDay(day.day)}
                        className={cn(
                          "cursor-pointer border-t border-border/60 transition hover:bg-violet-500/5",
                          !worked && "text-muted-foreground/60",
                          selected?.day === day.day && "bg-violet-500/10",
                          day.date === todayDate && "font-black"
                        )}
                      >
                        <td className="px-4 py-2.5 font-bold tabular-nums">
                          {formatCount(day.day, lang)}
                          {day.date === todayDate && (
                            <span className="ml-2 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-black text-emerald-600 dark:text-emerald-300">
                              {lang === "bn" ? "আজ" : "Today"}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums">
                          {worked ? formatCount(day.salesCount, lang) : "—"}
                        </td>
                        <td className="px-3 py-2.5 text-right font-bold tabular-nums">
                          {worked
                            ? formatTaka(day.salesAmountPoisha, lang)
                            : t.staff.noWorkDay}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums">
                          {worked
                            ? formatTaka(day.collectedPoisha, lang)
                            : "—"}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
                <tfoot>
                  <tr
                    className={cn(
                      "bg-gradient-to-r font-black text-white",
                      gradient
                    )}
                  >
                    <td className="px-4 py-3">{t.staff.monthlyTitle}</td>
                    <td className="px-3 py-3 text-right tabular-nums">
                      {formatCount(data.totals.salesCount, lang)}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">
                      {formatTaka(data.totals.salesAmountPoisha, lang)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatTaka(data.totals.collectedPoisha, lang)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </>
        )}
      </div>
    </section>
  )
}
