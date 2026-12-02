"use client"

import Link from "next/link"
import { ArrowRight, ChevronDown, Factory, Languages, Play, Repeat, Smartphone } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { DashboardPreview } from "@/components/landing/dashboard-preview"
import { CylinderMark } from "@/components/landing/cylinder-art"
import { useLanguage } from "@/components/landing/language"

export function Hero() {
  const { t } = useLanguage()
  const h = t.hero

  const trustPoints = [
    { icon: Factory, label: h.trust1 },
    { icon: Languages, label: h.trust2 },
    { icon: Smartphone, label: h.trust3 },
  ]

  return (
    <section className="relative overflow-hidden border-b border-border">
      {/* Faint blueprint grid + one big hand-drawn cylinder watermark — no glow blobs */}
      <div aria-hidden="true" className="gh-hero-grid pointer-events-none absolute inset-0" />
      <CylinderMark className="pointer-events-none absolute -right-8 top-24 hidden w-56 opacity-[0.05] lg:block xl:right-16" />

      <div className="relative mx-auto w-full max-w-7xl px-4 pt-14 sm:px-6 sm:pt-20 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          {/* Copy — left-aligned editorial column on desktop */}
          <div className="text-center lg:col-span-6 lg:text-left">
            <p className="gh-hero-in inline-flex items-center gap-2.5">
              <span className="gh-stamp gh-stamp-sway inline-block rounded-md px-2 py-1 text-[11px] font-bold tracking-widest text-[#b3271e] uppercase dark:text-red-300">
                {h.stamp}
              </span>
            </p>

            <h1 className="mt-6 text-[3.35rem] leading-[1.04] font-black tracking-tight text-balance sm:text-6xl xl:text-7xl">
              <span className="gh-hero-word" style={{ animationDelay: "0.1s" }}>{h.titleA}</span>{" "}
              <span className="gh-hero-word text-[#b3271e] dark:text-red-400" style={{ animationDelay: "0.26s" }}>{h.titleB}</span>{" "}
              <span className="gh-hero-word" style={{ animationDelay: "0.42s" }}>{h.titleC}</span>{" "}
              <span className="gh-hero-word text-[#175c3a] italic dark:text-green-400" style={{ animationDelay: "0.58s" }}>{h.titleD}</span>
            </h1>

            <p className="gh-hero-in-delay-2 mx-auto mt-6 max-w-xl text-base leading-relaxed text-pretty text-muted-foreground sm:text-lg lg:mx-0">
              {h.sub}
            </p>

            <div className="gh-hero-in-delay-2 mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row lg:justify-start">
              <Button
                size="lg"
                className="group h-12 bg-[#175c3a] px-7 text-base font-semibold text-white shadow-lg shadow-[#175c3a]/25 transition-transform hover:-translate-y-0.5 hover:bg-[#12492e] dark:bg-green-700 dark:shadow-green-500/10 dark:hover:bg-green-600"
                render={<Link href="/login" />}
              >
                {h.ctaPrimary}
                <ArrowRight aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-1" />
              </Button>
              {/* Watch demo — scrolls to the live dashboard preview below. */}
              <a
                href="#demo"
                className="group inline-flex h-12 items-center gap-3 rounded-full border border-border bg-card py-1.5 pr-7 pl-1.5 text-base font-semibold text-foreground shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <span className="relative flex size-9 shrink-0 items-center justify-center rounded-full bg-[#b3271e] text-white shadow-md shadow-[#b3271e]/30 transition-transform duration-300 group-hover:scale-110 dark:bg-red-600">
                  <span aria-hidden="true" className="gh-ring-pulse absolute inset-0 rounded-full border-2 border-[#b3271e]/50 dark:border-red-400/50" />
                  <Play className="relative ml-0.5 size-4 fill-current" aria-hidden="true" />
                </span>
                {h.demo}
              </a>
            </div>

            <ul className="mt-10 flex flex-wrap items-center justify-center gap-x-7 gap-y-3 lg:justify-start">
              {trustPoints.map((point) => (
                <li key={point.label} className="flex items-center gap-2 text-sm font-medium text-foreground">
                  <point.icon className="size-4.5 shrink-0 text-[#175c3a] dark:text-green-400" aria-hidden="true" />
                  {point.label}
                </li>
              ))}
            </ul>
          </div>

          {/* Dashboard mock with hand-placed accent chips — the "demo" target
              the hero's Watch demo button scrolls to. */}
          <div id="demo" className="relative scroll-mt-24 lg:col-span-6">
            <div
              aria-hidden="true"
              className="gh-chip-float-a pointer-events-none absolute -top-5 left-2 z-10 hidden w-60 rounded-2xl border border-border bg-card/95 p-3.5 shadow-xl backdrop-blur md:block"
            >
              <p className="flex items-center gap-2 text-xs font-bold text-foreground">
                <span className="inline-flex rounded-lg bg-[#175c3a]/10 p-1.5 dark:bg-green-400/10">
                  <Repeat className="size-4 text-[#175c3a] dark:text-green-400" />
                </span>
                {h.chip1Title}
              </p>
              <p className="mt-1.5 text-xs leading-snug text-muted-foreground">{h.chip1Body}</p>
            </div>
            <div
              aria-hidden="true"
              className="gh-chip-float-b pointer-events-none absolute -bottom-5 right-2 z-10 hidden w-60 rounded-2xl border border-border bg-card/95 p-3.5 shadow-xl backdrop-blur md:block"
            >
              <p className="flex items-center gap-2 text-xs font-bold text-foreground">
                <span className="inline-flex rounded-lg bg-[#b3271e]/10 p-1.5 dark:bg-red-400/10">
                  <Factory className="size-4 text-[#b3271e] dark:text-red-400" />
                </span>
                {h.chip2Title}
              </p>
              <p className="mt-1.5 text-xs leading-snug text-muted-foreground">{h.chip2Body}</p>
            </div>

            <DashboardPreview />
          </div>
        </div>

        {/* Scroll cue — a slow bob pointing down to the features. */}
        <div className="flex justify-center pt-2 pb-12 sm:pb-14 [@media(max-height:560px)]:hidden">
          <a
            href="#features"
            aria-label={t.nav.features}
            className="gh-scroll-cue inline-flex size-10 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow-sm transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <ChevronDown className="size-5" aria-hidden="true" />
          </a>
        </div>
      </div>

      {/* Dealer-vocabulary marquee */}
      <div className="relative border-t border-border bg-muted/50 py-3.5">
        <div className="overflow-hidden" role="presentation">
          <div className="gh-marquee-track flex w-max">
            {[false, true].map((hidden) => (
              <div key={String(hidden)} aria-hidden={hidden} className="flex shrink-0 items-center">
                {t.marquee.map((item) => (
                  <span key={item} className="flex items-center text-sm font-semibold whitespace-nowrap text-foreground">
                    <span className="px-5">{item}</span>
                    <CylinderMark className="h-5 w-3.5" />
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
