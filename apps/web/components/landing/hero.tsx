"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { ArrowRight, ChevronDown, Factory, Languages, MessageCircle, Play, Smartphone } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { CylinderMark } from "@/components/landing/cylinder-art"
import { useLanguage } from "@/components/landing/language"
import { useSession } from "@/lib/auth-client"
import { prewarmBackend, signInToDemo } from "@/lib/demo-login"
import { CylinderLoader } from "@/components/cylinder-loader"
import { setPendingToast } from "@/components/toast"

const LPG_BRANDS = [
  { name: "Bashundhara", src: "/brands/bashundhara.png" },
  { name: "Jamuna", src: "/brands/jamuna.png" },
  { name: "Omera", src: "/brands/omera.png" },
  { name: "Totalgaz", src: "/brands/totalgaz.png" },
  { name: "Beximco", src: "/brands/beximco.png" },
  { name: "Delta", src: "/brands/delta.png" },
  { name: "Aygaz", src: "/brands/aygaz.png" },
  { name: "Fresh", src: "/brands/fresh.png" },
  { name: "BM Energy", src: "/brands/bm.png" },
  { name: "Navana", src: "/brands/navana.png" },
  { name: "Petromax", src: "/brands/petromax.png" },
  { name: "Sena", src: "/brands/sena.png" },
  { name: "Laugfs", src: "/brands/laugfs.png" },
]

const HEADLINES = {
  bn: [
    "গোডাউনের স্টক — কোন ব্র্যান্ড কয়টা, সব চোখের সামনে।",
    "রিফিলের হিসাব — খালি গেল, ভরা এলো, এক পয়সাও হারাবে না।",
    "বাকি আদায় — কার কাছে কত, সব পরিষ্কার।",
  ],
  en: [
    "Godown stock — every brand, every cylinder, always in sight.",
    "Refill hisab — empties out, fulls in, nothing ever lost.",
    "Due collection — who owes how much, always clear.",
  ],
} as const

