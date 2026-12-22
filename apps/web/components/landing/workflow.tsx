"use client"

import { useEffect, useState, type CSSProperties } from "react"
import { ArrowRight, ClipboardList, Factory, PackageCheck, Repeat, UserRound } from "lucide-react"

import { CylinderMark, RefillRouteLine } from "@/components/landing/cylinder-art"
import { formatNumber } from "@/components/landing/i18n"
import { useLanguage } from "@/components/landing/language"

const REFILL_ICONS = [UserRound, Repeat, Factory, PackageCheck] as const

export function HowItWorks() {
  const { t, lang } = useLanguage()

  return (
    <section id="how-it-works" aria-labelledby="how-heading" className="gh-deepband scroll-mt-20">
      <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.15fr] lg:gap-16">
          <div className="max-w-2xl text-center sm:text-left lg:sticky lg:top-28 lg:self-start">
            <p className="gh-rise-in text-sm font-bold tracking-wide text-[#10b981]">{t.how.label}</p>
            <h2 id="how-heading" className="gh-rise-in gh-heading-accent mt-2 text-4xl font-black tracking-tight text-balance sm:text-5xl">
              {t.how.heading}
            </h2>
            <CylinderMark className="gh-animate-float mx-auto mt-8 hidden h-28 w-20 opacity-90 sm:mx-0 md:block" />
          </div>
          <ol className="grid gap-5">
          {t.how.steps.map((step, index) => (
            <li
              key={step.title}
              className="gh-card gh-rise-in sticky rounded-3xl border border-white/15 bg-[#241047] p-6 text-center shadow-2xl shadow-black/30 md:text-left"
              style={{ "--gh-delay": `${index * 0.12}s`, top: `${96 + index * 18}px` } as CSSProperties}
            >
              <div className="flex justify-center md:justify-start">
                <span className="gh-step-num inline-flex size-9 items-center justify-center rounded-full bg-[#c026d3] text-sm font-bold text-white" style={{ "--gh-delay": `${index * 0.6}s` } as CSSProperties} aria-hidden="true">
                  {formatNumber(index + 1, lang)}
                </span>
              </div>
              <h3 className="mt-4 font-semibold">{step.title}</h3>
              <p className="gh-deepband-muted mt-2 text-sm leading-relaxed">{step.description}</p>
            </li>
          ))}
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
            <CylinderMark className="h-7 w-5" />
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
            const Icon = REFILL_ICONS[index] ?? Repeat
            return (
              <li key={step.title} className="contents">
                <article
                  className={`gh-card gh-rise-in rounded-2xl border bg-card p-5 text-center shadow-sm transition-all duration-700 sm:text-left ${active === index ? "border-[#c026d3]/70 shadow-xl shadow-[#c026d3]/15 ring-2 ring-[#c026d3]/25 lg:-translate-y-2" : "border-border opacity-75"}`}
                  style={{ "--gh-delay": `${index * 0.12}s` } as CSSProperties}
                >
                  <div className="gh-live-icon mx-auto flex w-fit rounded-xl bg-[#c026d3]/10 p-2.5 sm:mx-0 dark:bg-fuchsia-400/10" style={{ "--gh-delay": `${index * 0.4}s` } as CSSProperties}>
                    <Icon className="size-5.5 text-[#c026d3] dark:text-fuchsia-300" aria-hidden="true" />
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
