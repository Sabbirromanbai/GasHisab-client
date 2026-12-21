"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowDownToLine, ArrowUpFromLine, Package, Plus, RefreshCcw, Sparkles, X } from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"
import {
  createPurchase,
  fetchBrands,
  fetchCurrentStockAll,
  fetchProducts,
  fetchReport,
  fetchAllSuppliers,
  formatCount,
  formatTaka,
  clearPersistedIdempotencyAttempt,
  LOW_STOCK_THRESHOLD,
  newIdempotencyKey,
  persistedIdempotencyAttempt,
  PAYMENT_METHODS,
  poishaToTakaInput,
  recordOpeningStock,
  recordPurchasePayment,
  recordStockAdjustment,
  takaToPoisha,
  type PaymentMethod,
  type Product,
  type StockAdjustmentBucket,
  type StockMovementRow,
  type StockRow,
  type Supplier,
} from "@/lib/api"
import { apiErrorMessage } from "@/lib/errors"
import { useToast } from "@/components/toast"
import { useDashboardLanguage } from "./language"
import { useBusinessRole } from "./business-role"
import { SupplierForm } from "./supplier-form"
import { BrandLogo } from "./brand-logo"
import {
  BTN_GHOST,
  BTN_PRIMARY,
  BTN_SECONDARY,
  CARD_SHADOW,
  EmptyState,
  ErrorState,
  Field,
  INPUT_CLASS,
  PageHeader,
  Pagination,
  PartialNotice,
  SELECT_CLASS,
  Sheet,
  SkeletonRows,
  formatDate,
  productLabel,
  todayInputValue,
  useApiData,
} from "./ui-bits"

/**
 * Bucket colours — ONE meaning everywhere, dealer reads at a glance:
 * Full = green, Empty = yellow/amber, Damaged = red, New = blue,
 * Rejected = violet. Gradient chips with white text, big numbers.
 */
const BUCKET_STYLE: Record<
  string,
  { bar: string; text: string; badge: string; tile: string; glow: string }
> = {
  newQty: {
    bar: "bg-gradient-to-r from-sky-500 to-blue-600",
    text: "text-blue-700 dark:text-sky-300",
    badge: "bg-gradient-to-br from-sky-500 to-blue-700 text-white shadow-[0_6px_16px_rgb(37_99_235/0.45)]",
    tile: "bg-sky-500/[0.07] ring-sky-500/25 dark:bg-sky-400/[0.06] dark:ring-sky-400/25",
    glow: "shadow-[0_10px_24px_-12px_rgb(37_99_235/0.55)]",
  },
  fullQty: {
    bar: "bg-gradient-to-r from-emerald-500 to-green-400",
    text: "text-emerald-700 dark:text-emerald-300",
    badge: "bg-gradient-to-br from-emerald-500 to-emerald-700 text-white shadow-[0_6px_16px_rgb(16_185_129/0.45)]",
    tile: "bg-emerald-500/[0.07] ring-emerald-500/25 dark:bg-emerald-400/[0.06] dark:ring-emerald-400/25",
    glow: "shadow-[0_10px_24px_-12px_rgb(16_185_129/0.55)]",
  },
  emptyQty: {
    bar: "bg-gradient-to-r from-amber-500 to-yellow-400",
    text: "text-amber-700 dark:text-amber-300",
    badge: "bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-[0_6px_16px_rgb(245_158_11/0.45)]",
    tile: "bg-amber-500/[0.08] ring-amber-500/30 dark:bg-amber-400/[0.06] dark:ring-amber-400/25",
    glow: "shadow-[0_10px_24px_-12px_rgb(245_158_11/0.55)]",
  },
  damagedQty: {
    bar: "bg-gradient-to-r from-rose-500 to-red-500",
    text: "text-rose-700 dark:text-rose-300",
    badge: "bg-gradient-to-br from-rose-400 to-rose-700 text-white shadow-[0_6px_16px_rgb(244_63_94/0.45)]",
    tile: "bg-rose-500/[0.07] ring-rose-500/25 dark:bg-rose-400/[0.06] dark:ring-rose-400/25",
    glow: "shadow-[0_10px_24px_-12px_rgb(244_63_94/0.55)]",
  },
  rejectedQty: {
    bar: "bg-gradient-to-r from-violet-500 to-fuchsia-400",
    text: "text-violet-700 dark:text-violet-300",
    badge: "bg-gradient-to-br from-violet-500 to-violet-700 text-white shadow-[0_6px_16px_rgb(147_51_234/0.45)]",
    tile: "bg-violet-500/[0.07] ring-violet-500/25 dark:bg-violet-400/[0.06] dark:ring-violet-400/25",
    glow: "shadow-[0_10px_24px_-12px_rgb(147_51_234/0.55)]",
  },
}

const GLASS_CARD =
  "border-violet-300/50 bg-[linear-gradient(160deg,rgb(255_255_255/0.92),rgb(245_243_255/0.72))] backdrop-blur-xl dark:border-white/15 dark:bg-[linear-gradient(160deg,rgb(255_255_255/0.11),rgb(255_255_255/0.035))]"

/** Movement rows carry the plain bucket key ("new", "full", …). */
const BUCKET_BADGE_BY_LABEL: Record<string, string> = {
  new: BUCKET_STYLE.newQty!.badge,
  full: BUCKET_STYLE.fullQty!.badge,
  empty: BUCKET_STYLE.emptyQty!.badge,
  damaged: BUCKET_STYLE.damagedQty!.badge,
  rejected: BUCKET_STYLE.rejectedQty!.badge,
  accessory:
    "bg-amber-500/15 text-amber-800 ring-1 ring-inset ring-amber-500/40 dark:bg-amber-400/10 dark:text-amber-300 dark:ring-amber-400/30",
}

/** Bright bucket colours for use on the dark totals band. */
const BUCKET_BAR_BRIGHT: Record<string, string> = {
  newQty: "bg-sky-400",
  fullQty: "bg-emerald-400",
  emptyQty: "bg-amber-400",
  damagedQty: "bg-rose-400",
  rejectedQty: "bg-violet-400",
}

/**
 * Brand colours — a fixed, tasteful palette. Well-known Bangladesh LPG
 * brands (Bashundhara, Omera, Jamuna, Totalgaz, Laugfs, BM, Beximco,
 * Navana, Petromax, Fresh — the brands actually sold here) get a FIXED
 * distinct colour each; any other brand falls back to a stable hash of
 * its name, so the same brand always shows the same colour everywhere
 * on this page. Presentation only — saved brand names are never changed.
 */
const BRAND_PALETTE = [
  "bg-emerald-600/10 text-emerald-700 ring-emerald-600/30 dark:bg-emerald-400/10 dark:text-emerald-300 dark:ring-emerald-400/30",
  "bg-amber-500/15 text-amber-800 ring-amber-500/40 dark:bg-amber-400/10 dark:text-amber-300 dark:ring-amber-400/30",
  "bg-sky-600/10 text-sky-700 ring-sky-600/30 dark:bg-sky-400/10 dark:text-sky-300 dark:ring-sky-400/30",
  "bg-rose-600/10 text-rose-700 ring-rose-600/30 dark:bg-rose-400/10 dark:text-rose-300 dark:ring-rose-400/30",
  "bg-violet-600/10 text-violet-700 ring-violet-600/30 dark:bg-violet-400/10 dark:text-violet-300 dark:ring-violet-400/30",
  "bg-teal-600/10 text-teal-700 ring-teal-600/30 dark:bg-teal-400/10 dark:text-teal-300 dark:ring-teal-400/30",
  "bg-orange-600/10 text-orange-700 ring-orange-600/30 dark:bg-orange-400/10 dark:text-orange-300 dark:ring-orange-400/30",
  "bg-indigo-600/10 text-indigo-700 ring-indigo-600/30 dark:bg-indigo-400/10 dark:text-indigo-300 dark:ring-indigo-400/30",
  "bg-lime-600/10 text-lime-700 ring-lime-600/30 dark:bg-lime-400/10 dark:text-lime-300 dark:ring-lime-400/30",
  "bg-cyan-600/10 text-cyan-700 ring-cyan-600/30 dark:bg-cyan-400/10 dark:text-cyan-300 dark:ring-cyan-400/30",
]

