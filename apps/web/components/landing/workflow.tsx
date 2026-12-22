"use client"

import { useEffect, useState, type CSSProperties } from "react"
import { ArrowDownToLine, ArrowRight, ArrowUpFromLine, Boxes, ClipboardList, MoonStar, PenLine, RefreshCcw, Truck } from "lucide-react"

import { CylinderMark, RefillRouteLine } from "@/components/landing/cylinder-art"
import { formatNumber } from "@/components/landing/i18n"
import { useLanguage } from "@/components/landing/language"

const REFILL_ICONS = [ArrowDownToLine, ArrowUpFromLine, Truck, RefreshCcw] as const

const HOW_ICONS = [Boxes, PenLine, MoonStar] as const
const HOW_GRADIENTS = ["from-fuchsia-500 to-violet-600","from-violet-600 to-blue-500","from-emerald-400 to-teal-600"]

export function HowItWorks() {
  const { t, lang } = useLanguage()
  return (
    <section id="how-it-works" aria-labelledby="how-heading" className="gh-deepband relative scroll-mt-20 overflow-hidden">
      <div aria-hidden="true" className="gh-how-orb" />
      <div className="relative mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.15fr] lg:gap-16">
          <div className="max-w-2xl text-center sm:text-left">
            <p className="gh-rise-in text-sm font-bold tracking-wide text-[#10b981]">{t.how.label}</p>
            <h2 id="how-heading" className="gh-rise-in gh-heading-accent mt-2 text-4xl font-black tracking-tight text-balance sm:text-5xl">{t.how.heading}</h2>
            <CylinderMark className="gh-animate-float mx-auto mt-8 hidden h-28 w-20 opacity-90 sm:mx-0 md:block" />
          </div>
          {/* No sticky/pin anywhere: cards flow normally, so they can
              never ride up over the next (Refill) section on mobile. */}
          <ol className="relative grid gap-5">
            <span aria-hidden="true" className="gh-how-line" />
            {t.how.steps.map((step, index) => {
              const Icon = HOW_ICONS[index] ?? Boxes
              return (
              <li key={step.title} className={`gh-how-card gh-rise-in relative overflow-hidden rounded-3xl border border-white/15 bg-[#241047]/95 p-6 pl-16 text-left shadow-2xl shadow-black/30 sm:pl-20 ${index%2?"sm:ml-10":"sm:mr-10"}`}
                style={{ "--gh-delay": `${index*0.15}s` } as CSSProperties}>
                <span aria-hidden="true" className="gh-how-ghost">{formatNumber(index+1, lang)}</span>
                <span className={`absolute left-4 top-6 grid size-10 place-items-center rounded-2xl bg-gradient-to-br ${HOW_GRADIENTS[index]} text-white shadow-lg sm:left-5 sm:size-11`}>
                  <Icon className="size-5" strokeWidth={1.8} />
                  <span className="gh-how-pulse" />
                </span>
                <p className="text-xs font-black uppercase tracking-widest text-emerald-300">{formatNumber(index+1, lang)} / {formatNumber(t.how.steps.length, lang)}</p>
                <h3 className="relative mt-1.5 text-lg font-bold">{step.title}</h3>
                <p className="gh-deepband-muted relative mt-2 text-[15px] leading-relaxed">{step.description}</p>
                <span aria-hidden="true" className="gh-how-bar" style={{ "--gh-delay": `${0.3+index*0.25}s` } as CSSProperties} />
              </li>)})}
          </ol>
        </div>
      </div>
    </section>
  )
}

