"use client"

import * as React from "react"

import { cn } from "@workspace/ui/lib/utils"

/**
 * Real LPG brand logos (public/brands/<brand>.png, downloaded from the
 * brands' public web presence — see report for sources), shown beside
 * the brand name on Stock + Products so a dealer recognises a cylinder
 * at a glance. Matched by keyword on the brand code/name (English or
 * Bangla); an unknown brand gets a clean initial-letter badge instead.
 * Presentation only — saved brand names are never changed.
 */
const BRAND_LOGOS: { keywords: string[]; src: string }[] = [
  { keywords: ["bashundhara", "বসুন্ধরা"], src: "/brands/bashundhara.png" },
  { keywords: ["beximco", "বেক্সিমকো"], src: "/brands/beximco.png" },
  { keywords: ["jamuna", "যমুনা"], src: "/brands/jamuna.png" },
  { keywords: ["omera", "ওমেরা"], src: "/brands/omera.png" },
  { keywords: ["total", "টোটাল"], src: "/brands/totalgaz.png" },
  { keywords: ["petromax", "পেট্রোম্যাক্স"], src: "/brands/petromax.png" },
  { keywords: ["fresh", "ফ্রেশ"], src: "/brands/fresh.png" },
  { keywords: ["laugfs", "লাফস", "লাউগফস"], src: "/brands/laugfs.png" },
  { keywords: ["navana", "নাভানা"], src: "/brands/navana.png" },
  { keywords: ["delta", "ডেল্টা"], src: "/brands/delta.png" },
  { keywords: ["aygaz", "ay gas", "আইগ্যাস"], src: "/brands/aygaz.png" },
  { keywords: ["sena", "সেনা"], src: "/brands/sena.png" },
]

export function brandLogoSrc(brand: string): string | null {
  const name = brand.toLowerCase()
  for (const { keywords, src } of BRAND_LOGOS) {
    if (keywords.some((keyword) => name.includes(keyword))) return src
  }
  // "BM" (BM LP Gas / BM Energy) as a standalone word, not a substring.
  if (/(^|[^a-z])bm([^a-z]|$)/.test(name) || name.includes("বিএম")) return "/brands/bm.png"
  return null
}

/**
 * The brand's real logo in a small white chip (logos are drawn for white,
 * so the chip stays white in dark mode too). Falls back to an
 * initial-letter badge when we have no logo for the brand, or if the
 * image fails to load.
 */
export function BrandLogo({
  brand,
  className,
}: {
  brand: string
  className?: string
}) {
  const src = brandLogoSrc(brand)
  const [failed, setFailed] = React.useState(false)
  if (!src || failed) {
    const initial = brand.trim().slice(0, 2).toUpperCase() || "?"
    const palette = ["bg-violet-600","bg-emerald-600","bg-blue-600","bg-orange-500","bg-rose-600","bg-teal-600","bg-indigo-600","bg-amber-600"]
    const colour = palette[[...brand].reduce((a, c) => a + c.charCodeAt(0), 0) % palette.length]
    return (
      <span
        aria-hidden="true"
        className={cn(
          "inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-md px-1 text-[10px] font-black text-white ring-1 ring-inset ring-black/10",
          colour,
          className
        )}
      >
        {initial}
      </span>
    )
  }
  return (
    // Plain <img>: tiny static brand marks from /public, no optimisation
    // pipeline needed (and next/image would need remote-pattern config
    // for no gain at this size).
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      aria-hidden="true"
      loading="lazy"
      onError={() => setFailed(true)}
      className={cn(
        "h-6 w-auto max-w-[76px] shrink-0 rounded-md bg-white object-contain px-1 py-0.5 ring-1 ring-inset ring-black/10",
        className
      )}
    />
  )
}