/** Fixed palette slot per well-known brand, matched by keyword. */
const BRAND_FIXED_SLOTS: { keyword: string; slot: number }[] = [
  { keyword: "jamuna", slot: 0 },
  { keyword: "beximco", slot: 1 },
  { keyword: "omera", slot: 2 },
  { keyword: "bashundhara", slot: 3 },
  { keyword: "laugfs", slot: 4 },
  { keyword: "navana", slot: 5 },
  { keyword: "total", slot: 7 },
  { keyword: "fresh", slot: 8 },
  { keyword: "petromax", slot: 9 },
]

function brandChipClass(brand: string) {
  const name = brand.toLowerCase()
  for (const { keyword, slot } of BRAND_FIXED_SLOTS) {
    if (name.includes(keyword)) return BRAND_PALETTE[slot]
  }
  // "BM" (BM LP Gas / BM Energy) as a standalone word, not a substring.
  if (/(^|[^a-z])bm([^a-z]|$)/.test(name)) return BRAND_PALETTE[6]
  let hash = 0
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
  return BRAND_PALETTE[hash % BRAND_PALETTE.length]
}

/** Product name with the brand as a coloured chip: "Brand · 12 kg". */
function BrandLabel({ product, chipClassName }: { product: Product; chipClassName?: string }) {
  if (!product.brand) return <>{productLabel(product)}</>
  const brand = product.brand.charAt(0).toUpperCase() + product.brand.slice(1)
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-1">
      <BrandLogo brand={brand} />
      <span
        className={cn(
          "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-black ring-1 ring-inset",
          brandChipClass(brand),
          chipClassName
        )}
      >
        {brand}
      </span>
      <span>· {product.cylinderSizeKg} kg</span>
    </span>
  )
}

/**
 * One bucket tile — colour chip label on top, HUGE number below, bar
 * under it. A dealer must read "কোন cylinder কত আছে" in one glance,
 * so the number is the biggest thing in the tile, never small text.
 */
function BucketRow({
  bucketKey,
  label,
  value,
  max,
}: {
  bucketKey: string
  label: string
  value: number
  max: number
}) {
  const style = BUCKET_STYLE[bucketKey]
  return (
    <div className={cn("rounded-[18px] p-3.5 ring-1 transition-transform duration-300 hover:-translate-y-0.5", style?.tile, style?.glow)}>
      <span className={cn("inline-flex items-center rounded-full px-2.5 py-1 text-xs font-black", style?.badge)}>
        {label}
      </span>
      <p className={cn("mt-2 text-[40px] leading-none font-black tracking-tight tabular-nums", style?.text)}>
        <BucketCount value={value} />
      </p>
      <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-black/[0.07] dark:bg-white/10">
        <div
          className={cn("ghd-stock-bar h-full rounded-full", style?.bar)}
          style={{ width: `${Math.max(value > 0 ? 4 : 0, (value / max) * 100)}%` }}
        />
      </div>
    </div>
  )
}

const BUCKETS = [
  { key: "newQty", labelKey: "new" },
  { key: "fullQty", labelKey: "full" },
  { key: "emptyQty", labelKey: "empty" },
  { key: "damagedQty", labelKey: "damaged" },
  { key: "rejectedQty", labelKey: "rejected" },
] as const

/**
 * Bangla-first bucket label: empties are "খালি বোতল" in dealer words,
 * not just "Empty". Other buckets keep the dictionary label.
 */
function bucketLabel(
  labelKey: (typeof BUCKETS)[number]["labelKey"],
  lang: string,
  dictLabel: string
): string {
  if (labelKey !== "empty") return dictLabel
  return lang === "bn" ? "খালি বোতল" : "খালি বোতল / Empty bottles"
}

/**
 * Stock — current buckets per product from the Step 9 current-stock
 * report (New kept separate), one-time opening stock where the API's
 * rule allows it (all four refill buckets still zero), and the
 * stock-movement history report for a chosen period.
 */
