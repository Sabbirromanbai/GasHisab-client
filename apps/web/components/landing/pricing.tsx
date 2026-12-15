"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowRight, Check, Sparkles } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"
import { formatNumber } from "@/components/landing/i18n"
import { useLanguage } from "@/components/landing/language"
import { Reveal } from "@/components/landing/reveal"
import { useSession } from "@/lib/auth-client"

/* ------------------------------------------------------------------ */
/*  PRICING CONFIG — numbers only. Copy lives in i18n.ts.              */
/*  ONE single plan: ৳499/month. Three durations, no tiers, no extras. */
/*  First month is 100% FREE (৳0) for new subscribers.                 */
/*  Totals: 1mo = ৳0 (then ৳499/mo) · 6mo −10% → ৳2,695 (৳449/mo)     */
/*          1yr −20% → ৳4,790 (৳399/mo). Savings: 499 / 299 / 1,198.   */
/* ------------------------------------------------------------------ */
export const PRICING_CONFIG = {
  currency: "৳",
  monthlyPrice: 499,
  firstMonthFree: true,
  periods: [
    { id: "monthly", months: 1, discount: 0, badge: null },
    { id: "six-months", months: 6, discount: 0.1, badge: "−10%" },
    { id: "yearly", months: 12, discount: 0.2, badge: "−20%" },
  ],
} as const

type Period = (typeof PRICING_CONFIG.periods)[number]

function priceFor(period: Period) {
  const { monthlyPrice } = PRICING_CONFIG
  if (period.months === 1) {
    // First month free: nothing to pay today, full price saved.
    return { total: 0, perMonth: monthlyPrice, saving: monthlyPrice }
  }
  const total = Math.round(monthlyPrice * period.months * (1 - period.discount))
  const perMonth = Math.round(total / period.months)
  const saving = monthlyPrice * period.months - total
  return { total, perMonth, saving }
}

/**
 * Price number with two brief, once-only rAF animations: it counts up
 * from ৳0 the first time it scrolls into view, then rolls between values
 * when the billing period changes. Instant swap on reduced motion, and
 * the server renders the real figure — no-JS still shows the true price.
 */
function AnimatedPrice({ value }: { value: number }) {
  const { lang } = useLanguage()
  const [display, setDisplay] = React.useState(value)
  const displayRef = React.useRef(value)
  const frameRef = React.useRef(0)
  const spanRef = React.useRef<HTMLSpanElement>(null)
  const countedRef = React.useRef(false)

  const animateTo = React.useCallback((from: number, to: number, duration = 550) => {
    cancelAnimationFrame(frameRef.current)
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      displayRef.current = to
      setDisplay(to)
      return
    }
    const start = performance.now()
    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      const current = Math.round(from + (to - from) * eased)
      displayRef.current = current
      setDisplay(current)
      if (progress < 1) frameRef.current = requestAnimationFrame(tick)
    }
    frameRef.current = requestAnimationFrame(tick)
  }, [])

  // First scroll into view: count up from ৳0, once only.
  React.useEffect(() => {
    const node = spanRef.current
    if (!node) return
    if (typeof IntersectionObserver === "undefined") {
      countedRef.current = true
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && !countedRef.current) {
            countedRef.current = true
            animateTo(0, displayRef.current, 900)
            observer.disconnect()
          }
        }
      },
      { threshold: 0.4 }
    )
    observer.observe(node)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frameRef.current)
    }
  }, [animateTo])

  // Period switches roll from the current figure to the new one — but
  // only after the in-view count-up has had its turn.
  React.useEffect(() => {
    if (!countedRef.current) {
      displayRef.current = value
      return
    }
    if (displayRef.current === value) return
    animateTo(displayRef.current, value)
  }, [value, animateTo])

  return (
    <span ref={spanRef} className="tabular-nums">
      {formatNumber(display, lang)}
    </span>
  )
}

