import Link from "next/link"
import { Check } from "lucide-react"

import { CylinderMark, RefillRouteLine } from "@/components/landing/cylinder-art"
import { LOGO_DATA_URI } from "@/components/landing/logo-data"

/**
 * Shared frame for /login and /signup — the GasHisab brand panel beside the
 * form. Server component: pure markup, no hooks. The deep bottle-green panel
 * carries the hand-drawn cylinder and dealer-language promises; the form side
 * sits on warm paper (light) / the app background (dark).
 */
const PANEL_POINTS = [
  "Customer due, written down — never lost with the khata",
  "Refill cycle tracked from godown to plant and back",
  "Stock kept separate: Full, Empty, Damaged, Rejected + New",
] as const

export function AuthShell({
  heading,
  subheading,
  children,
}: {
  heading: string
  subheading: string
  children: React.ReactNode
}) {
  return (
    <div className="min-h-svh bg-[#faf6ee] [font-family:var(--font-body),var(--font-bn-body),sans-serif] dark:bg-background">
      <div className="mx-auto grid min-h-svh w-full max-w-7xl lg:grid-cols-2">
        {/* Brand panel — full column on desktop, a compact banner on mobile */}
        <aside className="relative overflow-hidden bg-[#0c3527] text-white">
          <CylinderMark
            className="pointer-events-none absolute -right-10 -bottom-10 w-56 rotate-6 opacity-[0.13] lg:w-80"
          />
          <div className="relative flex flex-col px-5 py-6 sm:px-8 lg:h-full lg:justify-between lg:px-12 lg:py-12">
            <Link
              href="/"
              className="mx-auto flex w-fit items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white lg:mx-0"
              aria-label="GasHisab home"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={LOGO_DATA_URI}
                alt="GasHisab logo"
                width={38}
                height={38}
                className="size-9.5 shrink-0 rounded-lg object-cover"
              />
              <span className="text-xl font-bold tracking-tight">
                <span className="text-green-300">Gas</span>
                <span className="text-red-300">Hisab</span>
              </span>
            </Link>

            <div className="mt-8 hidden lg:block">
              <p className="text-xs font-bold tracking-widest text-amber-300/90 uppercase">
                Bangladesh&apos;s LPG Dealer SaaS
              </p>
              <p className="mt-3 max-w-md text-4xl leading-tight font-black [font-family:var(--font-display),var(--font-bn-display),serif]">
                বাকির খাতা থেকে মুক্তি — one hisab for the whole business.
              </p>
              <ul className="mt-8 space-y-3.5">
                {PANEL_POINTS.map((point) => (
                  <li key={point} className="flex items-start gap-3 text-[15px] text-green-50/90">
                    <span className="mt-0.5 inline-flex shrink-0 rounded-full bg-white/10 p-1">
                      <Check className="size-3.5 text-amber-300" aria-hidden="true" />
                    </span>
                    {point}
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-6 hidden lg:block">
              <RefillRouteLine className="h-5 w-full text-amber-300/40" />
              <p className="mt-3 text-sm text-green-100/60">
                Manage Your LPG Business Smarter.
              </p>
            </div>
          </div>
        </aside>

        {/* Form side */}
        <main className="flex items-center justify-center px-4 py-10 sm:px-8 lg:py-14">
          <div className="w-full max-w-md">
            <h1 className="text-center text-3xl font-black tracking-tight text-foreground [font-family:var(--font-display),var(--font-bn-display),serif] lg:text-left">
              {heading}
            </h1>
            <p className="mt-2 text-center text-[15px] text-muted-foreground lg:text-left">{subheading}</p>
            <div className="mt-8">{children}</div>
          </div>
        </main>
      </div>
    </div>
  )
}
