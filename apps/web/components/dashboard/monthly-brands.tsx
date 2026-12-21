"use client"

import { cn } from "@workspace/ui/lib/utils"
import { formatCount, formatTaka, type MonthlyBrand } from "@/lib/api"
import { BrandLogo } from "./brand-logo"

/**
 * কোন ব্র্যান্ড কয়টা বিক্রি — brand-wise cylinder sales with the real
 * brand logo, full/new/empty-returned split and size breakdown.
 * Shared by Reports (পুরো মাসের হিসাব) and staff detail monthly.
 */
const GRADIENTS = [
  "from-violet-500 to-fuchsia-500",
  "from-emerald-500 to-teal-500",
  "from-blue-500 to-indigo-500",
  "from-orange-500 to-amber-500",
  "from-rose-500 to-red-500",
  "from-cyan-500 to-sky-500",
]

export function MonthlyBrandRows({
  brands,
  lang,
  emptyText,
}: {
  brands: MonthlyBrand[]
  lang: "en" | "bn"
  emptyText: string
}) {
  if (brands.length === 0) {
    return <p className="mt-3 text-sm text-muted-foreground">{emptyText}</p>
  }
  const max = Math.max(1, ...brands.map((b) => b.cylinderQty))
  const bn = lang === "bn"
  return (
    <ul className="mt-4 space-y-3" role="list">
      {brands.map((brand, i) => (
        <li
          key={brand.brand}
          className="rounded-2xl border border-border/70 bg-muted/30 p-4 dark:bg-white/[0.03]"
        >
          <div className="flex items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-2.5">
              <BrandLogo brand={brand.brand} className="h-8 max-w-[96px]" />
              <span className="min-w-0">
                <span className="block truncate text-base font-black">{brand.brand}</span>
                <span className="block text-xs font-semibold text-muted-foreground tabular-nums">
                  {brand.sizes
                    .map(
                      (s) =>
                        `${s.sizeKg ?? "—"}kg × ${formatCount(s.cylinderQty, lang)}`
                    )
                    .join(" · ")}
                </span>
              </span>
            </span>
            <span className="shrink-0 text-right">
              <span className="block text-xl font-black tabular-nums">
                {formatCount(brand.cylinderQty, lang)}
                <span className="ml-1 text-xs font-bold text-muted-foreground">
                  {bn ? "টা সিলিন্ডার" : "cylinders"}
                </span>
              </span>
              <span className="block text-sm font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                {formatTaka(brand.amountPoisha, lang)}
              </span>
            </span>
          </div>
          <div
            className="mt-3 h-2 overflow-hidden rounded-full bg-border/60"
            aria-hidden="true"
          >
            <div
              className={cn(
                "h-full rounded-full bg-gradient-to-r transition-all duration-700",
                GRADIENTS[i % GRADIENTS.length]
              )}
              style={{ width: `${Math.max(4, (brand.cylinderQty / max) * 100)}%` }}
            />
          </div>
          <p className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[13px] font-semibold text-muted-foreground tabular-nums">
            <span>
              {bn ? "ভরা (রিফিল)" : "Full (refill)"}:{" "}
              <b className="text-foreground">{formatCount(brand.fullRefillQty, lang)}</b>
            </span>
            <span>
              {bn ? "নতুন সিলিন্ডার" : "New cylinder"}:{" "}
              <b className="text-foreground">{formatCount(brand.newCylinderQty, lang)}</b>
            </span>
            <span>
              {bn ? "খালি ফেরত এসেছে" : "Empty returned"}:{" "}
              <b className="text-foreground">{formatCount(brand.emptyReturnedQty, lang)}</b>
            </span>
          </p>
        </li>
      ))}
    </ul>
  )
}
