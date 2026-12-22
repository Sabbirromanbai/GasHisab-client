"use client"

import type { CSSProperties } from "react"
import Link from "next/link"
import { ArrowRight, ChevronDown, MessageCircle } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { CylinderMark } from "@/components/landing/cylinder-art"
import { useLanguage } from "@/components/landing/language"
import { LOGO_DATA_URI } from "@/components/landing/logo-data"
import { useSession } from "@/lib/auth-client"

export function StartCta() {
  const { t } = useLanguage()
  const c = t.cta
  const { data: session, isPending } = useSession()
  const loggedIn = !isPending && Boolean(session?.user)

  return (
    <section aria-labelledby="cta-heading" className="gh-aurora-section border-b border-border bg-muted/40">
      <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
        <div className="gh-card gh-cta-glow gh-rise-in relative mx-auto max-w-3xl overflow-hidden rounded-3xl border border-[#7c3aed]/30 bg-card px-6 py-12 text-center shadow-sm sm:px-12">
          <CylinderMark className="gh-animate-float pointer-events-none absolute -bottom-6 -left-4 w-20 opacity-[0.12]" />
          <CylinderMark className="gh-animate-float-slow pointer-events-none absolute -right-4 -top-6 w-20 rotate-12 opacity-[0.12]" />
          <p className="gh-rise-in text-sm font-bold tracking-wide text-[#7c3aed] dark:text-emerald-300">{c.label}</p>
          <h2 id="cta-heading" className="gh-rise-in gh-heading-accent gh-heading-center mt-3 text-4xl font-black tracking-tight text-balance sm:text-5xl">
            {c.heading}
          </h2>
          <p className="mx-auto mt-4 max-w-xl leading-relaxed text-muted-foreground">{c.body}</p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button
              size="lg"
              className="gh-btn group h-11 bg-[#7c3aed] px-6 text-base text-white hover:bg-[#6d28d9] dark:bg-violet-600 dark:hover:bg-violet-500"
              render={<Link href={loggedIn ? "/dashboard" : "/signup"} />}
            >
              {loggedIn ? t.nav.dashboard : c.primary}
              <ArrowRight aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-1" />
            </Button>
            <Button size="lg" variant="outline" className="gh-btn h-11 px-6 text-base" render={<a href="#faq" />}>
              {c.secondary}
            </Button>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">{c.note}</p>
        </div>
      </div>
    </section>
  )
}

export function Faq() {
  const { t } = useLanguage()

  return (
    <section id="faq" aria-labelledby="faq-heading" className="gh-aurora-section scroll-mt-20 border-b border-border">
      <div className="mx-auto w-full max-w-4xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
        <div className="text-center sm:text-left">
          <p className="gh-rise-in text-sm font-bold tracking-wide text-[#7c3aed] dark:text-emerald-300">{t.faq.label}</p>
          <h2 id="faq-heading" className="gh-rise-in gh-heading-accent mt-2 text-4xl font-black tracking-tight text-balance sm:text-5xl">
            {t.faq.heading}
          </h2>
        </div>
        <div className="mt-10 space-y-3">
          {t.faq.items.map((faq, index) => (
            <details
              key={faq.q}
              open={index===0}
              className="gh-card gh-faq gh-rise-in group rounded-2xl border border-border bg-card px-5 shadow-sm"
              style={{ "--gh-delay": `${Math.min(index * 0.07, 0.35)}s` } as CSSProperties}
            >
              <summary className="flex cursor-pointer list-none items-center justify-center gap-4 py-4 text-center font-semibold text-card-foreground sm:justify-between sm:text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
                {faq.q}
                <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <div className="gh-faq-body"><p className="overflow-hidden pb-5 text-center text-sm leading-relaxed text-muted-foreground sm:text-left">{faq.a}</p></div>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}

export function SiteFooter() {
  const { t, lang } = useLanguage()
  const year = new Date().getFullYear()
  const yearText = lang === "bn" ? year.toLocaleString("bn-BD").replace(/,/g, "") : String(year)

  const productHrefs = ["#features", "#how-it-works", "#refill-workflow", "#reports"]

  return (
    <footer className="bg-background">
      <div className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col items-center gap-10 text-center md:flex-row md:items-start md:justify-between md:text-left">
          <div className="gh-rise-in flex max-w-sm flex-col items-center md:items-start">
            <Link href="/" className="flex items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" aria-label={t.nav.home}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={LOGO_DATA_URI} alt="GasHisab logo" width={36} height={36} className="size-9 shrink-0 rounded-lg object-cover" />
              <span className="text-lg font-bold tracking-tight">
                <span className="text-[#7c3aed] dark:text-emerald-300">Gas</span>
                <span className="text-[#c026d3] dark:text-fuchsia-300">Hisab</span>
              </span>
            </Link>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t.footer.tagline}</p>
            <a
              href="https://wa.me/8801608941748"
              target="_blank"
              rel="noreferrer"
              className="mt-4 inline-flex items-center gap-2 rounded text-sm font-semibold text-foreground transition-colors hover:text-[#7c3aed] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:hover:text-emerald-300"
            >
              <MessageCircle className="size-4.5 shrink-0 text-[#7c3aed] dark:text-emerald-300" aria-hidden="true" />
              {t.footer.support} · {t.footer.supportNumber}
            </a>
          </div>

          <nav
            aria-label={t.footer.productTitle}
            className="gh-rise-in flex flex-col items-center text-sm md:items-start"
            style={{ "--gh-delay": "0.1s" } as CSSProperties}
          >
            <p className="font-semibold text-foreground">{t.footer.productTitle}</p>
            <ul className="mt-3 space-y-2 text-muted-foreground">
              {t.footer.productLinks.map((label, index) => (
                <li key={label}>
                  <a className="gh-footer-link rounded transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring" href={productHrefs[index]}>
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <nav
            aria-label={t.footer.startTitle}
            className="gh-rise-in flex flex-col items-center text-sm md:items-start"
            style={{ "--gh-delay": "0.2s" } as CSSProperties}
          >
            <p className="font-semibold text-foreground">{t.footer.startTitle}</p>
            <ul className="mt-3 space-y-2 text-muted-foreground">
              <li><Link className="gh-footer-link rounded transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring" href="/login">{t.footer.startLinks[0]}</Link></li>
              <li><Link className="gh-footer-link rounded transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring" href="/signup">{t.footer.startLinks[1]}</Link></li>
              <li><a className="gh-footer-link rounded transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring" href="#faq">{t.footer.startLinks[2]}</a></li>
            </ul>
          </nav>
        </div>

        <div
          className="gh-rise-in mt-10 flex flex-col items-center gap-2 border-t border-border pt-6 text-center text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:text-left"
          style={{ "--gh-delay": "0.3s" } as CSSProperties}
        >
          <p>© {yearText} GasHisab. {t.footer.rights}</p>
          <p>{t.footer.madeFor}</p>
        </div>

        {/* Oversized wordmark — the sign-off of a hand-built brand. */}
        <p
          aria-hidden="true"
          className="mt-8 text-center text-[19vw] leading-[0.85] font-black tracking-tight select-none [font-family:var(--font-display)] lg:text-[11rem]"
        >
          <span className="text-[#7c3aed]/10 dark:text-emerald-300/10">Gas</span>
          <span className="text-[#c026d3]/10 dark:text-fuchsia-300/10">Hisab</span>
        </p>
      </div>
    </footer>
  )
}