export function RefillWorkflow() {
  const { t } = useLanguage()
  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)
  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const id = setInterval(() => setActive((v) => (v + 1) % t.refill.steps.length), 2800)
    return () => clearInterval(id)
  }, [paused, t.refill.steps.length])

  return (
    <section id="refill-workflow" aria-labelledby="refill-heading" className="gh-aurora-section scroll-mt-20 border-b border-border">
      <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="gh-rise-in flex items-center justify-center gap-2 text-sm font-bold tracking-wide text-[#c026d3] dark:text-fuchsia-300">
            {t.refill.label}
          </p>
          <h2 id="refill-heading" className="gh-rise-in gh-heading-accent gh-heading-center mt-2 text-4xl font-black tracking-tight text-balance sm:text-5xl">
            {t.refill.heading}
          </h2>
          <p className="gh-rise-in mt-3 text-muted-foreground" style={{ "--gh-delay": "0.14s" } as CSSProperties}>{t.refill.sub}</p>
        </div>

        <RefillRouteLine className="mx-auto mt-10 hidden h-6 w-full max-w-5xl text-[#c026d3] dark:text-fuchsia-300 sm:block" />
        <div className="sticky top-20 z-20 mx-auto mt-6 flex w-fit max-w-full gap-1.5 overflow-x-auto rounded-full border border-border bg-card/85 p-1.5 shadow-lg backdrop-blur-md" role="tablist" aria-label={t.refill.heading}>
          {t.refill.steps.map((step, i) => (
            <button key={step.title} role="tab" aria-selected={active === i}
              onClick={() => { setActive(i); setPaused(true) }}
              className={`relative shrink-0 overflow-hidden rounded-full px-3.5 py-2 text-xs font-black whitespace-nowrap transition-all duration-500 ${active === i ? "bg-[#c026d3] text-white shadow-md" : "text-muted-foreground hover:text-foreground"}`}>
              {t.refill.stepWord} {i + 1}
              {active === i && !paused ? <span key={active} className="gh-tab-progress" aria-hidden="true" /> : null}
            </button>
          ))}
        </div>

        <ol className="mt-10 grid items-stretch gap-5 sm:grid-cols-2 lg:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr] lg:gap-3">
          {t.refill.steps.map((step, index) => {
            const Icon = REFILL_ICONS[index] ?? RefreshCcw
            return (
              <li key={step.title} className="contents">
                <article
                  className={`gh-card gh-rise-in rounded-2xl border bg-card p-5 text-center shadow-sm transition-all duration-700 sm:text-left ${active === index ? "border-[#c026d3]/70 shadow-xl shadow-[#c026d3]/15 ring-2 ring-[#c026d3]/25 lg:-translate-y-2" : "border-border opacity-75"}`}
                  style={{ "--gh-delay": `${index * 0.12}s` } as CSSProperties}
                >
                  <div className="gh-refill-icon mx-auto grid size-12 place-items-center rounded-2xl text-white sm:mx-0">
                    <Icon className="size-5" strokeWidth={1.7} aria-hidden="true" />
                  </div>
                  <p className="mt-3 text-xs font-bold tracking-wide text-muted-foreground uppercase">
                    {t.refill.stepWord} {index + 1}
                  </p>
                  <h3 className="mt-1 font-semibold text-card-foreground">{step.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.description}</p>
                </article>
                {index < t.refill.steps.length - 1 ? (
                  <span className="hidden items-center justify-center lg:flex" aria-hidden="true">
                    <ArrowRight className="gh-arrow-slide size-5 text-[#c026d3] dark:text-fuchsia-300" style={{ "--gh-delay": `${index * 0.35}s` } as CSSProperties} />
                  </span>
                ) : null}
              </li>
            )
          })}
        </ol>

        <p
          className="gh-rise-in mx-auto mt-10 flex max-w-2xl items-start gap-2.5 rounded-2xl border border-border bg-muted/50 p-4 text-sm leading-relaxed text-muted-foreground"
          style={{ "--gh-delay": "0.5s" } as CSSProperties}
        >
          <ClipboardList className="mt-0.5 size-5 shrink-0 text-[#7c3aed] dark:text-emerald-300" aria-hidden="true" />
          {t.refill.note}
        </p>
      </div>
    </section>
  )
}
