import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { CylinderMark, RefillRouteLine } from "@/components/landing/cylinder-art"

/**
 * Honest placeholder for a dashboard module whose own screens are not built
 * yet. It says exactly that — no fake tables, no invented rows — and points
 * back to the working dashboard. Each module replaces this shell with its
 * real screens when its step lands. The shell is finished to the same
 * visual standard as the overview so the dashboard feels whole meanwhile.
 */
export function ModuleShell({
  title,
  blurb,
  willInclude,
  icon: Icon,
}: {
  title: string
  blurb: string
  willInclude: readonly string[]
  icon: React.ComponentType<{ className?: string }>
}) {
  return (
    <div className="space-y-6">
      <div className="ghd-rise flex items-start gap-4">
        <span className="hidden size-12 shrink-0 items-center justify-center rounded-2xl bg-[#175c3a] text-white shadow-[0_12px_24px_-10px_rgb(23_92_58/0.7)] ring-1 ring-inset ring-white/15 sm:inline-flex dark:bg-green-700">
          <Icon className="size-6" aria-hidden="true" />
        </span>
        <div>
          <h1 className="text-[32px] leading-tight font-black tracking-tight [font-family:var(--font-display)]">
            {title}
          </h1>
          <p className="mt-1 max-w-xl text-muted-foreground">{blurb}</p>
        </div>
      </div>

      <div
        className="ghd-rise relative overflow-hidden rounded-3xl border border-border/70 bg-card px-6 py-12 text-center shadow-[0_1px_2px_rgb(12_53_39/0.05),0_14px_34px_-18px_rgb(12_53_39/0.22)] sm:px-12 dark:shadow-[0_1px_2px_rgb(0_0_0/0.4),0_14px_34px_-18px_rgb(0_0_0/0.7)]"
        style={{ animationDelay: "120ms" }}
      >
        {/* Oversized cylinder watermark, bottom-right — a brand signature,
            not decoration for its own sake. */}
        <CylinderMark
          className="pointer-events-none absolute -right-6 -bottom-8 h-44 w-[7.4rem] opacity-[0.07] dark:opacity-[0.09]"
        />
        <div className="relative">
          <div className="ghd-float mx-auto w-fit">
            <span className="flex size-16 items-center justify-center rounded-3xl bg-[#e9a13b]/15 ring-1 ring-inset ring-[#e9a13b]/25">
              <Icon className="size-8 text-[#9a6a14] dark:text-amber-300" aria-hidden="true" />
            </span>
          </div>
          <h2 className="mt-6 text-2xl font-black tracking-tight [font-family:var(--font-display)]">
            This module is being built
          </h2>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">
            The screens for {title.toLowerCase()} are the next step of GasHisab. When they land, this
            page will show your real records — until then we would rather show you nothing than
            invented numbers.
          </p>
          <RefillRouteLine className="mx-auto mt-7 w-52 max-w-full text-[#175c3a]/50 dark:text-green-400/40" />
          <ul className="mx-auto mt-6 flex max-w-lg flex-wrap items-center justify-center gap-2">
            {willInclude.map((item, i) => (
              <li
                key={item}
                className="ghd-rise rounded-full border border-border bg-background/70 px-3.5 py-1.5 text-xs font-semibold text-foreground/80"
                style={{ animationDelay: `${220 + i * 90}ms` }}
              >
                {item}
              </li>
            ))}
          </ul>
          <Link
            href="/dashboard"
            className="mt-9 inline-flex h-11 items-center gap-2 rounded-full bg-[#175c3a] px-6 text-sm font-semibold text-white shadow-[0_10px_24px_-10px_rgb(23_92_58/0.65)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#12492e] hover:shadow-[0_16px_30px_-10px_rgb(23_92_58/0.7)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:translate-y-0 dark:bg-green-700 dark:hover:bg-green-600"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back to dashboard
          </Link>
        </div>
      </div>
    </div>
  )
}
