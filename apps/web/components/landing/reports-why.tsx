"use client"

import type { CSSProperties } from "react"
import { BarChart3, Coins, FileText, Languages, Scale, ShieldCheck, Smartphone } from "lucide-react"

import { useLanguage } from "@/components/landing/language"
import { CountUp } from "@/components/landing/count-up"

const REPORT_ICONS = [BarChart3, Scale, FileText] as const
const WHY_ICONS = [Coins, Languages, Smartphone, ShieldCheck] as const

export function Reports() {
  const { t, lang } = useLanguage()
  const bn = lang === "bn"

  return (
    <section id="reports" aria-labelledby="reports-heading" className="relative scroll-mt-20 overflow-hidden border-b border-border bg-muted/40">
      <span
        aria-hidden="true"
        className="gh-outline-word pointer-events-none absolute -top-6 right-2 hidden text-[11rem] leading-none font-black select-none [font-family:var(--font-bn-display)] lg:block"
      >
        হিসাব
      </span>
      <div className="relative mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
        <div className="grid items-start gap-10 lg:grid-cols-[1fr_1.2fr] lg:gap-16">
          <div className="text-center lg:text-left">
            <p className="gh-rise-in text-sm font-bold tracking-wide text-[#7c3aed] dark:text-emerald-300">{t.reports.label}</p>
            <h2 id="reports-heading" className="gh-rise-in gh-heading-accent mt-2 text-4xl font-black tracking-tight text-balance sm:text-5xl">
              {t.reports.heading}
            </h2>
            <p className="gh-rise-in mt-4 leading-relaxed text-muted-foreground" style={{ "--gh-delay": "0.12s" } as CSSProperties}>{t.reports.body}</p>
            <ul className="mt-6 space-y-2.5 text-sm text-foreground">
              {t.reports.bullets.map((item, index) => (
                <li
                  key={item}
                  className="gh-rise-in flex items-center justify-center gap-2.5 lg:justify-start"
                  style={{ "--gh-delay": `${index * 0.08}s` } as CSSProperties}
                >
                  <span className="gh-dot-pulse size-1.5 shrink-0 rounded-full bg-[#7c3aed] dark:bg-emerald-400" style={{ "--gh-delay": `${index * 0.4}s` } as CSSProperties} aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="grid gap-5 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
            {t.reports.cards.map((point, index) => {
              const Icon = REPORT_ICONS[index] ?? BarChart3
              return (
                <article
                  key={point.title}
                  className="gh-card gh-rise-in rounded-2xl border border-border bg-card p-5 text-center shadow-sm transition-all duration-300 hover:-translate-y-1 sm:text-left hover:border-[#c026d3]/50 hover:shadow-xl hover:shadow-[#c026d3]/5 dark:hover:border-fuchsia-400/40"
                  style={{ "--gh-delay": `${index * 0.12}s` } as CSSProperties}
                >
                  <div className="flex justify-center sm:justify-start">
                    <span className="gh-live-icon inline-flex" style={{ "--gh-delay": `${index * 0.4}s` } as CSSProperties}><Icon className="size-6 text-[#7c3aed] dark:text-emerald-300" aria-hidden="true" /></span>
                  </div>
                  <h3 className="mt-3 font-semibold text-card-foreground">{point.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{point.description}</p>
                </article>
              )
            })}
          </div>
        </div>
        <div className="gh-rise-in mt-12 grid grid-cols-2 gap-4 lg:grid-cols-4" style={{ "--gh-delay": "0.2s" } as CSSProperties}>
          {[
            { value: 30, suffix: bn ? " দিন FREE" : " days FREE", label: bn ? "প্রথম মাস সম্পূর্ণ ফ্রি" : "First month fully free" },
            { value: 499, suffix: bn ? " টাকা/মাস" : " BDT/month", label: bn ? "তারপর মাত্র" : "Then only" },
            { value: 24, suffix: "/7", label: bn ? "WhatsApp support" : "WhatsApp support" },
            { value: 100, suffix: "%", label: bn ? "পয়সা পর্যন্ত নির্ভুল হিসাব" : "Accurate to the last poisha" },
          ].map((stat, i) => (
            <div key={stat.label} className="gh-card rounded-3xl border border-border bg-card p-5 text-center shadow-sm" style={{ "--gh-delay": `${i * 0.45}s` } as CSSProperties}>
              <p className="text-3xl font-black text-[#7c3aed] sm:text-4xl dark:text-emerald-300"><CountUp value={stat.value} durationMs={1500} />{stat.suffix}</p>
              <p className="mt-1 text-xs font-semibold text-muted-foreground">{stat.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export function WhyGasHisab() {
  const { t } = useLanguage()

  return (
    <section aria-labelledby="why-heading" className="gh-paper gh-aurora-section border-b border-border">
      <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="gh-rise-in text-sm font-bold tracking-wide text-[#c026d3] dark:text-fuchsia-300">{t.why.label}</p>
          <h2 id="why-heading" className="gh-rise-in gh-heading-accent gh-heading-center mt-2 text-4xl font-black tracking-tight text-balance sm:text-5xl">
            {t.why.heading}
          </h2>
          <p className="gh-rise-in mt-3 text-muted-foreground" style={{ "--gh-delay": "0.14s" } as CSSProperties}>{t.why.sub}</p>
        </div>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {t.why.items.map((point, index) => {
            const Icon = WHY_ICONS[index] ?? Coins
            return (
              <article
                key={point.title}
                className="gh-card gh-rise-in rounded-2xl border border-border bg-card p-5 text-center shadow-sm transition-shadow hover:shadow-md sm:text-left"
                style={{ "--gh-delay": `${index * 0.09}s` } as CSSProperties}
              >
                <div className="flex justify-center sm:justify-start">
                  <span className="gh-live-icon inline-flex" style={{ "--gh-delay": `${index * 0.4}s` } as CSSProperties}><Icon className="size-6 text-[#c026d3] dark:text-fuchsia-300" aria-hidden="true" /></span>
                </div>
                <h3 className="mt-3 font-semibold text-card-foreground">{point.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{point.description}</p>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
