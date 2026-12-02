"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowDownToLine, ArrowUpFromLine, Package } from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"
import {
  fetchProducts,
  fetchReport,
  formatCount,
  newIdempotencyKey,
  recordOpeningStock,
  recordStockAdjustment,
  type Product,
  type StockAdjustmentBucket,
  type StockMovementRow,
  type StockRow,
  type StockTotals,
} from "@/lib/api"
import { apiErrorMessage } from "@/lib/errors"
import { useToast } from "@/components/toast"
import { useDashboardLanguage } from "./language"
import {
  BTN_GHOST,
  BTN_PRIMARY,
  CARD_SHADOW,
  EmptyState,
  ErrorState,
  Field,
  INPUT_CLASS,
  PageHeader,
  PartialNotice,
  Sheet,
  SkeletonRows,
  formatDate,
  productLabel,
  todayInputValue,
  useApiData,
} from "./ui-bits"

const BUCKET_STYLE: Record<string, { bar: string; text: string }> = {
  newQty: { bar: "bg-[#0c3527] dark:bg-emerald-600", text: "text-[#0c3527] dark:text-emerald-300" },
  fullQty: { bar: "bg-[#175c3a] dark:bg-green-500", text: "text-[#175c3a] dark:text-green-400" },
  emptyQty: { bar: "bg-[#e9a13b]", text: "text-[#9a6a14] dark:text-amber-300" },
  damagedQty: { bar: "bg-[#b3271e] dark:bg-red-500", text: "text-[#b3271e] dark:text-red-400" },
  rejectedQty: { bar: "bg-[#7a1610] dark:bg-red-800", text: "text-[#7a1610] dark:text-red-300" },
}

const BUCKETS = [
  { key: "newQty", labelKey: "new" },
  { key: "fullQty", labelKey: "full" },
  { key: "emptyQty", labelKey: "empty" },
  { key: "damagedQty", labelKey: "damaged" },
  { key: "rejectedQty", labelKey: "rejected" },
] as const

/**
 * Stock — current buckets per product from the Step 9 current-stock
 * report (New kept separate), one-time opening stock where the API's
 * rule allows it (all four refill buckets still zero), and the
 * stock-movement history report for a chosen period.
 */
