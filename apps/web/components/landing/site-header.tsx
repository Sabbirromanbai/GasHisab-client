"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowRight, Menu } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { ThemeToggle } from "@/components/landing/theme-toggle"
import { LanguageToggle, useLanguage } from "@/components/landing/language"
import { LOGO_DATA_URI } from "@/components/landing/logo-data"
import { useSession } from "@/lib/auth-client"

export function SiteHeader() {
  const { t } = useLanguage()
  // Client-side session check only — the page stays statically generated.
  // Until the session resolves we render the logged-out buttons (the
  // neutral default); a signed-in visitor then sees the Dashboard CTA
  // swap in, never a "Login" button for an account they're already in.
  const { data: session, isPending } = useSession()
  const loggedIn = !isPending && Boolean(session?.user)
  const menuRef = React.useRef<HTMLDetailsElement>(null)
  const closeMenu = () => menuRef.current?.removeAttribute("open")

  const navLinks = [
    { href: "#features", label: t.nav.features },
    { href: "#how-it-works", label: t.nav.how },
    { href: "#refill-workflow", label: t.nav.refill },
    { href: "#reports", label: t.nav.reports },
    { href: "#pricing", label: t.nav.pricing },
    { href: "#faq", label: t.nav.faq },
  ]

  return (
    <header className="sticky top-0 z-50 border-b border-violet-500/20 bg-white/70 shadow-[0_8px_32px_rgba(124,58,237,0.10)] backdrop-blur-xl dark:border-white/10 dark:bg-[#160b2e]/70">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-2 px-3 sm:gap-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex shrink-0 items-center gap-2 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:gap-2.5" aria-label={t.nav.home}>
          {/* Embedded data-URI logo: renders even where the public JPG is absent. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={LOGO_DATA_URI} alt="GasHisab logo" width={36} height={36} className="size-9 shrink-0 rounded-full border-2 border-white/70 bg-white object-cover shadow-[0_0_0_3px_rgba(168,85,247,0.25),0_0_20px_rgba(168,85,247,0.55)] sm:size-10" />
          <span className="inline text-[15px] font-bold tracking-tight whitespace-nowrap sm:text-lg">
            <span className="text-[#7c3aed] dark:text-emerald-300">Gas</span>
            <span className="text-emerald-600 dark:text-emerald-300">Hisab</span>
          </span>
        </Link>

        <nav aria-label={t.nav.primary} className="ml-6 hidden items-center gap-1 lg:flex">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <LanguageToggle />
          {/* Theme toggle stays visible at EVERY width — the user asked for
              it on mobile too, so it is never hidden or moved to the menu. */}
          <ThemeToggle />
          {loggedIn ? (
            /* Signed in: one clear way back into the app, visible at every
               width — same slot the Login button held. */
            <Button
              size="lg"
              className="gh-btn gh-neon-cta group h-9 px-2 text-sm font-semibold whitespace-nowrap text-white sm:px-4"
              render={<Link href="/dashboard" />}
            >
              {t.nav.dashboard}
              <ArrowRight aria-hidden="true" className="hidden transition-transform duration-300 group-hover:translate-x-1 min-[420px]:block" />
            </Button>
          ) : (
            <>
              {/* Login stays visible at every width — never buried in the menu. */}
              <Button
                variant="outline"
                className="gh-btn gh-btn-auto gh-login-pulse h-9 px-2 text-sm font-semibold whitespace-nowrap sm:px-4"
                render={<Link href="/login" />}
              >
                {t.nav.login}
              </Button>
              <Button size="lg" className="gh-btn gh-neon-cta group hidden text-white xl:inline-flex" render={<Link href="/signup" />}>
                {t.nav.cta}
                <ArrowRight aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-1" />
              </Button>
            </>
          )}

          <details ref={menuRef} className="relative lg:hidden">
            <summary
              aria-label={t.nav.menu}
              className="inline-flex size-9 cursor-pointer list-none items-center justify-center rounded-full border border-violet-500/25 bg-white/60 backdrop-blur-md transition-colors hover:bg-violet-500/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:border-white/15 dark:bg-white/10 [&::-webkit-details-marker]:hidden"
            >
              <Menu className="size-4.5" aria-hidden="true" />
            </summary>
            <nav aria-label={t.nav.mobile} className="gh-glass absolute right-0 mt-2 w-56 rounded-2xl p-2">
              {navLinks.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={closeMenu}
                  className="block rounded-lg px-3 py-2 text-sm font-medium text-popover-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
                >
                  {link.label}
                </a>
              ))}
              <a
                href={loggedIn ? "/dashboard" : "/signup"}
                onClick={closeMenu}
                className="gh-btn gh-neon-cta mt-1 block rounded-lg px-3 py-2 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-ring"
              >
                {loggedIn ? t.nav.dashboard : t.nav.cta}
              </a>
            </nav>
          </details>
        </div>
      </div>
    </header>
  )
}
