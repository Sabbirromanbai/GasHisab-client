"use client"

import Link from "next/link"
import { Check } from "lucide-react"

import { LOGO_DATA_URI } from "@/components/landing/logo-data"
import { ThemeToggle } from "@/components/landing/theme-toggle"
import { AuthLanguageToggle, useAuthLanguage } from "@/components/auth-language"

/**
 * Shared frame for /login, /signup and /forgot-password — Glass Neon
 * (violet/emerald) theme from the approved final preview: aurora backdrop,
 * one clean glass card, a small real LPG cylinder on the stage side, and
 * বাং/EN + light/dark switches together in the clean top bar. Heading,
 * subheading and panel points come from the auth dictionary; the language
 * choice is the site-wide "gh-lang" one.
 */
export function AuthShell({
  variant,
  children,
}: {
  variant: "login" | "signup" | "forgot" | "reset"
  children: React.ReactNode
}) {
  const { t } = useAuthLanguage()
  const copy =
    variant === "login"
      ? t.auth.login
      : variant === "signup"
        ? t.auth.signup
        : variant === "reset"
          ? { heading: t.auth.reset.heading, subheading: t.auth.reset.body }
          : { heading: t.auth.forgot.heading, subheading: t.auth.forgot.body }

  return (
    <div className="relative min-h-svh overflow-hidden bg-[#f1efff] text-foreground [font-family:var(--font-body),var(--font-bn-body),sans-serif] dark:bg-[#160b2e] dark:text-white">
      {/* Aurora backdrop — violet / emerald / fuchsia glows */}
      <div
        aria-hidden="true"
        className="gh-aurora pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_15%_10%,rgba(168,85,247,0.35),transparent_60%),radial-gradient(50%_45%_at_90%_20%,rgba(16,185,129,0.28),transparent_60%),radial-gradient(70%_60%_at_50%_110%,rgba(124,58,237,0.35),transparent_65%)] dark:bg-[radial-gradient(60%_50%_at_15%_10%,rgba(168,85,247,0.55),transparent_60%),radial-gradient(50%_45%_at_90%_20%,rgba(16,185,129,0.35),transparent_60%),radial-gradient(70%_60%_at_50%_110%,rgba(124,58,237,0.6),transparent_65%),linear-gradient(150deg,#1e0a45,#2a0a5e_45%,#0b2e2a)]"
      />
      <div
        aria-hidden="true"
        className="gh-auth-float pointer-events-none absolute top-[16%] left-[6%] size-24 rounded-full bg-[radial-gradient(circle_at_35%_35%,#f0abfc,#7c3aed)] opacity-40 blur-[2px] dark:opacity-50"
      />
      <div
        aria-hidden="true"
        className="gh-auth-float pointer-events-none absolute top-[62%] right-[9%] size-14 rounded-full bg-[radial-gradient(circle_at_35%_35%,#6ee7b7,#059669)] opacity-40 blur-[2px] [animation-delay:1.4s] dark:opacity-50"
      />
      <style>{`
        @keyframes gh-auth-float { 0%,100% { transform: translateY(0) rotate(-1deg) } 50% { transform: translateY(-16px) rotate(1.5deg) } }
        @keyframes gh-auth-rise { from { opacity: 0; transform: translateY(26px) scale(.98) } to { opacity: 1; transform: none } }
        @keyframes gh-aurora-drift { 0%,100% { background-position: 0% 0%, 100% 0%, 50% 100%, 0% 0% } 50% { background-position: 18% 12%, 82% 20%, 38% 82%, 0% 0% } }
        @keyframes gh-cylinder-glow { 0%,100% { opacity: .55; transform: scaleX(1) } 50% { opacity: .95; transform: scaleX(1.18) } }
        @keyframes gh-shine-sweep { 0% { transform: translateX(-130%) skewX(-18deg) } 55%,100% { transform: translateX(240%) skewX(-18deg) } }
        @keyframes gh-demo-glow { 0%,100% { box-shadow: 0 0 0 0 rgba(16,185,129,.45), 0 14px 34px -12px rgba(16,185,129,.65) } 50% { box-shadow: 0 0 0 7px rgba(16,185,129,0), 0 18px 42px -10px rgba(124,58,237,.6) } }
        @keyframes gh-demo-spark { 0%,100% { transform: rotate(0deg) scale(1) } 50% { transform: rotate(24deg) scale(1.25) } }
        @keyframes gh-headline-shimmer { 0%,100% { background-position: 0% 50% } 50% { background-position: 100% 50% } }
        .gh-auth-float { animation: gh-auth-float 6s ease-in-out infinite }
        .gh-auth-rise { animation: gh-auth-rise .8s cubic-bezier(.22,1,.36,1) both }
        .gh-aurora { background-size: 140% 140%, 140% 140%, 140% 140%, 100% 100%; animation: gh-aurora-drift 16s ease-in-out infinite }
        .gh-cylinder-shadow { animation: gh-cylinder-glow 6s ease-in-out infinite }
        .gh-shine { position: relative; overflow: hidden }
        .gh-shine::after { content: ""; position: absolute; top: 0; bottom: 0; width: 42%; background: linear-gradient(90deg, transparent, rgba(255,255,255,.5), transparent); animation: gh-shine-sweep 3.2s ease-in-out infinite; pointer-events: none }
        .gh-demo-btn { border: 1.5px solid transparent; background: linear-gradient(rgba(236,253,245,.92), rgba(236,253,245,.92)) padding-box, linear-gradient(115deg,#10b981,#7c3aed,#e879f9,#10b981) border-box; background-size: 100% 100%, 220% 220%; animation: gh-demo-glow 2.6s ease-in-out infinite, gh-headline-shimmer 5s ease-in-out infinite }
        .dark .gh-demo-btn { background: linear-gradient(rgba(16,60,44,.55), rgba(16,60,44,.55)) padding-box, linear-gradient(115deg,#10b981,#7c3aed,#e879f9,#10b981) border-box; background-size: 100% 100%, 220% 220% }
        .gh-demo-spark { animation: gh-demo-spark 2.2s ease-in-out infinite }
        .gh-stagger > * { animation: gh-auth-rise .75s cubic-bezier(.22,1,.36,1) both }
        .gh-stagger > *:nth-child(1) { animation-delay: .15s }
        .gh-stagger > *:nth-child(2) { animation-delay: .28s }
        .gh-stagger > *:nth-child(3) { animation-delay: .41s }
        .gh-stagger > *:nth-child(4) { animation-delay: .54s }
        .gh-stagger > *:nth-child(5) { animation-delay: .67s }
        .gh-stagger > *:nth-child(6) { animation-delay: .8s }
        .gh-stagger > *:nth-child(7) { animation-delay: .93s }
        @media (prefers-reduced-motion: reduce) { .gh-auth-float, .gh-auth-rise, .gh-aurora, .gh-cylinder-shadow, .gh-demo-btn, .gh-demo-spark, .gh-stagger > * { animation: none } .gh-shine::after { display: none } }
      `}</style>

      <div className="relative mx-auto flex min-h-svh w-full max-w-6xl flex-col px-4 py-5 sm:px-6 lg:py-8">
        {/* Clean top bar: real logo left, বাং/EN + light/dark right */}
        <header className="gh-auth-rise flex items-center justify-between gap-3">
          <Link
            href="/"
            className="flex w-fit items-center gap-2.5 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500"
            aria-label="GasHisab home"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={LOGO_DATA_URI}
              alt="GasHisab logo"
              width={44}
              height={44}
              className="gh-auth-float size-11 shrink-0 rounded-full border-2 border-white/70 bg-white object-cover shadow-[0_0_0_4px_rgba(168,85,247,0.25),0_0_26px_rgba(168,85,247,0.6)]"
            />
            <span className="text-xl font-extrabold tracking-tight">
              <span className="text-violet-700 dark:text-violet-300">Gas</span>
              <span className="text-emerald-600 dark:text-emerald-300">Hisab</span>
            </span>
          </Link>
          <div className="flex items-center gap-2 [&>div]:border-violet-500/25 [&>div]:bg-white/60 [&>div]:backdrop-blur-md [&_span]:bg-gradient-to-r [&_span]:from-violet-600 [&_span]:to-emerald-500 dark:[&>div]:border-white/15 dark:[&>div]:bg-white/10">
            <AuthLanguageToggle />
            <ThemeToggle />
          </div>
        </header>

        {/* Glass card: stage (small real cylinder) + form */}
        <main className="flex flex-1 items-center justify-center py-6 lg:py-10">
          <div className="gh-auth-rise grid w-full max-w-5xl overflow-hidden rounded-[28px] border border-violet-500/20 bg-white/55 shadow-[0_30px_80px_rgba(76,29,149,0.25),inset_0_1px_0_rgba(255,255,255,0.6)] backdrop-blur-xl [animation-delay:0.1s] lg:grid-cols-[1.05fr_1fr] dark:border-white/15 dark:bg-[rgba(30,10,69,0.45)] dark:shadow-[0_30px_80px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.18)]">
            {/* Stage — small real cylinder, never oversized, no branding on it */}
            <aside className="relative grid place-items-center overflow-hidden bg-[radial-gradient(70%_60%_at_50%_42%,rgba(232,121,249,0.30),transparent_65%),linear-gradient(160deg,rgba(124,58,237,0.28),rgba(16,185,129,0.16))] px-6 pt-8 pb-6 text-violet-950 dark:bg-[radial-gradient(70%_60%_at_50%_42%,rgba(232,121,249,0.35),transparent_65%),linear-gradient(160deg,rgba(124,58,237,0.55),rgba(16,185,129,0.22))] dark:text-white lg:min-h-[560px] lg:py-12">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-[-20%] bottom-[-32%] h-[55%] bg-[repeating-linear-gradient(90deg,rgba(76,29,149,0.14)_0_1px,transparent_1px_44px),repeating-linear-gradient(0deg,rgba(76,29,149,0.12)_0_1px,transparent_1px_44px)] dark:bg-[repeating-linear-gradient(90deg,rgba(255,255,255,0.14)_0_1px,transparent_1px_44px),repeating-linear-gradient(0deg,rgba(255,255,255,0.12)_0_1px,transparent_1px_44px)] [transform:perspective(500px)_rotateX(62deg)]"
              />
              <div className="gh-stagger relative flex flex-col items-center text-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <span aria-hidden="true" className="gh-cylinder-shadow pointer-events-none absolute top-24 size-44 rounded-full bg-[radial-gradient(circle,rgba(232,121,249,0.55),rgba(124,58,237,0.25)_55%,transparent_72%)] blur-xl lg:top-32 lg:size-56" />
                <img
                  src="/real-cylinder.png"
                  alt="Real LPG cylinder"
                  width={104}
                  height={214}
                  className="gh-auth-float h-32 w-auto drop-shadow-[0_26px_34px_rgba(0,0,0,0.45)] sm:h-40 lg:h-52"
                />
                <p className="mt-5 max-w-sm text-xl leading-snug font-black [font-family:var(--font-display),var(--font-bn-display),serif] lg:text-[27px]">
                  বাকির খাতা থেকে মুক্তি —{" "}
                  <span className="bg-[linear-gradient(100deg,#065f46,#059669,#7c3aed,#065f46)] bg-[length:220%_100%] bg-clip-text text-transparent [animation:gh-headline-shimmer_6s_ease-in-out_infinite] dark:bg-[linear-gradient(100deg,#6ee7b7,#34d399,#e879f9,#6ee7b7)]">one hisab for the whole business.</span>
                </p>
                <ul className="mt-7 hidden space-y-3 text-left lg:block">
                  {t.auth.panelPoints.map((point) => (
                    <li key={point} className="flex items-start gap-3 text-[15px] font-medium text-violet-950 dark:text-violet-50/95">
                      <span className="mt-0.5 inline-flex shrink-0 rounded-full bg-white/70 p-1 dark:bg-white/15">
                        <Check className="size-3.5 text-emerald-800 dark:text-emerald-300" aria-hidden="true" />
                      </span>
                      {point}
                    </li>
                  ))}
                </ul>
                <p className="mt-6 rounded-full border border-emerald-700/50 bg-white/80 px-4 py-1.5 text-sm font-bold text-emerald-900 shadow-[0_0_24px_rgba(16,185,129,0.35)] dark:border-emerald-300/60 dark:bg-emerald-400/15 dark:text-emerald-100">
                  {t.auth.priceNote}
                </p>
              </div>
            </aside>

            {/* Form side */}
            <section className="bg-[linear-gradient(165deg,rgba(255,255,255,0.5),rgba(255,255,255,0.15))] px-5 py-8 sm:px-9 lg:py-11 dark:bg-[linear-gradient(165deg,rgba(255,255,255,0.13),rgba(255,255,255,0.04))]">
              <p className="text-center text-[13px] font-bold tracking-[5px] text-violet-600 uppercase dark:text-violet-300">
                GasHisab
              </p>
              <h1 className="mt-2 text-center text-3xl font-black tracking-tight [font-family:var(--font-display),var(--font-bn-display),serif]">
                {copy.heading}
              </h1>
              <p className="mx-auto mt-2 max-w-md text-center text-[15px] text-muted-foreground dark:text-violet-200/80">
                {copy.subheading}
              </p>
              <div className="gh-stagger mx-auto mt-7 w-full max-w-md">{children}</div>
            </section>
          </div>
        </main>
      </div>
    </div>
  )
}