export function Pricing() {
  const { t, lang } = useLanguage()
  const { data: session, isPending } = useSession()
  const loggedIn = !isPending && Boolean(session?.user)
  const copy = t.pricing
  const [periodId, setPeriodId] = React.useState<string>("monthly")
  const periodIndex = Math.max(
    0,
    PRICING_CONFIG.periods.findIndex((p) => p.id === periodId)
  )
  const period = (PRICING_CONFIG.periods[periodIndex] ?? PRICING_CONFIG.periods[0]) as Period
  const { total, perMonth, saving } = priceFor(period)
  const isMonthly = period.months === 1
  const zeroPrice = `${PRICING_CONFIG.currency}${formatNumber(0, lang)}`
  const monthlyPriceLabel = `${PRICING_CONFIG.currency}${formatNumber(PRICING_CONFIG.monthlyPrice, lang)}`

  return (
    <section id="pricing" aria-labelledby="pricing-heading" className="scroll-mt-20 border-b border-border">
      <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-bold tracking-wide text-[#175c3a] dark:text-green-400">{copy.label}</p>
          <h2 id="pricing-heading" className="mt-2 text-4xl font-black tracking-tight text-balance sm:text-5xl">
            {copy.heading}
          </h2>
          <p className="mt-3 text-muted-foreground">{copy.sub}</p>
        </div>

        {/* Billing period selector — 1 Month / 6 Months (−10%) / 1 Year (−20%).
            Two-line buttons (label, then discount chip) so nothing wraps or
            clips at 360px in either language; the sliding pill is sized from
            the same padding/gap math: width = (100% − 2×6px pad − 2×4px gap)/3,
            each step shifts by one button width + one 4px gap. */}
        <div className="mt-9 flex justify-center">
          <div
            role="group"
            aria-label={copy.periodGroup}
            className="relative grid w-full max-w-md grid-cols-3 gap-1 rounded-3xl border border-border bg-card p-1.5 shadow-sm"
          >
            <span
              aria-hidden="true"
              className="gh-period-pill absolute inset-y-1.5 left-1.5 w-[calc((100%-1.25rem)/3)] rounded-[1.15rem] bg-[#175c3a] shadow-md shadow-[#175c3a]/30 transition-transform duration-500 [transition-timing-function:cubic-bezier(0.34,1.35,0.64,1)] dark:bg-green-700"
              style={{ transform: `translateX(calc(${periodIndex} * (100% + 0.25rem)))` }}
            />
            {PRICING_CONFIG.periods.map((p, index) => {
              const active = p.id === periodId
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setPeriodId(p.id)}
                  className={cn(
                    "relative z-10 flex flex-col items-center justify-center gap-1 rounded-[1.15rem] px-1 py-2 transition-all duration-300 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                    active ? "text-white" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span className="text-[13px] leading-tight font-semibold whitespace-nowrap sm:text-sm">
                    {copy.periods[index]}
                  </span>
                  <span className="flex h-[18px] items-center">
                    {p.badge ? (
                      <span
                        className={cn(
                          "rounded-full px-1.5 py-px text-[10px] leading-tight font-bold whitespace-nowrap transition-colors duration-300",
                          active
                            ? "bg-white/20 text-white"
                            : "bg-[#b3271e]/10 text-[#b3271e] dark:bg-red-400/10 dark:text-red-300"
                        )}
                      >
                        {p.badge}
                      </span>
                    ) : null}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Single plan card — the FREE first-month ribbon sits on top of it
            and is deliberately the loudest element in the section. Ribbon
            and card float together as one piece, very slowly. */}
        <div className="gh-animate-float-slow relative mx-auto mt-16 max-w-3xl">
          <div className="absolute inset-x-0 -top-9 z-10 flex justify-center px-3">
            <div className="relative max-w-full">
              <span aria-hidden="true" className="gh-offer-ring absolute inset-0 rounded-2xl bg-[#e9a13b]" />
              <div className="gh-offer-pulse relative overflow-hidden rounded-2xl bg-[#b3271e] px-5 py-2.5 text-center text-white shadow-xl shadow-[#b3271e]/30 ring-2 ring-[#e9a13b]">
                <span aria-hidden="true" className="gh-shine-bar absolute inset-y-0 w-1/3 bg-white/40 blur-[2px]" />
                <p className="relative flex items-center justify-center gap-2 text-base font-black tracking-tight whitespace-nowrap sm:text-lg">
                  <Sparkles aria-hidden="true" className="gh-twinkle size-5 shrink-0 text-[#e9a13b]" />
                  {copy.offerBadge}
                  <Sparkles
                    aria-hidden="true"
                    className="gh-twinkle size-5 shrink-0 text-[#e9a13b]"
                    style={{ animationDelay: "0.6s" }}
                  />
                </p>
                <p className="relative mt-0.5 text-xs font-semibold text-white/85">
                  {copy.offerSub.replace("{price}", zeroPrice)}
                </p>
              </div>
            </div>
          </div>

          <Reveal className="relative h-full">
            {/* Animated border halo — rings expand out of the card and
                fade, behind the card itself (transform/opacity only). */}
            <span
              aria-hidden="true"
              className="gh-card-ring pointer-events-none absolute inset-0 rounded-3xl border-2 border-[#175c3a]/40 dark:border-green-400/40"
            />
            <span
              aria-hidden="true"
              className="gh-card-ring pointer-events-none absolute inset-0 rounded-3xl border-2 border-[#e9a13b]/50"
              style={{ animationDelay: "1.7s" }}
            />
            <article
              aria-label={copy.planName}
              className="relative flex h-full flex-col overflow-hidden rounded-3xl border-2 border-[#175c3a] bg-card px-6 pt-16 pb-7 text-center shadow-xl shadow-[#175c3a]/10 sm:px-9 dark:border-green-500 dark:shadow-green-500/10"
            >
              <span
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-1.5 overflow-hidden bg-[linear-gradient(to_right,#b3271e,#e9a13b,#175c3a)]"
              >
                <span className="gh-shine-bar absolute inset-y-0 w-1/3 bg-white/50 blur-[2px]" />
              </span>

              <h3 className="text-xl font-black tracking-tight text-card-foreground">{copy.planName}</h3>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">{copy.planTagline}</p>

              <p className="mt-6 flex items-baseline justify-center gap-1.5">
                <span key={period.id} className="gh-price-roll items-baseline gap-1.5">
                  <span className="text-xl font-bold text-muted-foreground">{PRICING_CONFIG.currency}</span>{" "}
                  <span className="text-6xl font-black tracking-tight text-foreground">
                    <AnimatedPrice value={total} />
                  </span>
                </span>
              </p>
              <p className="mt-1.5 text-xs font-medium text-muted-foreground">
                {isMonthly
                  ? copy.firstMonthNote
                  : copy.totalFor.replace("{n}", formatNumber(period.months, lang))}
              </p>

              <p className="mt-3 text-sm text-foreground">
                {copy.thatIs}{" "}
                {isMonthly ? (
                  <span key={period.id} className="gh-price-roll font-bold">
                    {copy.thenMonthly.replace("{price}", monthlyPriceLabel)}
                  </span>
                ) : (
                  <span key={period.id} className="gh-price-roll font-bold">
                    {PRICING_CONFIG.currency}
                    <AnimatedPrice value={perMonth} />
                    {copy.perMonth}
                  </span>
                )}
              </p>
              <p className="mt-2.5 flex h-6 flex-wrap items-center justify-center gap-1.5 text-xs">
                {saving > 0 ? (
                  <span
                    key={saving}
                    className="gh-pop rounded-full bg-[#175c3a]/10 px-2 py-0.5 font-bold text-[#175c3a] dark:bg-green-400/10 dark:text-green-300"
                  >
                    {copy.save} {PRICING_CONFIG.currency}
                    {formatNumber(saving, lang)}
                  </span>
                ) : null}
                {period.months === 12 ? (
                  <span className="gh-pop rounded-full bg-[#e9a13b]/15 px-2 py-0.5 font-bold text-[#92600f] dark:bg-amber-400/10 dark:text-amber-300">
                    {copy.bestValue}
                  </span>
                ) : null}
              </p>

              <ul className="mt-7 grid flex-1 gap-x-8 gap-y-3 text-left sm:grid-cols-2">
                {copy.features.map((feature, index) => (
                  <li
                    key={feature}
                    className="gh-rise-in flex items-start gap-2.5 text-sm leading-snug text-foreground"
                    style={{ "--gh-delay": `${Math.min(index * 0.06, 0.54)}s` } as React.CSSProperties}
                  >
                    <span className="mt-0.5 inline-flex shrink-0 rounded-full bg-[#175c3a] p-0.5 text-white dark:bg-green-700">
                      <Check className="size-3.5" aria-hidden="true" />
                    </span>
                    {feature}
                  </li>
                ))}
              </ul>

              <div className="mt-9 flex justify-center">
                <Button
                  size="lg"
                  className="gh-btn group h-12 w-full bg-[#175c3a] px-10 text-base font-bold text-white shadow-lg shadow-[#175c3a]/25 hover:bg-[#12492e] sm:w-auto dark:bg-green-700 dark:shadow-green-500/10 dark:hover:bg-green-600"
                  render={<Link href={loggedIn ? "/dashboard" : "/signup"} />}
                >
                  {loggedIn ? t.nav.dashboard : copy.cta}
                  <ArrowRight aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-1" />
                </Button>
              </div>
            </article>
          </Reveal>
        </div>

        <p className="mx-auto mt-10 max-w-xl text-center text-sm text-muted-foreground">{copy.footnote}</p>
      </div>
    </section>
  )
}
