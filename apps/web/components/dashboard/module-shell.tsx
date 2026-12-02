import Link from "next/link"
import { ArrowLeft, Hammer } from "lucide-react"

/**
 * Honest placeholder for a dashboard module whose own screens are not built
 * yet. It says exactly that — no fake tables, no invented rows — and points
 * back to the working dashboard. Each module replaces this shell with its
 * real screens when its step lands.
 */
export function ModuleShell({
  title,
  blurb,
  willInclude,
}: {
  title: string
  blurb: string
  willInclude: readonly string[]
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-black tracking-tight [font-family:var(--font-display)]">{title}</h1>
        <p className="mt-1 max-w-xl text-muted-foreground">{blurb}</p>
      </div>

      <div className="rounded-3xl border border-dashed border-border bg-card px-6 py-12 text-center sm:px-12">
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-[#e9a13b]/15">
          <Hammer className="size-7 text-[#9a6a14] dark:text-amber-300" aria-hidden="true" />
        </span>
        <h2 className="mt-5 text-xl font-bold tracking-tight">This module is being built</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
          The screens for {title.toLowerCase()} are the next step of GasHisab. When they land, this
          page will show your real records — until then we would rather show you nothing than
          invented numbers.
        </p>
        <ul className="mx-auto mt-6 flex max-w-lg flex-wrap items-center justify-center gap-2">
          {willInclude.map((item) => (
            <li
              key={item}
              className="rounded-full border border-border bg-muted/50 px-3 py-1 text-xs font-semibold text-foreground"
            >
              {item}
            </li>
          ))}
        </ul>
        <Link
          href="/dashboard"
          className="mt-8 inline-flex h-11 items-center gap-2 rounded-full bg-[#175c3a] px-6 text-sm font-semibold text-white shadow-lg shadow-[#175c3a]/25 transition-transform hover:-translate-y-0.5 hover:bg-[#12492e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:bg-green-700 dark:hover:bg-green-600"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to dashboard
        </Link>
      </div>
    </div>
  )
}
