"use client"

import * as React from "react"
import { HandCoins, TrendingUp } from "lucide-react"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { cn } from "@workspace/ui/lib/utils"
import { formatCount, formatTaka, type SalesTrendPoint } from "@/lib/api"
import { useDashboardLanguage, type Lang } from "./language"

/**
 * Dashboard charts — hand-rolled SVG (no chart library): the bundle stays
 * light and the look stays in the GasHisab brand world (bottle green,
 * cylinder red, flame amber). Both charts render ONLY real API figures:
 * the trend from GET /api/reports/sales bucketed per Dhaka day, the split
 * from the dashboard payload. A period with no sales draws an honest flat
 * baseline plus a note — never invented points.
 */

// Same layered card shadow as the overview panels (kept local so this file
// has no import cycle with overview.tsx).
const CARD_SHADOW =
  "shadow-[0_18px_44px_-20px_rgb(124_58_237/0.45),inset_0_1px_0_rgb(255_255_255/0.55)] dark:shadow-[0_22px_54px_-22px_rgb(0_0_0/0.8),0_0_28px_-12px_rgb(168_85_247/0.55),inset_0_1px_0_rgb(255_255_255/0.16)]"
const GLASS_CARD =
  "border-violet-300/50 bg-[linear-gradient(160deg,rgb(255_255_255/0.92),rgb(245_243_255/0.72))] backdrop-blur-xl dark:border-white/15 dark:bg-[linear-gradient(160deg,rgb(255_255_255/0.11),rgb(255_255_255/0.035))]"

/** Round a chart ceiling up to a 1 / 2 / 2.5 / 5 / 10 step so gridlines land on readable taka values. */
function niceCeil(value: number): number {
  if (value <= 0) return 0
  const power = Math.pow(10, Math.floor(Math.log10(value)))
  const scaled = value / power
  const step = scaled <= 1 ? 1 : scaled <= 2 ? 2 : scaled <= 2.5 ? 2.5 : scaled <= 5 ? 5 : 10
  return step * power
}

function dayLabel(iso: string, lang: Lang): string {
  return new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Dhaka",
  }).format(new Date(iso))
}

function dayOfMonth(iso: string): number {
  const shifted = new Date(new Date(iso).getTime() + 6 * 60 * 60 * 1000)
  return shifted.getUTCDate()
}

// ---------- sales trend (14-day bars) ----------

const W = 640
const H = 232
const PAD_L = 52
const PAD_R = 12
const PAD_T = 14
const PAD_B = 30
const PLOT_W = W - PAD_L - PAD_R
const PLOT_H = H - PAD_T - PAD_B

