"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowRight, Download, Menu, Smartphone, X } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { ThemeToggle } from "@/components/landing/theme-toggle"
import { LanguageToggle, useLanguage } from "@/components/landing/language"
import { LOGO_DATA_URI } from "@/components/landing/logo-data"
import { useSession } from "@/lib/auth-client"
import { APK_DOWNLOAD_URL } from "@/components/landing/app-download"

export function SiteHeader() {
  const { t } = useLanguage()
  // Client-side session check only — the page stays statically generated.
  // Until the session resolves we render the logged-out buttons (the
  // neutral default); a signed-in visitor then sees the Dashboard CTA
  // swap in, never a "Login" button for an account they're already in.
  const { data: session, isPending } = useSession()
  const loggedIn = !isPending && Boolean(session?.user)
  const [menuOpen, setMenuOpen] = React.useState(false)
  const closeMenu = React.useCallback(() => setMenuOpen(false), [])
  const menuWrapRef = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") closeMenu() }
    // Tap/click ANYWHERE outside the menu closes it. (A fixed backdrop
    // alone fails here: the header's backdrop-blur makes fixed children
    // position relative to the header, not the viewport.)
    const onPointer = (e: PointerEvent) => {
      if (!menuWrapRef.current?.contains(e.target as Node)) closeMenu()
    }
    window.addEventListener("keydown", onKey)
    document.addEventListener("pointerdown", onPointer, true)
    return () => { window.removeEventListener("keydown", onKey); document.removeEventListener("pointerdown", onPointer, true) }
  }, [menuOpen, closeMenu])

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

          <div ref={menuWrapRef} className="relative lg:hidden">
            <button type="button" aria-label={t.nav.menu} aria-expanded={menuOpen} onClick={() => setMenuOpen(v=>!v)}
              className="inline-flex size-10 cursor-pointer items-center justify-center rounded-full border border-violet-500/30 bg-white shadow-sm transition hover:bg-violet-50 dark:border-white/20 dark:bg-white/10 dark:text-white">
              {menuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
            {menuOpen && <>
              {/* Full-screen backdrop: tap anywhere outside to close */}
              <button type="button" aria-label="Close menu" onClick={closeMenu} className="fixed inset-0 z-40 cursor-default bg-[#160b2e]/45 backdrop-blur-[2px]" />
              <nav aria-label={t.nav.mobile} className="gh-menu-panel absolute right-0 z-50 mt-3 w-72 overflow-hidden rounded-3xl border border-violet-200 bg-white p-2.5 shadow-[0_28px_70px_-18px_rgba(76,29,149,0.45)] dark:border-white/15 dark:bg-[#1e0a45]">
                <div className="mb-1 flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-violet-600 via-fuchsia-500 to-emerald-500 px-3.5 py-3 text-white">
                  <Smartphone className="size-5 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-black leading-tight">{t.app.apk}</p>
                    <p className="truncate text-xs text-white/85">{t.app.label}</p>
                  </div>
                </div>
                <a href={APK_DOWNLOAD_URL} download onClick={closeMenu} className="mb-1 flex items-center gap-3 rounded-2xl bg-emerald-50 px-3.5 py-3 text-[15px] font-bold text-emerald-800 transition hover:bg-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200">
                  <Download className="size-5 shrink-0" /> {t.app.apk}
                  <span className="ml-auto rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-black text-white">APK</span>
                </a>
                <a href="#app" onClick={closeMenu} className="mb-2 flex items-center gap-3 rounded-2xl px-3.5 py-3 text-[15px] font-semibold text-slate-800 transition hover:bg-violet-50 dark:text-white dark:hover:bg-white/10">
                  <Smartphone className="size-5 shrink-0 text-violet-600 dark:text-emerald-300" /> {t.app.install}
                </a>
                <div className="mx-2 border-t border-slate-200 dark:border-white/10" />
                {navLinks.map((link) => (
                  <a key={link.href} href={link.href} onClick={closeMenu} className="block rounded-xl px-3.5 py-2.5 text-[15px] font-semibold text-slate-800 transition hover:bg-violet-50 hover:text-violet-700 dark:text-white dark:hover:bg-white/10">
                    {link.label}
                  </a>
                ))}
                <a href={loggedIn ? "/dashboard" : "/signup"} onClick={closeMenu} className="gh-btn gh-neon-cta mt-2 block rounded-2xl px-3.5 py-3 text-center text-[15px] font-bold text-white">
                  {loggedIn ? t.nav.dashboard : t.nav.cta}
                </a>
              </nav>
            </>}
          </div>
        </div>
      </div>
    </header>
  )
}
