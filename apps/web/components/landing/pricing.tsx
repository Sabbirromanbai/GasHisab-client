"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowRight, Check, Sparkles } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"
import { formatNumber } from "@/components/landing/i18n"
import { useLanguage } from "@/components/landing/language"
import { Reveal } from "@/components/landing/reveal"

/* ------------------------------------------------------------------ */
/*  PRICING CONFIG — numbers only. Copy lives in i18n.ts.              */
/*  Totals are computed: total = round(monthly × months × (1 − off)).  */
/*  Verified: Starter 499 → 6mo ৳2,695 (৳449/mo), 1yr ৳4,790 (৳399/mo) */
/*  Growth 999 → ৳5,395 (৳899/mo), ৳9,590 (৳799/mo)                    */
/*  Business 1,999 → ৳10,795 (৳1,799/mo), ৳19,190 (৳1,599/mo)          */
/* ------------------------------------------------------------------ */
export const PRICING_CONFIG = {
  currency: "৳",
  periods: [
    { id: "monthly", months: 1, discount: 0, badge: null },
    { id: "six-months", months: 6, discount: 0.1, badge: "−10%" },
    { id: "yearly", months: 12, discount: 0.2, badge: "−20%" },
  ],
  plans: [
    { id: "starter", monthlyPrice: 499, popular: false },
    { id: "growth", monthlyPrice: 999, popular: true },
    { id: "business", monthlyPrice: 1999, popular: false },
  ],
} as const

type Period = (typeof PRICING_CONFIG.periods)[number]

function priceFor(monthlyPrice: number, period: Period) {
  const total = Math.round(monthlyPrice * period.months * (1 - period.discount))
  const perMonth = Math.round(total / period.months)
  const saving = monthlyPrice * period.months - total
  return { total, perMonth, saving }
}

/** Animates a price number between values; instant swap on reduced motion. */
function AnimatedPrice({ value }: { value: number }) {
  const { lang } = useLanguage()
  const [display, setDisplay] = React.useState(value)
  const displayRef = React.useRef(value)
  const frameRef = React.useRef(0)

  React.useEffect(() => {
    const from = displayRef.current
    if (from === value) return

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      displayRef.current = value
      setDisplay(value)
      return
    }

    const start = performance.now()
    const duration = 550
    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      const current = Math.round(from + (value - from) * eased)
      displayRef.current = current
      setDisplay(current)
      if (progress < 1) frameRef.current = requestAnimationFrame(tick)
    }
    frameRef.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frameRef.current)
  }, [value])

  return <span className="tabular-nums">{formatNumber(display, lang)}</span>
}