export function StockPage() {
  const { lang, t } = useDashboardLanguage()
  // Staff see stock read-only: no add-stock, no opening stock, no
  // adjustments — those change the owner's inventory and money.
  const { isStaff } = useBusinessRole()
  const [addStockOpen, setAddStockOpen] = React.useState(false)
  const [supplierSheetOpen, setSupplierSheetOpen] = React.useState(false)
  // A supplier created from INSIDE the add-stock form: once the page
  // data reloads, the form auto-selects it (the Purchases page's
  // pending-supplier pattern).
  const [pendingSupplierId, setPendingSupplierId] = React.useState<string | null>(null)
  const addStockPanelRef = React.useRef<HTMLDivElement>(null)
  const [openingFor, setOpeningFor] = React.useState<Product | null>(null)
  const [adjustFor, setAdjustFor] = React.useState<{ product: Product; row: StockRow } | null>(null)
  const [from, setFrom] = React.useState(() => {
    const d = new Date(Date.now() - 29 * 24 * 60 * 60 * 1000)
    return d.toISOString().slice(0, 10)
  })
  const adjustPanelRef = React.useRef<HTMLDivElement>(null)

  // The add-stock form opens as an inline panel under the totals
  // card — same scroll-to-it rhythm as the adjust form below, so the
  // dealer lands on the form instead of hunting for it. Closing
  // never scrolls.
  React.useEffect(() => {
    if (!addStockOpen) return
    const timer = window.setTimeout(() => {
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      addStockPanelRef.current?.scrollIntoView({
        behavior: reduceMotion ? "auto" : "smooth",
        block: "start",
      })
    }, 80)
    return () => window.clearTimeout(timer)
  }, [addStockOpen])

  // The adjust form now opens INLINE inside the tapped card (below) —
  // when it opens, bring it to the dealer instead of leaving him to
  // hunt for it: mount, then scroll it into view (the billing page's
  // revealManual uses the same rhythm). The panel's .ghd-scroll-anchor
  // scroll-margin clears the sticky topbar; reduced-motion jumps
  // instantly. Closing never scrolls — no jarring jump back.
  React.useEffect(() => {
    if (!adjustFor) return
    const timer = window.setTimeout(() => {
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      adjustPanelRef.current?.scrollIntoView({
        behavior: reduceMotion ? "auto" : "smooth",
        block: "start",
      })
    }, 80)
    return () => window.clearTimeout(timer)
  }, [adjustFor])
  const [to, setTo] = React.useState(todayInputValue())
  const [movementPage, setMovementPage] = React.useState(1)
  const [detailMovement, setDetailMovement] = React.useState<StockMovementRow | null>(null)
  const [stockPage, setStockPage] = React.useState(1)

  const { data, error, loading, reload } = useApiData(
    async (signal) => {
      // Partial-load resilience: if only one of the two fetches fails,
      // render what DID load under a partial notice instead of killing
      // the whole page. Both failing is still the full error state.
      const [stockResult, productsResult, suppliersResult, brandsResult] =
        await Promise.allSettled([
          fetchCurrentStockAll(signal),
          fetchProducts(signal),
          fetchAllSuppliers(signal),
          fetchBrands(signal),
        ])
      if (stockResult.status === "rejected" && productsResult.status === "rejected") {
        throw stockResult.reason
      }
      const stockReport = stockResult.status === "fulfilled" ? stockResult.value : null
      // Older stock rows may be missing a bucket field entirely
      // (e.g. an accessory row created before newQty was set on
      // insert) — fill missing quantities with 0 so rendering
      // never sees undefined.
      const rows = (stockReport?.rows ?? []).map((row) => ({
        ...row,
        fullQty: row.fullQty ?? 0,
        emptyQty: row.emptyQty ?? 0,
        damagedQty: row.damagedQty ?? 0,
        rejectedQty: row.rejectedQty ?? 0,
        newQty: row.newQty ?? 0,
        accessoryQty: row.accessoryQty ?? 0,
      }))
      // Products failed but stock loaded: synthesize minimal cards from
      // the stock rows (title falls back to "Unknown product").
      const products: Product[] =
        productsResult.status === "fulfilled"
          ? productsResult.value
          : rows.map((row) => ({
              _id: row.productId,
              brand: "",
              cylinderSizeKg: 0,
              purchasePrice: 0,
              sellingPrice: 0,
              status: "active",
              kind: "lpg_cylinder",
            }))
      return {
        rows,
        totals: stockReport?.totals ?? { newQty: 0, fullQty: 0, emptyQty: 0, damagedQty: 0, rejectedQty: 0 },
        products,
        // Suppliers + brands feed only the add-stock form (its inline
        // supplier picker and "+ Add supplier") — a failure there
        // degrades to the partial notice, never a dead page.
        suppliers: suppliersResult.status === "fulfilled" ? suppliersResult.value : [],
        brands: brandsResult.status === "fulfilled" ? brandsResult.value : [],
        partial:
          stockResult.status === "rejected" ||
          productsResult.status === "rejected" ||
          suppliersResult.status === "rejected" ||
          brandsResult.status === "rejected",
      }
    },
    []
  )

  const movements = useApiData(
    (signal) =>
      fetchReport<StockMovementRow, { count: number; quantityIn: number; quantityOut: number }>({
        type: "stock-movements",
        from,
        to,
        page: movementPage,
        limit: 50,
        signal,
      }),
    [from, to, movementPage]
  )

  const productById = React.useMemo(() => {
    const map = new Map<string, Product>()
    for (const product of data?.products ?? []) map.set(product._id, product)
    return map
  }, [data])

  const stockByProduct = React.useMemo(() => {
    const map = new Map<string, StockRow>()
    for (const row of data?.rows ?? []) map.set(row.productId, row)
    return map
  }, [data])

  const zeroRow = (productId: string): StockRow => ({
    _id: "",
    productId,
    fullQty: 0,
    emptyQty: 0,
    damagedQty: 0,
    rejectedQty: 0,
    newQty: 0,
  })

  // Current-stock cards paginate over the product list (20/page) with
  // a total + prev/next — the stock rows behind them are read across
  // ALL report pages, so totals and low-stock warnings stay complete.
  const STOCK_PAGE_SIZE = 20
  const stockTotalPages = Math.max(
    1,
    Math.ceil((data?.products.length ?? 0) / STOCK_PAGE_SIZE)
  )
  const stockPageClamped = Math.min(stockPage, stockTotalPages)
  const pagedProducts = (data?.products ?? []).slice(
    (stockPageClamped - 1) * STOCK_PAGE_SIZE,
    stockPageClamped * STOCK_PAGE_SIZE
  )

  // Display-only sums of the totals the report already returned — the
  // same values the page already showed, grouped for the summary band.
  const grandTotal = data ? BUCKETS.reduce((sum, b) => sum + data.totals[b.key], 0) : 0
  const oldTotal = data ? grandTotal - data.totals.newQty : 0

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.pages.stock.heading}
        sub={t.pages.stock.sub}
        action={
          isStaff ? undefined : (
            <button type="button" onClick={() => setAddStockOpen(true)} className={BTN_PRIMARY}>
              <Plus className="size-4" aria-hidden="true" />
              {t.pages.stock.addNewStockButton}
            </button>
          )
        }
      />

      {data && data.products.length > 0 && (
        <section
          className="ghd-rise relative overflow-hidden rounded-[26px] bg-[radial-gradient(120%_150%_at_8%_0%,rgb(232_121_249/0.45),transparent_52%),radial-gradient(110%_140%_at_96%_12%,rgb(16_185_129/0.45),transparent_55%),linear-gradient(135deg,rgb(109_40_217/0.94),rgb(30_27_75/0.96)_58%,rgb(6_78_59/0.94))] px-5 py-5 text-white shadow-[0_30px_70px_-24px_rgb(76_29_149/0.75)] ring-1 ring-white/25"
          aria-label={t.pages.stock.totalLabel}
        >
          <div className="relative space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-violet-200">
                  {lang === "bn" ? t.pages.stock.totalLabel : "গোডাউনে মোট সিলিন্ডার / Total cylinders in godown"}
                </p>
                <p className="mt-1 flex flex-wrap gap-2 text-xs font-bold">
                  <span className="rounded-full bg-sky-500/25 px-2.5 py-1 ring-1 ring-inset ring-sky-300/40">
                    {t.pages.stock.newSectionTitle}: <strong className="tabular-nums"><BucketCount value={data.totals.newQty} /></strong>
                  </span>
                  <span className="rounded-full bg-amber-500/25 px-2.5 py-1 ring-1 ring-inset ring-amber-300/40">
                    {t.pages.stock.oldSectionTitle}: <strong className="tabular-nums"><BucketCount value={oldTotal} /></strong>
                  </span>
                </p>
              </div>
              <p className="text-[52px] leading-none font-black tabular-nums drop-shadow-[0_6px_24px_rgb(0_0_0/0.45)]">
                <BucketCount value={grandTotal} />
              </p>
            </div>

            {/* The four numbers first, huge — Full green / Empty yellow /
                Damaged red / New blue. One glance = full picture. */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {(["fullQty", "emptyQty", "damagedQty", "newQty"] as const).map((key, i) => {
                const bucket = BUCKETS.find((b) => b.key === key)!
                return (
                  <div
                    key={key}
                    className="ghd-rise rounded-[20px] bg-white/10 p-4 ring-1 ring-white/20 backdrop-blur-md"
                    style={{ animationDelay: `${i * 80}ms` }}
                  >
                    <span className={cn("inline-flex items-center rounded-full px-2.5 py-1 text-xs font-black", BUCKET_STYLE[key]?.badge)}>
                      {bucketLabel(bucket.labelKey, lang, t.common.buckets[bucket.labelKey])}
                    </span>
                    <p className="mt-2 text-[44px] leading-none font-black tabular-nums">
                      <BucketCount value={data.totals[key]} />
                    </p>
                  </div>
                )
              })}
            </div>

            {grandTotal > 0 && (
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/10" aria-hidden="true">
                {BUCKETS.map(
                  (bucket) =>
                    data.totals[bucket.key] > 0 && (
                      <div
                        key={bucket.key}
                        className={cn("h-full transition-all duration-700", BUCKET_BAR_BRIGHT[bucket.key])}
                        style={{ width: `${(data.totals[bucket.key] / grandTotal) * 100}%` }}
                      />
                    )
                )}
              </div>
            )}
            <p className="text-sm font-semibold text-violet-100">
              {bucketLabel("rejected", lang, t.common.buckets.rejected)}:{" "}
              <strong className="text-violet-300 tabular-nums"><BucketCount value={data.totals.rejectedQty} /></strong>
            </p>
          </div>
        </section>
      )}

      {/* Belt and braces: the same Add New Stock action as the page
          header, repeated full-width right under the totals card. The
          header button can scroll away; this one cannot be missed.
          Both buttons open the simple form right here on this page —
          they used to send the dealer to the Purchases page, a page
          jump for the most basic stock task there is. */}
      {!isStaff && data && data.products.length > 0 && (
        <button
          type="button"
          onClick={() => setAddStockOpen(true)}
          className={cn(BTN_PRIMARY, "w-full")}
        >
          <Plus className="size-4" aria-hidden="true" />
          {t.pages.stock.addNewStockButton}
        </button>
      )}

      {/* Low-stock warning — computed from the rows already on this
          page (sellable = new + refilled full). One plain sentence per
          product, in the dealer's own words, so running out is seen
          BEFORE the shelf is empty. */}
      {data &&
        (() => {
          const lowItems = data.rows
            .map((row) => ({
              row,
              product: productById.get(row.productId),
              sellable: row.newQty + row.fullQty,
            }))
            // Accessories have no cylinder buckets — their sellable
            // count here would always read 0 and warn falsely.
            .filter((item) => item.product?.kind !== "accessory")
            .filter((item) => item.sellable <= LOW_STOCK_THRESHOLD)
            .sort((a, b) => a.sellable - b.sellable)
          if (lowItems.length === 0) return null
          return (
            <section
              className="ghd-rise rounded-2xl border border-amber-600/30 bg-amber-50 px-5 py-4 dark:bg-amber-950/20"
              aria-label={t.overview.lowStock.title}
            >
              <p className="text-sm font-black text-amber-800 dark:text-amber-200">
                {t.overview.lowStock.title}
              </p>
              <ul className="mt-1.5 space-y-1 text-sm">
                {lowItems.map(({ row, product, sellable }) => {
                  const label = `${product?.brand ?? "—"} ${product?.cylinderSizeKg ?? 0}kg`
                  return (
                    <li key={row.productId}>
                      {sellable <= 0
                        ? t.overview.lowStock.out(label)
                        : lang === "en" && sellable === 1
                          ? `${label} — only 1 full cylinder left`
                          : t.overview.lowStock.line(label, formatCount(sellable, lang))}
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })()}

      {/* Add New Stock — a simple inline panel on THIS page (no
          overlay, no navigation): supplier, product, quantity, buy
          price, optional paid-now. It posts through the same
          purchase API as the Purchases page, so the purchase record,
          the supplier due and the new-cylinder stock stay one
          consistent story. The full Purchases page remains for
          multi-product buys, challan numbers and back-dated buys. */}
      {!isStaff && addStockOpen && data && (
        <section
          ref={addStockPanelRef}
          className={cn(
            "ghd-scroll-anchor ghd-rise rounded-[22px] p-5",
            GLASS_CARD,
            CARD_SHADOW
          )}
          aria-label={t.pages.stock.addStockTitle}
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold tracking-tight [font-family:var(--font-display)]">
              {t.pages.stock.addStockTitle}
            </h2>
            <button
              type="button"
              onClick={() => setAddStockOpen(false)}
              aria-label={t.common.close}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            {t.pages.stock.addStockIntro}
          </p>
          <div className="mt-4">
            <AddStockForm
              suppliers={data.suppliers}
              products={data.products}
              pendingSupplierId={pendingSupplierId}
              onPendingSupplierConsumed={() => setPendingSupplierId(null)}
              onAddSupplier={() => setSupplierSheetOpen(true)}
              onDone={() => {
                setAddStockOpen(false)
                reload()
                movements.reload()
              }}
            />
          </div>
        </section>
      )}

      <section className="space-y-4">
        <h2 className="ghd-rise text-lg font-bold tracking-tight">{t.pages.stock.currentTitle}</h2>
        {loading && <SkeletonRows />}
        {error && <ErrorState onRetry={reload} />}
        {data && data.partial && <PartialNotice onRetry={reload} />}
        {data && data.products.length === 0 && (
          <EmptyState
            icon={Package}
            title={t.pages.stock.emptyTitle}
            body={t.pages.stock.emptyBody}
            action={
              isStaff ? undefined : (
                <Link href="/dashboard/products" className={BTN_PRIMARY}>
                  {t.pages.stock.addProductsButton}
                </Link>
              )
            }
          />
        )}
        {data && data.products.length > 0 && (
          <>
            <div className="grid gap-4 md:grid-cols-2">
              {pagedProducts.map((product, i) => {
                const row = stockByProduct.get(product._id) ?? zeroRow(product._id)
                // Accessories are ordinary stock: one on-hand count,
                // no cylinder buckets, no opening/adjust forms.
                if (product.kind === "accessory") {
                  return (
                    <article
                      key={product._id}
                      className={cn(
                        "ghd-rise ghd-stock-card rounded-[22px] p-5",
                        GLASS_CARD,
                        CARD_SHADOW
                      )}
                      style={{ animationDelay: `${Math.min(i, 6) * 70}ms` }}
                    >
                      <div className="flex items-baseline justify-between gap-3">
                        <h3 className="min-w-0 text-[15px] font-bold">
                          {productLabel(product, lang)}
                          <span
                            className={cn(
                              "ml-2 inline-flex items-center rounded-full px-1.5 py-px align-middle text-[11px] font-black",
                              BUCKET_BADGE_BY_LABEL.accessory
                            )}
                          >
                            {t.common.buckets.accessory}
                          </span>
                        </h3>
                        <p className="shrink-0 text-sm text-muted-foreground">
                          {/* Accessories are not cylinders — plain stock count. */}
                          স্টক / Stock:{" "}
                          <strong className="text-[32px] leading-none font-black text-amber-700 tabular-nums dark:text-amber-300">
                            <BucketCount value={row.accessoryQty ?? 0} />
                          </strong>
                        </p>
                      </div>
                    </article>
                  )
                }
                const total = BUCKETS.reduce((sum, b) => sum + row[b.key], 0)
                const max = Math.max(1, ...BUCKETS.map((b) => row[b.key]))
                const refillTotal = row.fullQty + row.emptyQty + row.damagedQty + row.rejectedQty
                const refillBucketsEmpty = refillTotal === 0
                return (
                  <article
                    key={product._id}
                    className={cn(
                      "ghd-rise ghd-stock-card rounded-[22px] p-5",
                      GLASS_CARD,
                      CARD_SHADOW
                    )}
                    style={{ animationDelay: `${Math.min(i, 6) * 70}ms` }}
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className="min-w-0 text-lg font-black">
                        {product.brand ? (
                          <BrandLabel product={product} chipClassName="px-3 py-1 text-[15px]" />
                        ) : (
                          t.pages.stock.unknownProduct
                        )}
                      </h3>
                      <p className="shrink-0 text-sm text-muted-foreground">
                        {lang === "bn" ? t.pages.stock.totalLabel : "মোট সিলিন্ডার / Total cylinders"}:{" "}
                        <strong className="text-[28px] leading-none font-black text-violet-700 tabular-nums dark:text-violet-300">
                          <BucketCount value={total} />
                        </strong>
                      </p>
                    </div>
                    {/* Section totals kept (new vs refill/old), then every
                        bucket as its own big colour tile: Full green,
                        Empty yellow, Damaged red, New blue, Rejected violet. */}
                    <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5">
                        <Sparkles className="size-3.5 text-sky-600 dark:text-sky-300" aria-hidden="true" />
                        {t.pages.stock.newSectionTitle} {t.common.total}:{" "}
                        <strong className="text-sm text-blue-700 tabular-nums dark:text-sky-300"><BucketCount value={row.newQty} /></strong>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <RefreshCcw className="size-3.5 text-amber-600 dark:text-amber-300" aria-hidden="true" />
                        {t.pages.stock.oldSectionTitle} {t.common.total}:{" "}
                        <strong className="text-sm text-amber-700 tabular-nums dark:text-amber-300"><BucketCount value={refillTotal} /></strong>
                      </span>
                    </p>
                    <div className="mt-3 grid grid-cols-2 gap-3">
                      {(["fullQty", "emptyQty", "damagedQty", "newQty", "rejectedQty"] as const).map((key) => {
                        const bucket = BUCKETS.find((b) => b.key === key)!
                        return (
                          <BucketRow
                            key={key}
                            bucketKey={key}
                            label={bucketLabel(bucket.labelKey, lang, t.common.buckets[bucket.labelKey])}
                            value={row[key]}
                            max={max}
                          />
                        )
                      })}
                    </div>

                    {!isStaff && (
                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      {refillBucketsEmpty && (
                        <button
                          type="button"
                          onClick={() => setOpeningFor(product)}
                          className={BTN_GHOST}
                        >
                          {t.pages.stock.openingButton}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setAdjustFor({ product, row })}
                        className={BTN_SECONDARY}
                      >
                        {t.pages.stock.adjustButton}
                      </button>
                    </div>
                    )}

                    {/* Adjust form — INLINE, directly under the tapped
                        card's buttons, so it opens where the dealer is
                        already looking (the page-level effect scrolls
                        it into view). It used to open in a Sheet at the
                        page's top, away from the tap. */}
                    {!isStaff && adjustFor?.product._id === product._id && (
                      <div
                        ref={adjustPanelRef}
                        className="ghd-scroll-anchor mt-5 border-t border-dashed border-border pt-4"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <h4 className="text-base font-bold tracking-tight [font-family:var(--font-display)]">
                            {t.pages.stock.adjustTitle}
                          </h4>
                          <button
                            type="button"
                            onClick={() => setAdjustFor(null)}
                            aria-label={t.common.close}
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <X className="h-5 w-5" aria-hidden="true" />
                          </button>
                        </div>
                        <div className="mt-4">
                          <AdjustStockForm
                            key={adjustFor.product._id}
                            product={adjustFor.product}
                            row={adjustFor.row}
                            onDone={() => {
                              setAdjustFor(null)
                              reload()
                              movements.reload()
                            }}
                          />
                        </div>
                      </div>
                    )}
                  </article>
                )
              })}
            </div>
            <Pagination
              page={stockPageClamped}
              totalPages={stockTotalPages}
              total={data.products.length}
              showing={pagedProducts.length}
              onPage={setStockPage}
            />
          </>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <h2 className="ghd-rise text-lg font-bold tracking-tight">{t.pages.stock.movementsTitle}</h2>
          <div className="flex items-end gap-2.5">
            <Field label={t.pages.stock.fromLabel}>
              <input
                type="date"
                className={INPUT_CLASS}
                value={from}
                onChange={(event) => {
                  setFrom(event.target.value)
                  setMovementPage(1)
                }}
              />
            </Field>
            <Field label={t.pages.stock.toLabel}>
              <input
                type="date"
                className={INPUT_CLASS}
                value={to}
                onChange={(event) => {
                  setTo(event.target.value)
                  setMovementPage(1)
                }}
              />
            </Field>
          </div>
        </div>

        {movements.loading && <SkeletonRows rows={3} />}
        {movements.error && <ErrorState onRetry={movements.reload} />}
        {movements.data && movements.data.items.length === 0 && (
          <p className="rounded-2xl border border-dashed border-border bg-card/60 px-5 py-8 text-center text-sm text-muted-foreground">
            {t.pages.stock.movementsEmpty}
          </p>
        )}
        {movements.data && movements.data.items.length > 0 && (
          <>
            <ul className="space-y-2.5" role="list">
              {movements.data.items.map((movement) => (
                <MovementRow key={movement._id} movement={movement} product={productById.get(movement.productId)} onOpen={() => setDetailMovement(movement)} />
              ))}
            </ul>
            <Pagination
              page={movements.data.page}
              totalPages={movements.data.totalPages}
              total={movements.data.total}
              showing={movements.data.items.length}
              onPage={setMovementPage}
            />
          </>
        )}
      </section>

      <Sheet
        open={!isStaff && openingFor !== null}
        title={t.pages.stock.openingTitle}
        onClose={() => setOpeningFor(null)}
      >
        {openingFor && (
          <OpeningStockForm
            product={openingFor}
            onDone={() => {
              setOpeningFor(null)
              reload()
              movements.reload()
            }}
          />
        )}
      </Sheet>

      <Sheet
        open={detailMovement !== null}
        title={lang === "bn" ? "বিস্তারিত হিসাব" : "Movement details"}
        onClose={() => setDetailMovement(null)}
      >
        {detailMovement && (
          <MovementDetail movement={detailMovement} product={productById.get(detailMovement.productId)} />
        )}
      </Sheet>

      {/* "+ Add supplier" from inside the add-stock form — elevated
          so it stacks over nothing else here but keeps the same
          layering rule as the Purchases page. The saved supplier is
          auto-selected by the form once the reload lands. */}
      <Sheet
        open={!isStaff && supplierSheetOpen}
        elevated
        title={t.pages.purchases.supplierFormTitle}
        onClose={() => setSupplierSheetOpen(false)}
      >
        {data && (
          <SupplierForm
            brands={data.brands}
            onDone={(saved) => {
              setSupplierSheetOpen(false)
              if (saved) setPendingSupplierId(saved._id)
              reload()
            }}
          />
        )}
      </Sheet>

    </div>
  )
}

/**
 * Add New Stock — the simple on-page purchase. Supplier, one product,
 * quantity, buy price, optional paid-now: it posts through the SAME
 * createPurchase API the Purchases page uses, so the purchase record,
 * the supplier due and the new-cylinder stock all stay consistent.
 * The selling price sent is the product's current sell price — exactly
 * what the Purchases form pre-fills as its default — and "paid now"
 * mirrors that form's follow-up recordPurchasePayment. Errors stay
 * inline in the form, in the dealer's language, via apiErrorMessage.
 */
function AddStockForm({
  suppliers,
  products,
  pendingSupplierId,
  onPendingSupplierConsumed,
  onAddSupplier,
  onDone,
}: {
  suppliers: Supplier[]
  products: Product[]
  /** A supplier just created from this form — auto-select once it lands in the refreshed list. */
  pendingSupplierId: string | null
  onPendingSupplierConsumed: () => void
  onAddSupplier: () => void
  onDone: () => void
}) {
  const { lang, t } = useDashboardLanguage()
  const toast = useToast()
  const activeProducts = products.filter((p) => p.status === "active")
  const activeSuppliers = suppliers.filter((s) => s.status === "active")
  // One supplier on the books is the everyday case — preselect it so
  // the dealer never has to open the picker at all.
  const [supplierId, setSupplierId] = React.useState(() =>
    activeSuppliers.length === 1 ? activeSuppliers[0]!._id : ""
  )
  const [productId, setProductId] = React.useState("")
  const [qty, setQty] = React.useState("1")
  const [costTaka, setCostTaka] = React.useState("")
  const [paidNow, setPaidNow] = React.useState("")
  const [method, setMethod] = React.useState<PaymentMethod>("cash")
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const purchaseKeyRef = React.useRef(newIdempotencyKey("purchase"))
  // Persisted key for the paid-now payment (see purchases form):
  // the Purchases list-row retry reuses it after this form closes.

  React.useEffect(() => {
    if (!pendingSupplierId) return
    if (suppliers.some((s) => s._id === pendingSupplierId)) {
      setSupplierId(pendingSupplierId)
      onPendingSupplierConsumed()
    }
  }, [pendingSupplierId, suppliers, onPendingSupplierConsumed])

  const selectProduct = (id: string) => {
    setProductId(id)
    const product = activeProducts.find((p) => p._id === id)
    if (product) setCostTaka(poishaToTakaInput(product.purchasePrice))
  }

  const qtyNumber = Number(qty)
  const costPoisha = takaToPoisha(costTaka)
  const totalPoisha =
    Number.isSafeInteger(qtyNumber) && qtyNumber >= 1 && costPoisha !== null
      ? qtyNumber * costPoisha
      : 0
  const paidPoisha = paidNow.trim() === "" ? 0 : (takaToPoisha(paidNow) ?? -1)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const product = activeProducts.find((p) => p._id === productId)
    // Same checks as before — but each failure now says exactly what
    // to fix, in one plain line, instead of a generic "something went
    // wrong" the dealer cannot act on.
    if (supplierId === "") {
      setError(t.pages.stock.addStockNeedSupplier)
      return
    }
    if (!product) {
      setError(t.pages.stock.addStockNeedProduct)
      return
    }
    if (
      !Number.isSafeInteger(qtyNumber) ||
      qtyNumber < 1 ||
      costPoisha === null ||
      costPoisha < 0 ||
      paidPoisha < 0
    ) {
      setError(t.pages.stock.addStockCheckNumbers)
      return
    }
    if (paidPoisha > totalPoisha) {
      setError(t.common.amountUpTo(formatTaka(totalPoisha, lang)))
      return
    }
    setError(null)
    setBusy(true)
    try {
      const purchase = await createPurchase({
        supplierId,
        items: [
          {
            productId: product._id,
            quantity: qtyNumber,
            unitCostPoisha: costPoisha,
            sellingPricePoisha: product.sellingPrice,
          },
        ],
        idempotencyKey: purchaseKeyRef.current,
      })
      if (paidPoisha > 0) {
        const attempt = persistedIdempotencyAttempt(
          JSON.stringify([purchase._id, paidPoisha, method]),
          "purpay"
        )
        try {
          await recordPurchasePayment(purchase._id, {
            amountPoisha: paidPoisha,
            method,
            idempotencyKey: attempt.key,
          })
          clearPersistedIdempotencyAttempt("purpay", attempt.fingerprint, attempt.key)
        } catch {
          // Purchase posted; the payment can be recorded from the
          // Purchases page — the same fallback as the Purchases form.
          toast.error(t.pages.sales.paymentFailedToast)
          onDone()
          return
        }
      }
      toast.success(t.pages.stock.addStockSaved)
      onDone()
    } catch (err) {
      setError(apiErrorMessage(err, t))
      setBusy(false)
    }
  }

  if (activeProducts.length === 0) {
    return (
      <p className="text-sm leading-relaxed text-muted-foreground">
        {t.pages.stock.addStockNoProducts}
      </p>
    )
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <Field label={t.pages.purchases.supplierLabel}>
          <select
            className={SELECT_CLASS}
            value={supplierId}
            onChange={(event) => setSupplierId(event.target.value)}
          >
            <option value="">{t.pages.purchases.supplierLabel}</option>
            {activeSuppliers.map((supplier) => (
              <option key={supplier._id} value={supplier._id}>
                {supplier.name}
              </option>
            ))}
          </select>
        </Field>
        {suppliers.length === 0 ? (
          <>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {t.pages.stock.addStockNoSupplier}
            </p>
            <button type="button" onClick={onAddSupplier} className={cn(BTN_PRIMARY, "mt-2")}>
              <Plus className="size-4" aria-hidden="true" />
              {t.pages.purchases.addSupplier}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={onAddSupplier}
            className="mt-2 text-sm font-bold text-[#175c3a] hover:underline dark:text-green-300"
          >
            + {t.pages.purchases.addSupplier}
          </button>
        )}
      </div>

      <Field label={t.pages.sales.productLabel}>
        <select
          className={SELECT_CLASS}
          value={productId}
          onChange={(event) => selectProduct(event.target.value)}
        >
          <option value="">{t.pages.sales.productLabel}</option>
          {activeProducts.map((product) => (
            <option key={product._id} value={product._id}>
              {productLabel(product)}
            </option>
          ))}
        </select>
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label={t.pages.stock.addStockQtyLabel}>
          <input
            className={INPUT_CLASS}
            inputMode="numeric"
            value={qty}
            onChange={(event) => setQty(event.target.value)}
          />
        </Field>
        <Field label={t.pages.purchases.costLabel}>
          <input
            className={INPUT_CLASS}
            inputMode="decimal"
            value={costTaka}
            onChange={(event) => setCostTaka(event.target.value)}
          />
        </Field>
      </div>

      {totalPoisha > 0 && (
        <div className="flex items-baseline justify-between border-t border-dashed border-border pt-3">
          <span className="text-sm font-bold">{t.common.total}</span>
          <span className="text-xl font-black tabular-nums">{formatTaka(totalPoisha, lang)}</span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Field label={t.pages.sales.paidNowLabel} hint={t.pages.purchases.paidNowHint}>
          <input
            className={INPUT_CLASS}
            inputMode="decimal"
            value={paidNow}
            onChange={(event) => setPaidNow(event.target.value)}
            placeholder="0"
          />
        </Field>
        <Field label={t.common.method}>
          <select
            className={SELECT_CLASS}
            value={method}
            onChange={(event) => setMethod(event.target.value as PaymentMethod)}
          >
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {t.common.methods[m]}
              </option>
            ))}
          </select>
        </Field>
      </div>

      {error && (
        <p role="alert" className="text-sm font-semibold text-[#b3271e] dark:text-red-300">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} className={cn(BTN_PRIMARY, "w-full")}>
        {busy ? t.common.saving : t.common.save}
      </button>
    </form>
  )
}

/** Count-up for stock numbers; reduced-motion gets the real figure instantly. */
function BucketCount({ value }: { value: number }) {
  const { lang } = useDashboardLanguage()
  const [display, setDisplay] = React.useState(0)
  const fromRef = React.useRef(0)
  React.useEffect(() => {
    const from = fromRef.current
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || from === value) {
      fromRef.current = value
      setDisplay(value)
      return
    }
    let frame = 0
    const start = performance.now()
    const tick = (now: number) => {
      const progress = Math.min((now - start) / 850, 1)
      const current = from + (value - from) * (1 - Math.pow(1 - progress, 3))
      fromRef.current = current
      setDisplay(current)
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value])
  return <>{formatCount(Math.round(display), lang)}</>
}

function MovementRow({ movement, product, onOpen }: { movement: StockMovementRow; product?: Product; onOpen?: () => void }) {
  const { lang, t } = useDashboardLanguage()
  const isIn = movement.direction === "in"
  const bn = lang === "bn"
  // Clear dealer language: what happened, in plain words.
  const plain: Record<string, { bn: string; en: string }> = {
    sale: { bn: "বিক্রি হয়েছে", en: "Sold" },
    exchange: { bn: "খালি সিলিন্ডার ফেরত এসেছে", en: "Empty cylinder returned" },
    purchase: { bn: "কিনে স্টকে ঢুকেছে", en: "Purchased into stock" },
    refill_dispatch: { bn: "রিফিলে পাঠানো হয়েছে", en: "Sent for refill" },
    refill_receipt: { bn: "রিফিল হয়ে ফিরেছে", en: "Refill received" },
    refill_replacement: { bn: "রিফিল বদলি হয়েছে", en: "Refill replaced" },
    opening_stock: { bn: "শুরুর স্টক লেখা হয়েছে", en: "Opening stock recorded" },
    adjustment: {
      bn: isIn ? "স্টকে যোগ করা হয়েছে" : "স্টক থেকে কমানো হয়েছে",
      en: isIn ? "Added to stock" : "Removed from stock",
    },
  }
  const typeLabel =
    plain[movement.movementType]?.[bn ? "bn" : "en"] ??
    (t.pages.stock.movementTypes as Record<string, string>)[movement.movementType] ??
    movement.movementType.replace(/_/g, " ")
  // Translate known English system notes to Bangla; show user reason in full.
  const rawNote = movement.reason || movement.note || ""
  const noteBn: Array<[RegExp, string]> = [
    [/Empty cylinder returned on sale.*/i, "বিক্রির সময় কাস্টমার খালি সিলিন্ডার ফেরত দিয়েছেন"],
    [/Refill \(exchange\) sale.*/i, "রিফিল বিক্রি — ভরা সিলিন্ডার দেওয়া হয়েছে, খালিটা ফেরত"],
    [/New cylinder sale.*/i, "নতুন সিলিন্ডার বিক্রি"],
    [/AI assistant:\s*(.*)/i, "AI সহকারী দিয়ে যোগ করা: $1"],
    [/Opening stock.*/i, "শুরুর হিসাব"],
  ]
  let note = rawNote
  if (bn) {
    for (const [re, rep] of noteBn) {
      if (re.test(rawNote)) { note = rawNote.replace(re, rep); break }
    }
  }
  const qty = formatCount(movement.quantity, lang)
  return (
    <li>
      <button type="button" onClick={onOpen} className={cn("flex w-full items-start gap-3.5 rounded-[20px] px-4 py-3.5 text-left transition active:scale-[0.99]", GLASS_CARD, CARD_SHADOW)}>
      <span className={cn("mt-0.5 inline-flex shrink-0 rounded-xl p-2.5", isIn ? "bg-gradient-to-br from-emerald-500 to-emerald-700 text-white shadow-[0_6px_16px_rgb(16_185_129/0.4)]" : "bg-gradient-to-br from-rose-400 to-rose-700 text-white shadow-[0_6px_16px_rgb(244_63_94/0.4)]")}>
        {isIn ? <ArrowDownToLine className="size-4" aria-hidden="true" /> : <ArrowUpFromLine className="size-4" aria-hidden="true" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-black leading-snug">
          {typeLabel}
          <span className={cn("ml-2 align-middle text-base font-black tabular-nums", isIn ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300")}>
            {isIn ? "+" : "−"}{qty} {bn ? "টা" : "pcs"}
          </span>
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] font-semibold text-muted-foreground">
          {product ? <BrandLabel product={product} /> : "—"}
          <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-black", BUCKET_BADGE_BY_LABEL[movement.stockBucket])}>
            {t.common.buckets[movement.stockBucket]}
          </span>
          <span>· {formatDate(movement.createdAt, lang)}</span>
        </p>
        {note ? <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{note}</p> : null}
        <p className="mt-1 text-[12px] font-bold text-violet-700 dark:text-violet-300">{bn ? "বিস্তারিত দেখতে চাপ দিন ›" : "Tap for details ›"}</p>
      </div>
      </button>
    </li>
  )
}


function MovementDetail({ movement, product }: { movement: StockMovementRow; product?: Product }) {
  const { lang, t } = useDashboardLanguage()
  const bn = lang === "bn"
  const isIn = movement.direction === "in"
  const plain: Record<string, { bn: string; en: string }> = {
    sale: { bn: "বিক্রি হয়েছে", en: "Sold" },
    exchange: { bn: "খালি সিলিন্ডার ফেরত এসেছে", en: "Empty cylinder returned" },
    purchase: { bn: "কিনে স্টকে ঢুকেছে", en: "Purchased into stock" },
    refill_dispatch: { bn: "রিফিলে পাঠানো হয়েছে", en: "Sent for refill" },
    refill_receipt: { bn: "রিফিল হয়ে ফিরেছে", en: "Refill received" },
    refill_replacement: { bn: "রিফিল বদলি হয়েছে", en: "Refill replaced" },
    opening_stock: { bn: "শুরুর স্টক লেখা হয়েছে", en: "Opening stock recorded" },
    adjustment: { bn: isIn ? "স্টকে যোগ করা হয়েছে" : "স্টক থেকে কমানো হয়েছে", en: isIn ? "Added to stock" : "Removed from stock" },
  }
  const title = plain[movement.movementType]?.[bn ? "bn" : "en"] ?? movement.movementType
  const rawNote = movement.reason || movement.note || ""
  let note = rawNote
  if (bn) {
    const map: Array<[RegExp, string]> = [
      [/Empty cylinder returned on sale.*/i, "বিক্রির সময় কাস্টমার খালি সিলিন্ডার ফেরত দিয়েছেন"],
      [/Refill \(exchange\) sale.*/i, "রিফিল বিক্রি — ভরা সিলিন্ডার দেওয়া হয়েছে, খালিটা ফেরত"],
      [/AI assistant:\s*(.*)/i, "AI সহকারী দিয়ে যোগ করা: $1"],
    ]
    for (const [re, rep] of map) if (re.test(rawNote)) { note = rawNote.replace(re, rep); break }
  }
  const when = new Date(movement.createdAt).toLocaleString(bn ? "bn-BD" : "en-GB", { dateStyle: "full", timeStyle: "short" })
  const rows: Array<[string, React.ReactNode]> = [
    [bn ? "কি হয়েছে" : "What happened", title],
    [bn ? "ব্র্যান্ড ও সাইজ" : "Brand & size", product ? <BrandLabel product={product} /> : (movement.productName ?? "—")],
    [bn ? "ধরন" : "Type", t.common.buckets[movement.stockBucket]],
    [bn ? "কয়টা" : "Quantity", `${isIn ? "+" : "−"}${formatCount(movement.quantity, lang)} ${bn ? "টা" : "pcs"}`],
    ...(movement.balanceBefore !== undefined ? [[bn ? "আগে স্টক ছিল" : "Stock before", `${formatCount(movement.balanceBefore, lang)} ${bn ? "টা" : "pcs"}`] as [string, React.ReactNode]] : []),
    ...(movement.balanceAfter !== undefined ? [[bn ? "পরে স্টক হলো" : "Stock after", `${formatCount(movement.balanceAfter, lang)} ${bn ? "টা" : "pcs"}`] as [string, React.ReactNode]] : []),
    [bn ? "কে করেছে" : "Done by", movement.createdByName ?? (bn ? "জানা নেই" : "Unknown")],
    [bn ? "কবে" : "When", when],
    ...(note ? [[bn ? "কারণ / নোট" : "Reason / note", note] as [string, React.ReactNode]] : []),
  ]
  return (
    <div className="space-y-4">
      <div className={cn("rounded-[20px] px-4 py-4 text-center", isIn ? "bg-emerald-500/10" : "bg-rose-500/10")}>
        <p className="text-lg font-black">{title}</p>
        <p className={cn("text-3xl font-black tabular-nums", isIn ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300")}>
          {isIn ? "+" : "−"}{formatCount(movement.quantity, lang)} {bn ? "টা" : "pcs"}
        </p>
        {movement.balanceBefore !== undefined && movement.balanceAfter !== undefined && (
          <p className="mt-1 text-sm font-bold text-muted-foreground">
            {formatCount(movement.balanceBefore, lang)} → {formatCount(movement.balanceAfter, lang)} {bn ? "টা" : "pcs"}
          </p>
        )}
      </div>
      <dl className="divide-y divide-border/60">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-start justify-between gap-4 py-2.5">
            <dt className="shrink-0 text-[13px] font-bold text-muted-foreground">{label}</dt>
            <dd className="text-right text-[14px] font-bold">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

function OpeningStockForm({ product, onDone }: { product: Product; onDone: () => void }) {
  const { t } = useDashboardLanguage()
  const toast = useToast()
  const [quantities, setQuantities] = React.useState({ full: "0", empty: "0", damaged: "0", rejected: "0" })
  const [note, setNote] = React.useState("")
  const [busy, setBusy] = React.useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const parsed = {
      full: Number(quantities.full || "0"),
      empty: Number(quantities.empty || "0"),
      damaged: Number(quantities.damaged || "0"),
      rejected: Number(quantities.rejected || "0"),
    }
    if (Object.values(parsed).some((v) => !Number.isSafeInteger(v) || v < 0)) {
      toast.error(t.common.somethingWrong)
      return
    }
    setBusy(true)
    // Persisted attempt keyed by product + quantities (note excluded
    // — see lib/api.ts): an unchanged retry reuses the key, editing
    // a quantity mints a new one instead of silently replaying the
    // first quantities. Same fingerprint as the Products-page LPG
    // opening flow, whose failure toast sends the dealer here.
    const attempt = persistedIdempotencyAttempt(
      JSON.stringify([product._id, parsed.full, parsed.empty, parsed.damaged, parsed.rejected]),
      "opening"
    )
    try {
      await recordOpeningStock({
        productId: product._id,
        quantities: parsed,
        idempotencyKey: attempt.key,
        note: note.trim() || undefined,
      })
      clearPersistedIdempotencyAttempt("opening", attempt.fingerprint, attempt.key)
      toast.success(t.pages.stock.openingSaved)
      onDone()
    } catch (error) {
      toast.error(apiErrorMessage(error, t))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="rounded-2xl bg-muted/50 px-4 py-3 text-sm leading-relaxed text-muted-foreground dark:bg-white/[0.04]">
        <strong className="text-foreground">
          <BrandLabel product={product} />
        </strong>{" "}
        — {t.pages.stock.openingBody}
      </p>
      <div className="grid grid-cols-2 gap-3">
        {(["full", "empty", "damaged", "rejected"] as const).map((bucket) => (
          <Field key={bucket} label={t.common.buckets[bucket]}>
            <input
              className={INPUT_CLASS}
              inputMode="numeric"
              value={quantities[bucket]}
              onChange={(event) =>
                setQuantities((current) => ({ ...current, [bucket]: event.target.value }))
              }
            />
          </Field>
        ))}
      </div>
      <Field label={t.common.note}>
        <input className={INPUT_CLASS} value={note} onChange={(event) => setNote(event.target.value)} />
      </Field>
      <button type="submit" disabled={busy} className={cn(BTN_PRIMARY, "w-full")}>
        {busy ? t.common.saving : t.common.save}
      </button>
    </form>
  )
}

const ADJUST_BUCKETS: { bucket: StockAdjustmentBucket; rowKey: "fullQty" | "emptyQty" | "damagedQty" | "rejectedQty" }[] = [
  { bucket: "full", rowKey: "fullQty" },
  { bucket: "empty", rowKey: "emptyQty" },
  { bucket: "damaged", rowKey: "damagedQty" },
  { bucket: "rejected", rowKey: "rejectedQty" },
]

/**
 * Manual correction for ONE refill bucket, available any time (unlike
 * one-time opening stock): pick the bucket, say add or remove, how
 * many, and WHY — the backend stores it as an auditable movement.
 * "New" is deliberately absent: new-cylinder stock comes from
 * purchases only.
 */
function AdjustStockForm({
  product,
  row,
  onDone,
}: {
  product: Product
  row: StockRow
  onDone: () => void
}) {
  const { lang, t } = useDashboardLanguage()
  const toast = useToast()
  const [bucket, setBucket] = React.useState<StockAdjustmentBucket>("empty")
  const [direction, setDirection] = React.useState<"add" | "remove">("add")
  const [qty, setQty] = React.useState("")
  const [reason, setReason] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [formError, setFormError] = React.useState<string | null>(null)

  const currentFor = (b: StockAdjustmentBucket) =>
    row[ADJUST_BUCKETS.find((entry) => entry.bucket === b)!.rowKey]

  const fail = (message: string) => {
    setFormError(message)
    toast.error(message)
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const quantity = Number(qty)
    if (!Number.isSafeInteger(quantity) || quantity < 1) {
      fail(t.common.errors.invalidQuantity)
      return
    }
    if (!reason.trim()) {
      fail(t.common.errors.reasonRequired)
      return
    }
    setBusy(true)
    setFormError(null)
    // Persisted attempt keyed by the full adjustment: an unchanged
    // retry reuses the key (no double adjustment), editing bucket /
    // direction / quantity / reason mints a new one instead of
    // silently replaying the first adjustment.
    const attempt = persistedIdempotencyAttempt(
      JSON.stringify([product._id, bucket, direction === "add" ? quantity : -quantity, reason.trim()]),
      "adjust"
    )
    try {
      await recordStockAdjustment({
        productId: product._id,
        bucket,
        delta: direction === "add" ? quantity : -quantity,
        reason: reason.trim(),
        idempotencyKey: attempt.key,
      })
      clearPersistedIdempotencyAttempt("adjust", attempt.fingerprint, attempt.key)
      toast.success(t.pages.stock.adjustSaved)
      onDone()
    } catch (error) {
      fail(apiErrorMessage(error, t))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="rounded-2xl bg-muted/50 px-4 py-3 text-sm leading-relaxed text-muted-foreground dark:bg-white/[0.04]">
        <strong className="text-foreground">
          <BrandLabel product={product} />
        </strong>{" "}
        — {t.pages.stock.adjustBody}
      </p>

      <Field label={t.pages.stock.adjustBucketLabel}>
        <div className="grid grid-cols-2 gap-2.5">
          {ADJUST_BUCKETS.map(({ bucket: b }) => (
            <button
              key={b}
              type="button"
              onClick={() => setBucket(b)}
              aria-pressed={bucket === b}
              className={cn(
                "rounded-xl border px-3.5 py-2.5 text-left shadow-sm transition-colors",
                bucket === b
                  ? "border-[#175c3a] bg-[#175c3a]/[0.07] dark:border-green-500 dark:bg-green-400/10"
                  : "border-input bg-background hover:bg-accent"
              )}
            >
              <span className="block text-sm font-bold">{t.common.buckets[b]}</span>
              <span className="mt-0.5 block text-xs text-muted-foreground tabular-nums">
                {t.pages.stock.adjustCurrent(formatCount(currentFor(b), lang))}
              </span>
            </button>
          ))}
        </div>
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label={t.pages.stock.adjustQtyLabel}>
          <input
            className={INPUT_CLASS}
            inputMode="numeric"
            value={qty}
            onChange={(event) => setQty(event.target.value)}
          />
        </Field>
        <Field label={t.pages.stock.adjustDirectionLabel}>
          <div className="grid grid-cols-2 gap-1 rounded-xl border border-input bg-background p-1 shadow-sm">
            {(
              [
                { value: "add", label: t.pages.stock.adjustAdd },
                { value: "remove", label: t.pages.stock.adjustRemove },
              ] as const
            ).map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setDirection(option.value)}
                aria-pressed={direction === option.value}
                className={cn(
                  "h-9 rounded-lg text-sm font-bold transition-colors",
                  direction === option.value
                    ? "bg-[#175c3a] text-white dark:bg-green-700"
                    : "text-muted-foreground hover:bg-accent"
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </Field>
      </div>

      <Field label={t.pages.stock.adjustReasonLabel}>
        <input
          className={INPUT_CLASS}
          value={reason}
          placeholder={t.pages.stock.adjustReasonPlaceholder}
          onChange={(event) => setReason(event.target.value)}
        />
      </Field>

      {formError && (
        <p className="rounded-xl bg-[#b3271e]/10 px-3.5 py-2.5 text-sm font-semibold text-[#b3271e] dark:bg-red-400/10 dark:text-red-300">
          {formError}
        </p>
      )}

      <button type="submit" disabled={busy} className={cn(BTN_PRIMARY, "w-full")}>
        {busy ? t.common.saving : t.common.save}
      </button>
    </form>
  )
}
