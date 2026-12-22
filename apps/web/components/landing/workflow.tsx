"use client"

import type { CSSProperties } from "react"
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
        <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:flex-wrap sm:items-end sm:justify-between sm:text-left">
          <div className="max-w-2xl">
            <p className="text-sm font-bold tracking-wide text-[#10b981]">{t.how.label}</p>
            <h2 id="how-heading" className="mt-2 text-4xl font-black tracking-tight text-balance sm:text-5xl">
              {t.how.heading}
            </h2>
          </div>
          <CylinderMark className="hidden h-20 w-14 opacity-90 md:block" />
        </div>
        <ol className="mt-12 grid gap-5 md:grid-cols-3">
          {t.how.steps.map((step, index) => (
            <li
              key={step.title}
              className="gh-card gh-rise-in rounded-2xl border border-white/15 bg-white/[0.06] p-6 text-center md:text-left"
              style={{ "--gh-delay": `${index * 0.12}s` } as CSSProperties}
            >
              <div className="flex justify-center md:justify-start">
                <span className="inline-flex size-9 items-center justify-center rounded-full bg-[#c026d3] text-sm font-bold text-white" aria-hidden="true">
                  {formatNumber(index + 1, lang)}
                </span>
              </div>
              <h3 className="mt-4 font-semibold">{step.title}</h3>
              <p className="gh-deepband-muted mt-2 text-sm leading-relaxed">{step.description}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

export function RefillWorkflow() {
  const { t } = useLanguage()

  return (
    <section id="refill-workflow" aria-labelledby="refill-heading" className="scroll-mt-20 border-b border-border">
      <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="flex items-center justify-center gap-2 text-sm font-bold tracking-wide text-[#c026d3] dark:text-fuchsia-300">
            <CylinderMark className="h-7 w-5" />
            {t.refill.label}
          </p>
          <h2 id="refill-heading" className="mt-2 text-4xl font-black tracking-tight text-balance sm:text-5xl">
            {t.refill.heading}
          </h2>
          <p className="mt-3 text-muted-foreground">{t.refill.sub}</p>
        </div>

        <RefillRouteLine className="mx-auto mt-10 hidden h-6 w-full max-w-5xl text-[#c026d3] dark:text-fuchsia-300 sm:block" />

        <ol className="mt-10 grid items-stretch gap-5 sm:grid-cols-2 lg:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr] lg:gap-3">
          {t.refill.steps.map((step, index) => {
            const Icon = REFILL_ICONS[index] ?? Repeat
            return (
              <li key={step.title} className="contents">
                <article
                  className="gh-card gh-rise-in rounded-2xl border border-border bg-card p-5 text-center shadow-sm sm:text-left"
                  style={{ "--gh-delay": `${index * 0.12}s` } as CSSProperties}
                >
                  <div className="mx-auto flex w-fit rounded-xl bg-[#c026d3]/10 p-2.5 sm:mx-0 dark:bg-fuchsia-400/10">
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
                    <ArrowRight className="size-5 text-muted-foreground" />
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
