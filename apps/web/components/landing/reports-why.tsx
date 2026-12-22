"use client"

import type { CSSProperties } from "react"
import { BadgeCheck, BarChart3, Coins, FileText, Gift, Headphones, Languages, Scale, ShieldCheck, Smartphone, Wallet } from "lucide-react"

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
        <div className="gh-rise-in gh-stat-band mt-12 grid grid-cols-2 lg:grid-cols-4" style={{ "--gh-delay": "0.2s" } as CSSProperties}>
          {[
            { value: 30, prefix: "", unit: bn ? "দিন FREE" : "days FREE", label: bn ? "প্রথম মাস সম্পূর্ণ ফ্রি" : "First month fully free", Icon: Gift, theme: "gh-stat-free" },
            { value: 499, prefix: "৳", unit: bn ? "টাকা / মাস" : "BDT / month", label: bn ? "তারপর মাত্র" : "Then only", Icon: Wallet, theme: "gh-stat-price" },
            { value: 24, prefix: "", unit: "/ 7", label: bn ? "WhatsApp support" : "WhatsApp support", Icon: Headphones, theme: "gh-stat-support" },
            { value: 100, prefix: "", unit: "%", label: bn ? "পয়সা পর্যন্ত নির্ভুল হিসাব" : "Accurate to the last poisha", Icon: BadgeCheck, theme: "gh-stat-exact" },
          ].map((stat, i) => (
            <div
              key={stat.label}
              className={`gh-stat ${stat.theme} p-5 text-center text-white sm:p-7`}
              style={{ "--gh-delay": `${i * 0.45}s` } as CSSProperties}
            >
              <span className="gh-stat-orb" aria-hidden="true" />
              <span className="gh-stat-icon gh-live-icon relative z-[2] mx-auto grid size-11 place-items-center rounded-2xl sm:size-12" style={{ "--gh-delay": `${i * 0.4}s` } as CSSProperties}>
                <stat.Icon className="size-5 sm:size-6" aria-hidden="true" />
              </span>
              <p className="relative z-[2] mt-3 flex flex-wrap items-baseline justify-center gap-x-1.5 leading-none font-black tracking-tight">
                <span className="text-[clamp(1.9rem,8vw,3rem)] whitespace-nowrap">
                  {stat.prefix}<CountUp value={stat.value} durationMs={1500} />
                </span>
                <span className="text-[clamp(0.72rem,3vw,1rem)] font-extrabold whitespace-nowrap opacity-95">{stat.unit}</span>
              </p>
              <p className="relative z-[2] mx-auto mt-2 max-w-[16ch] text-[11px] leading-snug font-semibold text-white/85 sm:text-xs">{stat.label}</p>
              <span className="gh-stat-bar relative z-[2] mx-auto mt-4 block h-1 w-12 overflow-hidden rounded-full bg-white/25" aria-hidden="true">
                <span className="block h-full rounded-full bg-white/90" />
              </span>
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
                className="gh-card gh-rise-in rounded-2xl border border-border bg-card p-5 text-center shadow-sm transition-all duration-500 hover:-translate-y-1.5 hover:border-[#c026d3]/50 hover:shadow-xl hover:shadow-[#c026d3]/10 sm:text-left"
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