export function Pricing() {
  const { t, lang } = useLanguage()
  const copy = t.pricing
  const [periodId, setPeriodId] = React.useState<string>("monthly")
  const periodIndex = Math.max(
    0,
    PRICING_CONFIG.periods.findIndex((p) => p.id === periodId)
  )
  const period = (PRICING_CONFIG.periods[periodIndex] ?? PRICING_CONFIG.periods[0]) as Period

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
                    "relative z-10 flex flex-col items-center justify-center gap-1 rounded-[1.15rem] px-1 py-2 transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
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

        {/* Plan cards */}
        <div className="mx-auto mt-12 grid max-w-5xl items-stretch gap-6 lg:grid-cols-3 lg:gap-5">
          {PRICING_CONFIG.plans.map((plan, planIndex) => {
            const planCopy = copy.plans[planIndex]
            if (!planCopy) return null
            const { total, perMonth, saving } = priceFor(plan.monthlyPrice, period)
            return (
              <Reveal key={plan.id} delay={planIndex * 130} className="h-full">
              <article
                aria-label={`${planCopy.name} plan`}
                className={cn(
                  "relative flex h-full flex-col rounded-3xl border bg-card p-6 text-center shadow-sm transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl sm:p-7 lg:text-left",
                  plan.popular
                    ? "border-[#175c3a] shadow-xl shadow-[#175c3a]/10 lg:scale-[1.045] dark:border-green-500 dark:shadow-green-500/10"
                    : "border-border hover:border-[#175c3a]/50 dark:hover:border-green-400/40"
                )}
              >
                {plan.popular ? (
                  <>
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 top-0 h-1.5 overflow-hidden rounded-t-3xl bg-[linear-gradient(to_right,#b3271e,#e9a13b,#175c3a)]"
                    >
                      <span className="gh-shine-bar absolute inset-y-0 w-1/3 bg-white/50 blur-[2px]" />
                    </span>
                    <span className="gh-animate-pulse-soft absolute -top-3.5 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-[#175c3a] px-3 py-1 text-xs font-bold whitespace-nowrap text-white shadow-md dark:bg-green-700">
                      <Sparkles className="size-3.5" aria-hidden="true" />
                      {copy.popular}
                    </span>
                  </>
                ) : null}

                <h3 className="text-lg font-bold text-card-foreground">{planCopy.name}</h3>
                <p className="mt-1 min-h-10 text-sm text-muted-foreground">{planCopy.tagline}</p>

                <p className="mt-5 flex items-baseline justify-center gap-1.5 lg:justify-start">
                  <span key={period.id} className="gh-price-roll items-baseline gap-1.5">
                    <span className="text-lg font-bold text-muted-foreground">{PRICING_CONFIG.currency}</span>{" "}
                    <span className="text-5xl font-black tracking-tight text-foreground">
                      <AnimatedPrice value={total} />
                    </span>
                  </span>
                </p>
                <p className="mt-1 text-xs font-medium text-muted-foreground">
                  {period.months === 1
                    ? copy.totalForOne
                    : copy.totalFor.replace("{n}", formatNumber(period.months, lang))}
                </p>

                <p className="mt-3 text-sm text-foreground">
                  {copy.thatIs}{" "}
                  <span key={period.id} className="gh-price-roll font-bold">
                    {PRICING_CONFIG.currency}
                    <AnimatedPrice value={perMonth} />
                    {copy.perMonth}
                  </span>
                </p>
                <p className="mt-1.5 h-6 text-xs">
                  {saving > 0 ? (
                    <span
                      key={saving}
                      className="gh-pop rounded-full bg-[#175c3a]/10 px-2 py-0.5 font-bold text-[#175c3a] dark:bg-green-400/10 dark:text-green-300"
                    >
                      {copy.save} {PRICING_CONFIG.currency}
                      {formatNumber(saving, lang)}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">{copy.monthlyNote}</span>
                  )}
                </p>

                <ul className="mt-6 flex-1 space-y-3">
                  {planCopy.features.map((feature) => (
                    <li key={feature} className="flex items-start justify-center gap-2.5 text-sm leading-snug text-foreground lg:justify-start">
                      <span
                        className={cn(
                          "mt-0.5 inline-flex shrink-0 rounded-full p-0.5",
                          plan.popular
                            ? "bg-[#175c3a] text-white dark:bg-green-700"
                            : "bg-[#175c3a]/10 text-[#175c3a] dark:bg-green-400/10 dark:text-green-400"
                        )}
                      >
                        <Check className="size-3.5" aria-hidden="true" />
                      </span>
                      {feature}
                    </li>
                  ))}
                </ul>

                <Button
                  size="lg"
                  variant={plan.popular ? "default" : "outline"}
                  className={cn(
                    "mt-8 h-11 w-full text-base font-semibold",
                    plan.popular &&
                      "bg-[#175c3a] text-white shadow-lg shadow-[#175c3a]/25 hover:bg-[#12492e] dark:bg-green-700 dark:shadow-green-500/10 dark:hover:bg-green-600"
                  )}
                  render={<Link href="/login" />}
                >
                  {planCopy.cta}
                  <ArrowRight aria-hidden="true" />
                </Button>
              </article>
              </Reveal>
            )
          })}
        </div>

        <p className="mx-auto mt-10 max-w-xl text-center text-sm text-muted-foreground">{copy.footnote}</p>
      </div>
    </section>
  )
}