export function SalesTrendCard({ points }: { points: SalesTrendPoint[] | null }) {
  const { lang, t } = useDashboardLanguage()
  const [active, setActive] = React.useState<number | null>(null)

  // Default the readout to today (the last bucket) whenever fresh data lands.
  React.useEffect(() => {
    if (points && points.length > 0) setActive(points.length - 1)
  }, [points])

  const maxTotal = points ? Math.max(0, ...points.map((p) => p.totalPoisha)) : 0
  const niceMax = niceCeil(maxTotal)
  const grandTotal = points ? points.reduce((sum, p) => sum + p.totalPoisha, 0) : 0
  const step = points && points.length > 0 ? PLOT_W / points.length : PLOT_W
  const barW = Math.min(30, step * 0.6)
  const todayIndex = points ? points.length - 1 : -1

  const barHeight = (value: number) => {
    if (niceMax <= 0 || value <= 0) return 0
    return Math.max(3, (value / niceMax) * PLOT_H)
  }

  const activePoint = points && active !== null ? points[active] : undefined
  const activeCx = active !== null ? PAD_L + step * active + step / 2 : 0
  const activeTopPct = activePoint
    ? ((PAD_T + PLOT_H - barHeight(activePoint.totalPoisha)) / H) * 100
    : 0

  return (
    <Card className={cn("h-full rounded-[22px]", GLASS_CARD, CARD_SHADOW)}>
      <CardHeader className="px-6 pt-6 pb-1">
        <CardTitle className="flex items-center gap-2.5 text-base font-bold tracking-tight">
          <span className="inline-flex rounded-[14px] bg-gradient-to-br from-violet-500 to-fuchsia-600 p-2.5 text-white shadow-[0_8px_20px_rgb(168_85_247/0.5)]">
            <TrendingUp className="h-4 w-4" aria-hidden="true" />
          </span>
          {t.charts.trendTitle}
        </CardTitle>
        <p className="mt-1.5 text-xs text-muted-foreground">{t.charts.trendSub}</p>
      </CardHeader>
      <CardContent className="px-6 pb-6">
        {points === null ? (
          <div
            className="ghd-shimmer h-[232px] rounded-xl bg-muted/70"
            aria-busy="true"
            aria-label={t.overview.loadingAria}
          />
        ) : (
          <>
            <div className="relative" onMouseLeave={() => setActive(todayIndex)}>
              <svg
                viewBox={`0 0 ${W} ${H}`}
                className="w-full"
                role="img"
                aria-label={t.charts.trendAria(formatTaka(grandTotal, lang))}
              >
                <defs>
                  <linearGradient id="ghd-bar-grad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#e879f9" />
                    <stop offset="100%" stopColor="#7c3aed" />
                  </linearGradient>
                  <linearGradient id="ghd-bar-today-grad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#34d399" />
                    <stop offset="100%" stopColor="#059669" />
                  </linearGradient>
                </defs>
                {/* Gridlines + value labels */}
                {[0, 0.5, 1].map((fraction) => {
                  const y = PAD_T + PLOT_H * (1 - fraction)
                  return (
                    <g key={fraction}>
                      <line
                        x1={PAD_L}
                        x2={W - PAD_R}
                        y1={y}
                        y2={y}
                        className={fraction === 0 ? "ghd-chart-base" : "ghd-chart-grid"}
                      />
                      <text
                        x={PAD_L - 8}
                        y={y + 3}
                        textAnchor="end"
                        fontSize="10.5"
                        className="ghd-chart-axis-text"
                      >
                        {formatTaka(Math.round(niceMax * fraction), lang)}
                      </text>
                    </g>
                  )
                })}

                {/* Bars */}
                {points.map((point, i) => {
                  const h = barHeight(point.totalPoisha)
                  const x = PAD_L + step * i + (step - barW) / 2
                  const y = PAD_T + PLOT_H - h
                  const isToday = i === todayIndex
                  return (
                    <rect
                      key={point.dayStart}
                      x={x}
                      y={y}
                      width={barW}
                      height={Math.max(h, 0)}
                      rx={4}
                      tabIndex={0}
                      role="button"
                      aria-label={t.charts.barAria(
                        dayLabel(point.dayStart, lang),
                        formatTaka(point.totalPoisha, lang),
                        formatCount(point.count, lang)
                      )}
                      className={cn(
                        "ghd-chart-bar-rect ghd-chart-bar",
                        isToday && "ghd-chart-bar-today",
                        active !== null && active !== i && "ghd-chart-bar-dim"
                      )}
                      style={{
                        animationDelay: `${i * 40}ms`,
                        fill: isToday ? "url(#ghd-bar-today-grad)" : "url(#ghd-bar-grad)",
                        filter: isToday
                          ? "drop-shadow(0 0 8px rgb(52_211_153/0.65))"
                          : "drop-shadow(0 0 6px rgb(168_85_247/0.45))",
                      }}
                      onMouseEnter={() => setActive(i)}
                      onClick={() => setActive(i)}
                      onFocus={() => setActive(i)}
                    />
                  )
                })}

                {/* Day-of-month labels */}
                {points.map((point, i) => (
                  <text
                    key={`label-${point.dayStart}`}
                    x={PAD_L + step * i + step / 2}
                    y={H - 8}
                    textAnchor="middle"
                    fontSize="10.5"
                    className={cn(
                      "ghd-chart-axis-text",
                      i === todayIndex && "ghd-chart-axis-today"
                    )}
                  >
                    {formatCount(dayOfMonth(point.dayStart), lang)}
                  </text>
                ))}
              </svg>

              {/* Readout tooltip for the active bar (today by default) */}
              {activePoint && (
                <div
                  className="pointer-events-none absolute z-10 rounded-xl bg-[linear-gradient(135deg,#4c1d95,#065f46)] px-3 py-2 text-center whitespace-nowrap shadow-[0_14px_28px_-12px_rgb(124_58_237/0.7)] ring-1 ring-white/25"
                  style={{
                    left: `${Math.min(86, Math.max(14, (activeCx / W) * 100))}%`,
                    top: `calc(${activeTopPct}% - 8px)`,
                    transform: "translate(-50%, -100%)",
                  }}
                >
                  <p className="text-[10px] font-bold tracking-wide text-violet-200 uppercase">
                    {dayLabel(activePoint.dayStart, lang)}
                    {active === todayIndex && (
                      <span className="ml-1.5 rounded-full bg-gradient-to-r from-emerald-400 to-emerald-600 px-1.5 py-px text-[9px] font-black text-white">
                        {t.charts.today}
                      </span>
                    )}
                  </p>
                  <p className="mt-0.5 text-sm font-black text-white tabular-nums">
                    {formatTaka(activePoint.totalPoisha, lang)}
                  </p>
                </div>
              )}
            </div>

            {niceMax === 0 && (
              <p className="mt-3 text-center text-sm text-muted-foreground">{t.charts.noSalesYet}</p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}

// ---------- money split (collected vs due donut) ----------

/** Ease a 0..1 fraction toward its real value; reduced-motion users get it instantly. */
function useAnimatedFraction(value: number, durationMs = 900): number {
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

const DONUT_R = 64
const DONUT_C = 2 * Math.PI * DONUT_R

export function MoneySplitCard({
  collectedPoisha,
  duePoisha,
}: {
  collectedPoisha: number
  duePoisha: number
}) {
  const { lang, t } = useDashboardLanguage()
  const total = collectedPoisha + duePoisha
  const collectedFraction = total > 0 ? collectedPoisha / total : 0
  const animated = useAnimatedFraction(collectedFraction)
  const dueFraction = 1 - animated
  const percent = Math.round(animated * 100)

  return (
    <Card className={cn("h-full rounded-[22px]", GLASS_CARD, CARD_SHADOW)}>
      <CardHeader className="px-6 pt-6 pb-1">
        <CardTitle className="flex items-center gap-2.5 text-base font-bold tracking-tight">
          <span className="inline-flex rounded-[14px] bg-gradient-to-br from-emerald-500 to-emerald-700 p-2.5 text-white shadow-[0_8px_20px_rgb(16_185_129/0.45)]">
            <HandCoins className="h-4 w-4" aria-hidden="true" />
          </span>
          {t.charts.splitTitle}
        </CardTitle>
        <p className="mt-1.5 text-xs text-muted-foreground">{t.charts.splitSub}</p>
      </CardHeader>
      <CardContent className="px-6 pb-6">
        <div className="flex flex-col items-center">
          <div className="relative">
            <svg viewBox="0 0 168 168" className="h-[168px] w-[168px]" role="img"
              aria-label={`${t.charts.collected}: ${formatTaka(collectedPoisha, lang)} · ${t.charts.due}: ${formatTaka(duePoisha, lang)}`}
            >
              <defs>
                <linearGradient id="ghd-donut-collected-grad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#34d399" />
                  <stop offset="100%" stopColor="#047857" />
                </linearGradient>
                <linearGradient id="ghd-donut-due-grad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#fb7185" />
                  <stop offset="100%" stopColor="#be123c" />
                </linearGradient>
              </defs>
              <circle cx="84" cy="84" r={DONUT_R} fill="none" strokeWidth="20" className="ghd-donut-track" />
              {total > 0 && (
                <g transform="rotate(-90 84 84)">
                  {duePoisha > 0 && (
                    <circle
                      cx="84"
                      cy="84"
                      r={DONUT_R}
                      fill="none"
                      strokeWidth="20"
                      className="ghd-donut-due"
                      style={{ stroke: "url(#ghd-donut-due-grad)", filter: "drop-shadow(0 0 6px rgb(244_63_94/0.45))" }}
                      strokeDasharray={`${Math.max(0, dueFraction) * DONUT_C} ${DONUT_C}`}
                      strokeDashoffset={-animated * DONUT_C}
                    />
                  )}
                  {collectedPoisha > 0 && (
                    <circle
                      cx="84"
                      cy="84"
                      r={DONUT_R}
                      fill="none"
                      strokeWidth="20"
                      className="ghd-donut-collected"
                      style={{ stroke: "url(#ghd-donut-collected-grad)", filter: "drop-shadow(0 0 6px rgb(16_185_129/0.5))" }}
                      strokeDasharray={`${animated * DONUT_C} ${DONUT_C}`}
                    />
                  )}
                </g>
              )}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[30px] leading-none font-black tabular-nums">
                {formatCount(percent, lang)}%
              </span>
              <span className="mt-1 text-[11px] font-bold tracking-[0.14em] text-muted-foreground uppercase">
                {t.charts.collectedWord}
              </span>
            </div>
          </div>

          <dl className="mt-5 w-full space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <dt className="flex items-center gap-2 text-sm">
                <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-br from-emerald-400 to-emerald-700 shadow-[0_0_8px_rgb(16_185_129/0.6)]" aria-hidden="true" />
                {t.charts.collected}
              </dt>
              <dd className="font-black tabular-nums">{formatTaka(collectedPoisha, lang)}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="flex items-center gap-2 text-sm">
                <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-br from-rose-400 to-rose-700 shadow-[0_0_8px_rgb(244_63_94/0.55)]" aria-hidden="true" />
                {t.charts.due}
              </dt>
              <dd className="font-black tabular-nums">{formatTaka(duePoisha, lang)}</dd>
            </div>
          </dl>

          {total === 0 && (
            <p className="mt-4 text-center text-sm text-muted-foreground">{t.charts.splitEmpty}</p>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
