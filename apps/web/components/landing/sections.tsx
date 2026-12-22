"use client"

import type { CSSProperties } from "react"

import {
  AlertTriangle,
  Banknote,
  BarChart3,
  BookOpen,
  Boxes,
  ClipboardList,
  Receipt,
  RefreshCw,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react"

import { useLanguage } from "@/components/landing/language"
import { Reveal } from "@/components/landing/reveal"

const PAIN_ICONS = [BookOpen, AlertTriangle, RefreshCw, Wallet] as const
const FEATURE_ICONS = [Users, RefreshCw, Banknote, ClipboardList, Boxes, Receipt, BarChart3, TrendingUp] as const
const NUMERALS = {
  en: ["01", "02", "03", "04", "05", "06", "07", "08"],
  bn: ["০১", "০২", "০৩", "০৪", "০৫", "০৬", "০৭", "০৮"],
} as const

export function PainSolution() {
  const { t, lang } = useLanguage()

  return (
    <section aria-labelledby="pain-heading" className="gh-paper border-b border-border">
      <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:flex-wrap sm:items-end sm:justify-between sm:text-left">
          <div className="max-w-2xl">
            <p className="text-sm font-bold tracking-wide text-[#c026d3] dark:text-fuchsia-300">{t.pain.label}</p>
            <h2 id="pain-heading" className="mt-2 text-4xl font-black tracking-tight text-balance sm:text-5xl">
              {t.pain.heading}
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">{t.pain.side}</p>
        </div>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {t.pain.items.map((item, index) => {
            const Icon = PAIN_ICONS[index] ?? BookOpen
            return (
              <Reveal key={item.pain} delay={index * 110} className={`h-full ${index % 2 === 1 ? "lg:mt-6" : ""}`}>
                <article
                  className="gh-pain-card group relative h-full overflow-hidden rounded-3xl border border-border bg-card p-6 text-center shadow-sm sm:text-left"
                  style={{ "--gh-tilt": index % 2 === 1 ? "0.7deg" : "-0.7deg", "--gh-delay": `${index * 0.45}s` } as CSSProperties}
                >
                  <span className="gh-pain-bar" aria-hidden="true" />
                  <div className="relative flex items-start justify-center sm:justify-between">
                    <span className="gh-pain-icon inline-flex rounded-2xl bg-gradient-to-br from-[#c026d3]/15 via-[#c026d3]/8 to-[#7c3aed]/12 p-3 ring-1 ring-[#c026d3]/15 dark:from-fuchsia-400/15 dark:to-emerald-400/10 dark:ring-fuchsia-400/20">
                      <Icon className="size-6 text-[#c026d3] dark:text-fuchsia-300" aria-hidden="true" />
                    </span>
                    <span className="gh-pain-num hidden font-mono text-sm font-black text-muted-foreground/70 sm:block" aria-hidden="true">
                      {NUMERALS[lang][index]}
                    </span>
                  </div>
                  <h3 className="relative mt-4 font-semibold text-card-foreground">{item.pain}</h3>
                  <p className="relative mt-2 text-sm leading-relaxed text-muted-foreground">{item.solution}</p>
                </article>
              </Reveal>
            )
          })}
        </div>
      </div>
    </section>
  )
}

export function Features() {
  const { t, lang } = useLanguage()

  return (
    <section id="features" aria-labelledby="features-heading" className="scroll-mt-20 border-b border-border">
      <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
        <div className="mx-auto max-w-2xl text-center sm:mx-0 sm:text-left">
          <p className="text-sm font-bold tracking-wide text-[#7c3aed] dark:text-emerald-300">{t.features.label}</p>
          <h2 id="features-heading" className="mt-2 text-4xl font-black tracking-tight text-balance sm:text-5xl">
            {t.features.heading}
          </h2>
          <p className="mt-3 text-muted-foreground">{t.features.sub}</p>
        </div>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {t.features.items.map((feature, index) => {
            const Icon = FEATURE_ICONS[index] ?? Boxes
            return (
              <Reveal key={feature.title} delay={index * 70} className={`h-full ${index === 0 ? "sm:col-span-2" : ""}`}>
                <article
                  className="gh-card group h-full rounded-2xl border border-border bg-card p-5 text-center shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-[#7c3aed]/60 sm:text-left hover:shadow-xl hover:shadow-[#1e0a45]/10 dark:hover:border-emerald-400/50 dark:hover:shadow-violet-500/5"
                >
                  <div className="flex items-start justify-center sm:justify-between">
                    <div className="inline-flex rounded-xl bg-[#7c3aed]/10 p-2.5 transition-transform duration-300 group-hover:scale-110 dark:bg-emerald-400/10">
                      <Icon className="size-5.5 text-[#7c3aed] dark:text-emerald-300" aria-hidden="true" />
                    </div>
                    <span className="hidden font-mono text-xs font-bold text-muted-foreground sm:block" aria-hidden="true">
                      {NUMERALS[lang][index]}
                    </span>
                  </div>
                  <h3 className="mt-4 font-semibold text-card-foreground">{feature.title}</h3>
                  <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">{feature.description}</p>
                </article>
              </Reveal>
            )
          })}
        </div>
      </div>
    </section>
  )
}
