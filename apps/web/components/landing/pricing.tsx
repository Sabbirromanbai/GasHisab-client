"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowRight, BadgeCheck, Check, ShieldCheck, Sparkles, Wallet } from "lucide-react"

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
  const [selectedId, setSelectedId] = React.useState<string>("monthly")
  const zeroPrice = `${PRICING_CONFIG.currency}${formatNumber(0, lang)}`
  const monthlyPriceLabel = `${PRICING_CONFIG.currency}${formatNumber(PRICING_CONFIG.monthlyPrice, lang)}`
  const trust = lang === "bn"
    ? ["কার্ড লাগে না", "লুকানো চার্জ নেই", "২৪/৭ WhatsApp সাপোর্ট"]
    : ["No card needed", "No hidden charges", "24/7 WhatsApp support"]
  const trustIcons = [Wallet, ShieldCheck, BadgeCheck]

  const spotlight = (e: React.MouseEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty("--gh-x", `${e.clientX - r.left}px`)
    e.currentTarget.style.setProperty("--gh-y", `${e.clientY - r.top}px`)
  }

  return (
    <section id="pricing" aria-labelledby="pricing-heading" className="gh-price-section relative scroll-mt-20 overflow-hidden border-b border-border">
      <span aria-hidden="true" className="gh-price-orb gh-price-orb-a" />
      <span aria-hidden="true" className="gh-price-orb gh-price-orb-b" />
      <span aria-hidden="true" className="gh-price-orb gh-price-orb-c" />
      <div className="relative mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
        <Reveal>
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-base font-bold tracking-wide text-[#7c3aed] dark:text-emerald-300">{copy.label}</p>
            <h2 id="pricing-heading" className="mt-2 text-4xl font-black tracking-tight text-balance sm:text-5xl lg:text-6xl">
              {copy.heading}
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-lg leading-relaxed text-muted-foreground sm:text-xl">{copy.sub}</p>
            <div className="relative mx-auto mt-7 w-fit max-w-full">
              <span aria-hidden="true" className="gh-offer-ring absolute inset-0 rounded-full bg-emerald-400" />
              <p className="gh-offer-pulse relative flex items-center gap-2 overflow-hidden rounded-full bg-gradient-to-r from-emerald-700 via-emerald-600 to-teal-700 px-7 py-3.5 text-lg font-black whitespace-nowrap text-white shadow-[0_18px_45px_rgba(16,185,129,0.5)] ring-1 ring-white/40 sm:text-xl">
                <span aria-hidden="true" className="gh-shine-bar absolute inset-y-0 w-1/3 bg-white/40 blur-[2px]" />
                <Sparkles aria-hidden="true" className="gh-twinkle relative size-5 shrink-0" />
                <span className="relative">{copy.offerBadge} · {zeroPrice}</span>
                <Sparkles aria-hidden="true" className="gh-twinkle relative size-5 shrink-0" style={{ animationDelay: "0.6s" }} />
              </p>
            </div>
            <p className="mt-3 text-base font-semibold text-muted-foreground">{copy.offerSub.replace("{price}", zeroPrice)}</p>
          </div>
        </Reveal>

        <div className="mt-12 grid items-stretch gap-5 md:grid-cols-3 lg:gap-6" role="group" aria-label={copy.periodGroup}>
          {PRICING_CONFIG.periods.map((period, index) => {
            const { total, perMonth, saving } = priceFor(period)
            const isFree = period.months === 1
            const isYear = period.months === 12
            const selected = selectedId === period.id
            return (
              <Reveal key={period.id} className="h-full">
                <article
                  onMouseMove={spotlight}
                  onClick={() => setSelectedId(period.id)}
                  aria-label={`${copy.periods[index]} — ${PRICING_CONFIG.currency}${formatNumber(total, lang)}`}
                  className={cn(
                    "gh-price-card group relative flex h-full cursor-pointer flex-col overflow-hidden rounded-[28px] p-6 text-center transition-all duration-500 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] sm:p-7",
                    isFree
                      ? "gh-price-free text-white shadow-[0_35px_90px_rgba(5,150,105,0.45)] md:-translate-y-3 md:scale-[1.03]"
                      : "gh-glass text-card-foreground shadow-[0_24px_60px_rgba(76,29,149,0.16)] hover:-translate-y-2",
                    selected && !isFree && "ring-2 ring-[#7c3aed] dark:ring-emerald-400",
                    selected && isFree && "ring-2 ring-emerald-300"
                  )}
                  style={{ "--gh-delay": `${index * 0.12}s` } as React.CSSProperties}
                >
                  <span aria-hidden="true" className="gh-price-spot" />
                  <span aria-hidden="true" className={cn("absolute inset-x-0 top-0 h-1.5", isFree ? "bg-gradient-to-r from-amber-300 via-white to-emerald-300" : "bg-gradient-to-r from-blue-600 via-violet-600 to-emerald-500")} />
                  <div className="relative flex items-center justify-between gap-2">
                    <h3 className="text-xl font-black sm:text-2xl tracking-tight">{copy.periods[index]}</h3>
                    {isFree ? (
                      <span className="gh-pop rounded-full bg-white px-3.5 py-1.5 text-sm font-black text-emerald-700 shadow">FREE</span>
                    ) : (
                      <span className="rounded-full bg-[#c026d3]/10 px-3.5 py-1.5 text-sm font-black text-[#c026d3] dark:bg-fuchsia-400/10 dark:text-fuchsia-200">{period.badge}</span>
                    )}
                  </div>
                  {isYear && <p className="relative mt-2 text-sm font-black tracking-wide text-emerald-600 uppercase dark:text-emerald-300">{copy.bestValue}</p>}
                  <p className="relative mt-6 flex items-baseline justify-center gap-1.5">
                    <span className={cn("text-2xl font-black", isFree ? "text-emerald-100" : "text-muted-foreground")}>{PRICING_CONFIG.currency}</span>
                    <span className={cn("font-black tracking-tight tabular-nums", isFree ? "text-7xl" : "text-6xl")}><AnimatedPrice value={total} /></span>
                  </p>
                  <p className={cn("relative mt-2 min-h-12 text-base font-semibold sm:text-lg", isFree ? "text-emerald-50" : "text-muted-foreground")}>
                    {isFree ? copy.firstMonthNote : copy.totalFor.replace("{n}", formatNumber(period.months, lang))}
                  </p>
                  <p className="relative mt-2 text-lg sm:text-xl">
                    {copy.thatIs}{" "}
                    <strong>{isFree ? copy.thenMonthly.replace("{price}", monthlyPriceLabel) : `${PRICING_CONFIG.currency}${formatNumber(perMonth, lang)}${copy.perMonth}`}</strong>
                  </p>
                  <p className="relative mt-4">
                    <span className={cn("gh-pop inline-flex rounded-full px-4 py-1.5 text-sm font-black sm:text-base", isFree ? "bg-white/20 text-white ring-1 ring-white/40" : "bg-[#7c3aed]/10 text-[#7c3aed] dark:bg-emerald-400/10 dark:text-emerald-300")}>
                      {copy.save} {PRICING_CONFIG.currency}{formatNumber(saving, lang)}
                    </span>
                  </p>
                  <div className={cn("relative my-6 h-px", isFree ? "bg-white/25" : "bg-border")} />
                  <p className={cn("relative flex-1 text-base leading-relaxed sm:text-lg", isFree ? "text-emerald-50" : "text-muted-foreground")}>{copy.planTagline}</p>
                  <Button
                    size="lg"
                    className={cn("gh-btn group/btn relative mt-7 h-14 w-full rounded-[15px] text-lg font-black", isFree ? "bg-white text-emerald-800 shadow-[0_14px_35px_rgba(0,0,0,0.25)] hover:bg-emerald-50" : "gh-neon-cta text-white")}
                    render={<Link href={loggedIn ? "/dashboard" : "/signup"} />}
                  >
                    {loggedIn ? t.nav.dashboard : copy.cta}
                    <ArrowRight aria-hidden="true" className="transition-transform duration-300 group-hover/btn:translate-x-1" />
                  </Button>
                </article>
              </Reveal>
            )
          })}
        </div>

        <Reveal>
          <div className="gh-glass relative mx-auto mt-8 max-w-5xl overflow-hidden rounded-[28px] p-6 shadow-[0_24px_60px_rgba(76,29,149,0.14)] sm:p-8">
            <h3 className="text-center text-2xl font-black sm:text-3xl tracking-tight">{copy.planName}</h3>
            <ul className="mt-6 grid gap-x-8 gap-y-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {copy.features.map((feature, index) => (
                <li key={feature} className="gh-rise-in flex items-start gap-2.5 text-base leading-snug" style={{ "--gh-delay": `${Math.min(index * 0.07, 0.63)}s` } as React.CSSProperties}>
                  <span className="mt-0.5 inline-flex shrink-0 rounded-full bg-gradient-to-br from-violet-600 to-emerald-600 p-0.5 text-white shadow">
                    <Check className="size-4" aria-hidden="true" />
                  </span>
                  {feature}
                </li>
              ))}
            </ul>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5 border-t border-border pt-6">
              {trust.map((label, i) => {
                const Icon = trustIcons[i] ?? BadgeCheck
                return (
                  <span key={label} className="inline-flex items-center gap-2 rounded-full bg-[#7c3aed]/8 px-4 py-2 text-sm font-bold dark:bg-emerald-400/10">
                    <Icon aria-hidden="true" className="size-4 text-emerald-600 dark:text-emerald-300" />{label}
                  </span>
                )
              })}
            </div>
          </div>
          <p className="mx-auto mt-8 max-w-xl text-center text-base text-muted-foreground">{copy.footnote}</p>
        </Reveal>
      </div>
    </section>
  )
}