export function Hero() {
  const { t, lang } = useLanguage()
  const [headline, setHeadline] = useState(0)

  // Rotating headline — a new line every 3.6s, fade + slide up.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const id = setInterval(() => setHeadline((i) => (i + 1) % HEADLINES.bn.length), 3600)
    return () => clearInterval(id)
  }, [])
  const h = t.hero
  // Same client-side session check as the header: a signed-in dealer gets
  // a straight door back into the app instead of another trip to /login.
  // Until the session resolves we render the logged-out CTA (the neutral
  // default), so the static page never flashes the wrong state.
  const { data: session, isPending } = useSession()
  const loggedIn = !isPending && Boolean(session?.user)
  const [demoOpening, setDemoOpening] = useState(false)
  const [demoError, setDemoError] = useState(false)
  const demoRef = useRef(false)

  // Wake the free backend while the dealer reads the hero, so the demo
  // button opens fast instead of waiting on a cold server.
  useEffect(() => {
    prewarmBackend()
  }, [])

  /** Demo button: direct demo sign-in → dashboard. No login page, no scroll. */
  const openDemo = async () => {
    if (demoRef.current) return
    if (loggedIn) {
      window.location.assign("/dashboard")
      return
    }
    demoRef.current = true
    setDemoError(false)
    setDemoOpening(true)
    if (await signInToDemo()) {
      setPendingToast("success", t.auth.login.demoWelcomeToast)
      window.location.assign("/dashboard")
      return
    }
    demoRef.current = false
    setDemoOpening(false)
    setDemoError(true)
  }

  const trustPoints = [
    { icon: Factory, label: h.trust1 },
    { icon: Languages, label: h.trust2 },
    { icon: Smartphone, label: h.trust3 },
  ]

  return (
    <section className="gh-hero-shell relative overflow-hidden border-b border-border">
      {/* Unique hero backdrop (no square grid): warm flame glow + bottle-green
          aurora blobs drifting slowly, with dashed dealer route lines —
          godown → plant → customer — flowing underneath the copy. */}
      <div aria-hidden="true" className="gh-hero-aurora pointer-events-none absolute inset-0" />
      <svg
        aria-hidden="true"
        className="gh-hero-routes pointer-events-none absolute inset-0 h-full w-full"
        viewBox="0 0 1440 720"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <path className="gh-route gh-route-a" d="M-40 560 C 240 470, 360 640, 640 540 S 1120 380, 1500 470" />
        <path className="gh-route gh-route-b" d="M-40 640 C 300 560, 520 700, 820 600 S 1240 470, 1500 560" />
        <path className="gh-route gh-route-c" d="M180 -40 C 260 180, 120 320, 300 520 S 560 720, 520 780" />
        <circle className="gh-route-node" cx="640" cy="540" r="5" />
        <circle className="gh-route-node gh-route-node-b" cx="1120" cy="438" r="4" />
        <circle className="gh-route-node gh-route-node-c" cx="300" cy="520" r="4" />
      </svg>
      <div aria-hidden="true" className="gh-hero-orb gh-hero-orb-a pointer-events-none absolute" />
      <div aria-hidden="true" className="gh-hero-orb gh-hero-orb-b pointer-events-none absolute" />
      <div aria-hidden="true" className="gh-hero-orb gh-hero-orb-c pointer-events-none absolute" />
      <CylinderMark className="gh-hero-cylinder pointer-events-none absolute -right-8 top-24 hidden w-56 opacity-[0.06] lg:block xl:right-16" />

      {/* Dealer-vocabulary marquee — very top of the hero. */}
      <div className="relative border-b border-border bg-muted/50 py-3.5">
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

      <div className="relative mx-auto w-full max-w-7xl px-4 pt-14 sm:px-6 sm:pt-20 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          {/* Copy — left-aligned editorial column on desktop */}
          <div className="text-center lg:col-span-6 lg:text-left">
            <p className="gh-hero-in inline-flex items-center gap-2.5">
              <span className="gh-stamp gh-stamp-sway gh-badge-shine inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-bold tracking-widest text-[#c026d3] uppercase dark:text-fuchsia-200">
                <span aria-hidden="true" className="gh-badge-dot shrink-0" />
                {h.stamp}
              </span>
            </p>

            <h1 className="mt-6 text-[3.35rem] leading-[1.04] font-black tracking-tight text-balance sm:text-6xl xl:text-7xl">
              <span className="gh-hero-word" style={{ animationDelay: "0.1s" }}>{h.titleA}</span>{" "}
              <span className="gh-hero-word text-[#c026d3] dark:text-fuchsia-300" style={{ animationDelay: "0.26s" }}>{h.titleB}</span>{" "}
              <span className="gh-hero-word" style={{ animationDelay: "0.42s" }}>{h.titleC}</span>{" "}
              <span className="gh-hero-word text-emerald-600 italic dark:text-emerald-300" style={{ animationDelay: "0.58s" }}>{h.titleD}</span>
            </h1>

            {/* Rotating line alongside the headline — headline itself stays. */}
            <div className="mt-5 flex min-h-8 items-center justify-center gap-3 lg:justify-start">
              <span aria-hidden="true" className="hidden h-px w-10 bg-emerald-500/60 sm:block" />
              <p key={`${lang}-${headline}`} className="gh-headline-rotate text-lg font-bold text-emerald-600 sm:text-xl dark:text-emerald-300">
                {HEADLINES[lang][headline]}
              </p>
            </div>
            <div aria-hidden="true" className="mt-2 flex items-center justify-center gap-1.5 lg:justify-start">
              {HEADLINES.bn.map((_, i) => (
                <span key={i} className={`h-1.5 rounded-full transition-all duration-500 ${i === headline ? "w-7 bg-emerald-500" : "w-1.5 bg-muted-foreground/30"}`} />
              ))}
            </div>

            <p className="gh-hero-in-delay-2 mx-auto mt-6 max-w-xl text-base leading-relaxed text-pretty text-muted-foreground sm:text-lg lg:mx-0">
              {h.sub}
            </p>

            <div className="gh-hero-in-delay-2 mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row lg:justify-start">
              <Button
                size="lg"
                className="gh-btn gh-neon-cta group h-12 rounded-[15px] px-7 text-base font-bold text-white"
                render={<Link href={loggedIn ? "/dashboard" : "/signup"} />}
              >
                {loggedIn ? t.nav.dashboard : h.ctaPrimary}
                <ArrowRight aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-1" />
              </Button>
              {/* View demo — direct demo sign-in, straight to the dashboard. */}
              <button
                type="button"
                onClick={openDemo}
                disabled={demoOpening}
                className="group inline-flex h-12 cursor-pointer items-center gap-3 rounded-[15px] border-[1.5px] border-emerald-500/60 bg-emerald-400/10 py-1.5 pr-7 pl-1.5 text-base font-bold text-emerald-700 shadow-[0_0_24px_rgba(16,185,129,0.30)] backdrop-blur-md transition-all hover:-translate-y-0.5 hover:bg-emerald-400/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-wait disabled:opacity-80 dark:text-emerald-200"
              >
                <span className="relative flex size-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-emerald-600 text-white shadow-md shadow-emerald-500/40 transition-transform duration-300 group-hover:scale-110">
                  <span aria-hidden="true" className="gh-ring-pulse absolute inset-0 rounded-full border-2 border-[#c026d3]/50 dark:border-fuchsia-400/50" />
                  {demoOpening ? (
                    <CylinderLoader size={26} />
                  ) : (
                    <Play className="relative ml-0.5 size-4 fill-current" aria-hidden="true" />
                  )}
                </span>
                {demoOpening ? t.auth.login.demoSubmitting : h.demo}
              </button>
            </div>

            {demoError && (
              <p role="alert" className="mt-4 text-sm font-semibold text-rose-600 dark:text-rose-300">
                {t.auth.login.demoError}
              </p>
            )}

            <ul className="mt-10 flex flex-wrap items-center justify-center gap-x-7 gap-y-3 lg:justify-start">
              {trustPoints.map((point, index) => (
                <li
                  key={point.label}
                  className="gh-animate-chip flex items-center gap-2 text-sm font-medium text-foreground"
                  style={{ animationDelay: `${0.55 + index * 0.12}s` }}
                >
                  <point.icon className="size-4.5 shrink-0 text-[#7c3aed] dark:text-emerald-300" aria-hidden="true" />
                  {point.label}
                </li>
              ))}
              {/* 24/7 support — the one trust point that is also a door: straight into WhatsApp. */}
              <li className="gh-animate-chip flex items-center text-sm font-medium" style={{ animationDelay: "0.91s" }}>
                <a
                  href="https://wa.me/8801608941748"
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2 rounded text-foreground underline decoration-[#7c3aed]/40 underline-offset-4 transition-colors hover:text-[#7c3aed] hover:decoration-[#7c3aed] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:hover:text-emerald-300"
                >
                  <MessageCircle className="size-4.5 shrink-0 text-[#7c3aed] dark:text-emerald-300" aria-hidden="true" />
                  {h.trust4}
                </a>
              </li>
            </ul>
          </div>

          {/* Dashboard mock with hand-placed accent chips. */}
          <div id="demo" className="gh-hero-demo relative scroll-mt-24 lg:col-span-6">
            {/* Sabbir's promo video — always playing, muted loop.
                aspect-video matches the 16:9 file exactly, so nothing is cut
                on mobile or desktop. */}
            <div className="overflow-hidden rounded-3xl border border-border bg-black shadow-2xl">
              <video
                className="aspect-video w-full object-cover"
                src="/gashisab-hero.mp4"
                poster="/gashisab-hero-poster.jpg"
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                aria-label="GasHisab dashboard video"
              />
            </div>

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

      {/* LPG brand scroller — real logos, where the vocabulary marquee was. */}
      <div className="relative border-t border-border bg-muted/50 py-4">
        <p className="pb-3 text-center text-xs font-bold tracking-widest text-muted-foreground uppercase">
          Unlimited LPG brand support
        </p>
        <div className="gh-brand-mask overflow-hidden">
          <div className="gh-marquee-track gh-marquee-reverse flex w-max">
            {[false, true].map((hidden) => (
              <div key={String(hidden)} aria-hidden={hidden} className="flex shrink-0 items-center gap-3 pr-3">
                {LPG_BRANDS.map((brand) => (
                  <span
                    key={brand.name}
                    className="flex h-12 w-28 shrink-0 items-center justify-center rounded-xl border border-border bg-white px-3 shadow-sm"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={brand.src} alt={hidden ? "" : `${brand.name} LPG`} className="max-h-8 w-auto object-contain" loading="lazy" />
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