export function StockPage() {
  const { t } = useDashboardLanguage()
  const [openingFor, setOpeningFor] = React.useState<Product | null>(null)
  const [adjustFor, setAdjustFor] = React.useState<{ product: Product; row: StockRow } | null>(null)
  const [from, setFrom] = React.useState(() => {
    const d = new Date(Date.now() - 29 * 24 * 60 * 60 * 1000)
    return d.toISOString().slice(0, 10)
  })
  const [to, setTo] = React.useState(todayInputValue())
  const [movementPage, setMovementPage] = React.useState(1)

  const { data, error, loading, reload } = useApiData(
    async (signal) => {
      // Partial-load resilience: if only one of the two fetches fails,
      // render what DID load under a partial notice instead of killing
      // the whole page. Both failing is still the full error state.
      const [stockResult, productsResult] = await Promise.allSettled([
        fetchReport<StockRow, StockTotals>({ type: "current-stock", limit: 100, signal }),
        fetchProducts(signal),
      ])
      if (stockResult.status === "rejected" && productsResult.status === "rejected") {
        throw stockResult.reason
      }
      const stockReport = stockResult.status === "fulfilled" ? stockResult.value : null
      const rows = stockReport?.items ?? []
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
        partial: stockResult.status === "rejected" || productsResult.status === "rejected",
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

  return (
    <div className="space-y-6">
      <PageHeader title={t.pages.stock.heading} sub={t.pages.stock.sub} />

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
              <Link href="/dashboard/products" className={BTN_PRIMARY}>
                {t.pages.stock.addProductsButton}
              </Link>
            }
          />
        )}
        {data && data.products.length > 0 && (
          <>
            <div className="grid gap-4 md:grid-cols-2">
              {data.products.map((product, i) => {
                const row = stockByProduct.get(product._id) ?? zeroRow(product._id)
                const total = BUCKETS.reduce((sum, b) => sum + row[b.key], 0)
                const max = Math.max(1, ...BUCKETS.map((b) => row[b.key]))
                const refillBucketsEmpty =
                  row.fullQty + row.emptyQty + row.damagedQty + row.rejectedQty === 0
                return (
                  <article
                    key={product._id}
                    className={cn("ghd-rise rounded-2xl border border-border/70 bg-card p-5", CARD_SHADOW)}
                    style={{ animationDelay: `${Math.min(i, 6) * 70}ms` }}
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className="truncate text-[15px] font-bold">
                        {product.brand ? productLabel(product) : t.pages.stock.unknownProduct}
                      </h3>
                      <p className="shrink-0 text-sm text-muted-foreground">
                        {t.pages.stock.totalLabel}:{" "}
                        <strong className="text-base font-black text-foreground tabular-nums">
                          <BucketCount value={total} />
                        </strong>
                      </p>
                    </div>
                    <div className="mt-4 space-y-3.5">
                      {BUCKETS.map((bucket) => (
                        <div key={bucket.key}>
                          <div className="flex items-baseline justify-between text-sm">
                            <span className="font-medium text-foreground/85">
                              {t.common.buckets[bucket.labelKey]}
                            </span>
                            <span className={cn("text-base font-black tabular-nums", BUCKET_STYLE[bucket.key]?.text)}>
                              <BucketCount value={row[bucket.key]} />
                            </span>
                          </div>
                          <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-muted shadow-[inset_0_1px_2px_rgb(12_53_39/0.12)] dark:shadow-[inset_0_1px_2px_rgb(0_0_0/0.5)]">
                            <div
                              className={cn("h-full rounded-full", BUCKET_STYLE[bucket.key]?.bar)}
                              style={{ width: `${Math.max(row[bucket.key] > 0 ? 3 : 0, (row[bucket.key] / max) * 100)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      {refillBucketsEmpty && (
                        <button
                          type="button"
                          onClick={() => setOpeningFor(product)}
                          className="text-sm font-bold text-[#175c3a] hover:underline dark:text-green-300"
                        >
                          {t.pages.stock.openingButton}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setAdjustFor({ product, row })}
                        className={BTN_GHOST}
                      >
                        {t.pages.stock.adjustButton}
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
            <div
              className={cn(
                "ghd-sidebar-texture relative overflow-hidden rounded-2xl bg-[#0c3527] px-5 py-4 text-[#f3efe6]",
                CARD_SHADOW
              )}
            >
              <div className="relative flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm font-bold">{t.pages.stock.totalLabel}</p>
                <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm tabular-nums">
                  {BUCKETS.map((bucket) => (
                    <span key={bucket.key}>
                      {t.common.buckets[bucket.labelKey]}:{" "}
                      <strong className="text-[#e9a13b]">
                        <BucketCount value={data.totals[bucket.key]} />
                      </strong>
                    </span>
                  ))}
                </p>
              </div>
            </div>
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
                <MovementRow key={movement._id} movement={movement} product={productById.get(movement.productId)} />
              ))}
            </ul>
            <Pager
              page={movements.data.page}
              totalPages={movements.data.totalPages}
              onPage={setMovementPage}
            />
          </>
        )}
      </section>

      <Sheet
        open={openingFor !== null}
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
        open={adjustFor !== null}
        title={t.pages.stock.adjustTitle}
        onClose={() => setAdjustFor(null)}
      >
        {adjustFor && (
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
        )}
      </Sheet>
    </div>
  )
}

function BucketCount({ value }: { value: number }) {
  const { lang } = useDashboardLanguage()
  return <>{formatCount(value, lang)}</>
}

function MovementRow({ movement, product }: { movement: StockMovementRow; product?: Product }) {
  const { lang, t } = useDashboardLanguage()
  const isIn = movement.direction === "in"
  const typeLabel =
    (t.pages.stock.movementTypes as Record<string, string>)[movement.movementType] ??
    movement.movementType.replace(/_/g, " ")
  return (
    <li
      className={cn(
        "flex items-center gap-3.5 rounded-2xl border border-border/70 bg-card px-4 py-3",
        CARD_SHADOW
      )}
    >
      <span
        className={cn(
          "inline-flex shrink-0 rounded-xl p-2",
          isIn
            ? "bg-[#175c3a]/10 text-[#175c3a] dark:bg-green-400/10 dark:text-green-300"
            : "bg-[#b3271e]/10 text-[#b3271e] dark:bg-red-400/10 dark:text-red-300"
        )}
      >
        {isIn ? (
          <ArrowDownToLine className="size-4" aria-hidden="true" />
        ) : (
          <ArrowUpFromLine className="size-4" aria-hidden="true" />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold">
          {typeLabel}
          <span className="ml-2 font-medium text-muted-foreground">
            {product ? productLabel(product) : "—"} · {t.common.buckets[movement.stockBucket]}
          </span>
        </p>
        <p className="truncate text-xs text-muted-foreground">
          {formatDate(movement.createdAt, lang)}
          {movement.note ? ` · ${movement.note}` : movement.reason ? ` · ${movement.reason}` : ""}
        </p>
      </div>
      <span
        className={cn(
          "shrink-0 text-base font-black tabular-nums",
          isIn ? "text-[#175c3a] dark:text-green-300" : "text-[#b3271e] dark:text-red-300"
        )}
      >
        {isIn ? "+" : "−"}
        {formatCount(movement.quantity, lang)}
      </span>
    </li>
  )
}

export function Pager({
  page,
  totalPages,
  onPage,
}: {
  page: number
  totalPages: number
  onPage: (page: number) => void
}) {
  const { lang, t } = useDashboardLanguage()
  if (totalPages <= 1) return null
  return (
    <div className="flex items-center justify-between gap-3 pt-1">
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onPage(page - 1)}
        className={BTN_GHOST}
      >
        {t.common.previous}
      </button>
      <span className="text-sm font-semibold text-muted-foreground tabular-nums">
        {t.common.pageOf(formatCount(page, lang), formatCount(totalPages, lang))}
      </span>
      <button
        type="button"
        disabled={page >= totalPages}
        onClick={() => onPage(page + 1)}
        className={BTN_GHOST}
      >
        {t.common.next}
      </button>
    </div>
  )
}

function OpeningStockForm({ product, onDone }: { product: Product; onDone: () => void }) {
  const { t } = useDashboardLanguage()
  const toast = useToast()
  const [quantities, setQuantities] = React.useState({ full: "0", empty: "0", damaged: "0", rejected: "0" })
  const [note, setNote] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const keyRef = React.useRef(newIdempotencyKey("opening"))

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
    try {
      await recordOpeningStock({
        productId: product._id,
        quantities: parsed,
        idempotencyKey: keyRef.current,
        note: note.trim() || undefined,
      })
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
        <strong className="text-foreground">{productLabel(product)}</strong> — {t.pages.stock.openingBody}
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
  const keyRef = React.useRef(newIdempotencyKey("adjust"))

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
    try {
      await recordStockAdjustment({
        productId: product._id,
        bucket,
        delta: direction === "add" ? quantity : -quantity,
        reason: reason.trim(),
        idempotencyKey: keyRef.current,
      })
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
        <strong className="text-foreground">{productLabel(product)}</strong> — {t.pages.stock.adjustBody}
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
