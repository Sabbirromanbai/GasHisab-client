"use client"

import * as React from "react"
import { Repeat, Trash2 } from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"
import {
  createRefillRate,
  dispatchRefillBatch,
  fetchProducts,
  fetchRefillAccount,
  fetchSuppliers,
  formatCount,
  formatTaka,
  newIdempotencyKey,
  PAYMENT_METHODS,
  recordRefillPayment,
  recordRefillReceipt,
  takaToPoisha,
  type PaymentMethod,
  type Product,
  type RefillRate,
  type Supplier,
} from "@/lib/api"
import { useToast } from "@/components/toast"
import { useDashboardLanguage } from "./language"
import {
  BTN_PRIMARY,
  CARD_SHADOW,
  ErrorState,
  Field,
  INPUT_CLASS,
  PageHeader,
  SELECT_CLASS,
  Sheet,
  SkeletonRows,
  StatusBadge,
  formatDate,
  productLabel,
  todayInputValue,
  useApiData,
} from "./ui-bits"

/**
 * Refill — the core LPG workflow. Rates are append-only versions
 * (POST /api/refill-rates); dispatch decrements empty stock
 * (POST /api/refill-batches); receipts charge ONLY the full cylinders
 * that come back (POST /api/refill-batches/:id/receipts); plant money
 * stays in its own stream (POST /api/refills/payments, account at
 * GET /api/refills/suppliers/:id/account).
 *
 * HONEST LIMITATION: the backend exposes no batch list/get endpoint,
 * so batches dispatched from THIS device are kept in localStorage to
 * make receipt recording possible; a batch dispatched elsewhere can
 * not be pulled up here until the backend grows that read.
 */

const BATCH_STORE_KEY = "gh-refill-batches-v1"

interface LocalBatchItem {
  batchItemId: string
  productId: string
  label: string
  dispatchedQty: number
  receivedQty: number
  unitRatePoisha: number
}

interface LocalBatch {
  id: string
  dispatchNumber: string
  supplierId: string
  supplierName: string
  brand: string
  dispatchedAt: string
  status: "dispatched" | "partially_received" | "received"
  items: LocalBatchItem[]
}

function loadLocalBatches(): LocalBatch[] {
  try {
    const raw = window.localStorage.getItem(BATCH_STORE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as LocalBatch[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function saveLocalBatches(batches: LocalBatch[]) {
  try {
    window.localStorage.setItem(BATCH_STORE_KEY, JSON.stringify(batches))
  } catch {
    // Storage unavailable — batches live in memory for this session.
  }
}

export function RefillPage() {
  const { t } = useDashboardLanguage()
  const [batches, setBatches] = React.useState<LocalBatch[]>([])
  const [receiptFor, setReceiptFor] = React.useState<LocalBatch | null>(null)
  const [sessionRates, setSessionRates] = React.useState<RefillRate[]>([])

  React.useEffect(() => {
    setBatches(loadLocalBatches())
  }, [])

  const updateBatches = React.useCallback((next: LocalBatch[]) => {
    setBatches(next)
    saveLocalBatches(next)
  }, [])

  const { data, error, loading } = useApiData(
    async (signal) => {
      const [suppliers, products] = await Promise.all([
        fetchSuppliers({ signal }),
        fetchProducts(signal),
      ])
      return { suppliers: suppliers.suppliers, products }
    },
    []
  )

  return (
    <div className="space-y-8">
      <PageHeader title={t.pages.refill.heading} sub={t.pages.refill.sub} />

      {loading && <SkeletonRows />}
      {error && <ErrorState onRetry={() => window.location.reload()} />}
      {data && (
        <>
          <AccountSection suppliers={data.suppliers} batches={batches} />
          <RatesSection
            suppliers={data.suppliers}
            products={data.products}
            sessionRates={sessionRates}
            onRateSaved={(rate) => setSessionRates((current) => [rate, ...current])}
          />
          <DispatchSection
            suppliers={data.suppliers}
            products={data.products}
            onDispatched={(batch) => updateBatches([batch, ...batches])}
          />
          <BatchesSection batches={batches} onRecordReceipt={setReceiptFor} />
        </>
      )}

      <Sheet
        open={receiptFor !== null}
        title={t.pages.refill.receiptTitle}
        onClose={() => setReceiptFor(null)}
      >
        {receiptFor && (
          <ReceiptForm
            batch={receiptFor}
            onDone={(updated) => {
              updateBatches(batches.map((b) => (b.id === updated.id ? updated : b)))
              setReceiptFor(null)
            }}
          />
        )}
      </Sheet>
    </div>
  )
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="ghd-rise text-lg font-bold tracking-tight">{children}</h2>
}

function AccountSection({ suppliers, batches }: { suppliers: Supplier[]; batches: LocalBatch[] }) {
  const { lang, t } = useDashboardLanguage()
  const toast = useToast()
  const [supplierId, setSupplierId] = React.useState("")
  const [amount, setAmount] = React.useState("")
  const [method, setMethod] = React.useState<PaymentMethod>("cash")
  const [timing, setTiming] = React.useState<"later" | "dispatch">("later")
  const [batchId, setBatchId] = React.useState("")
  const [busy, setBusy] = React.useState(false)

  const { data: account, error, loading, reload } = useApiData(
    async (signal) => {
      if (!supplierId) return null
      return fetchRefillAccount(supplierId, signal)
    },
    [supplierId]
  )

  const supplierBatches = batches.filter((b) => b.supplierId === supplierId)

  const submitPayment = async (event: React.FormEvent) => {
    event.preventDefault()
    const poisha = takaToPoisha(amount)
    if (!supplierId || poisha === null || poisha <= 0) {
      toast.error(t.common.somethingWrong)
      return
    }
    if (timing === "dispatch" && !batchId) {
      toast.error(t.common.somethingWrong)
      return
    }
    setBusy(true)
    try {
      await recordRefillPayment({
        supplierId,
        batchId: timing === "dispatch" ? batchId : undefined,
        amountPoisha: poisha,
        method,
        timing,
        idempotencyKey: newIdempotencyKey("refillpay"),
      })
      toast.success(t.pages.refill.paymentSaved)
      setAmount("")
      reload()
    } catch {
      toast.error(t.common.somethingWrong)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="space-y-4">
      <SectionTitle>{t.pages.refill.accountTitle}</SectionTitle>
      <div className={cn("rounded-2xl border border-border/70 bg-card p-5", CARD_SHADOW)}>
        <div className="max-w-sm">
          <Field label={t.pages.refill.supplierLabel}>
            <select className={SELECT_CLASS} value={supplierId} onChange={(event) => setSupplierId(event.target.value)}>
              <option value="">{t.pages.refill.supplierLabel}</option>
              {suppliers.map((supplier) => (
                <option key={supplier._id} value={supplier._id}>
                  {supplier.name}
                </option>
              ))}
            </select>
          </Field>
        </div>

        {!supplierId && <p className="mt-4 text-sm text-muted-foreground">{t.pages.refill.accountPick}</p>}
        {supplierId && loading && <p className="mt-4 text-sm text-muted-foreground">{t.common.loading}</p>}
        {supplierId && error && <p className="mt-4 text-sm text-muted-foreground">{t.common.loadFailed}</p>}
        {supplierId && account && (
          <>
            <dl className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                { label: t.pages.refill.charges, value: account.refillChargesPoisha },
                { label: t.pages.refill.replacementCharges, value: account.replacementChargesPoisha },
                { label: t.pages.refill.paymentsMade, value: account.paymentsPoisha },
                { label: t.pages.refill.balance, value: account.balancePoisha },
              ].map((stat) => (
                <div key={stat.label} className="rounded-2xl bg-muted/50 px-3.5 py-3 dark:bg-white/[0.04]">
                  <dt className="text-[11px] font-bold tracking-wide text-muted-foreground uppercase">{stat.label}</dt>
                  <dd className="mt-1 truncate text-base font-black tabular-nums sm:text-lg">
                    {formatTaka(stat.value, lang)}
                  </dd>
                </div>
              ))}
            </dl>

            <form onSubmit={submitPayment} className="mt-5 border-t border-dashed border-border pt-4">
              <p className="mb-3 text-[13px] font-semibold text-foreground/85">{t.pages.refill.paymentTitle}</p>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Field label={t.common.amount}>
                  <input className={INPUT_CLASS} inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} />
                </Field>
                <Field label={t.common.method}>
                  <select className={SELECT_CLASS} value={method} onChange={(event) => setMethod(event.target.value as PaymentMethod)}>
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {t.common.methods[m]}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label={t.pages.refill.timingLabel}>
                  <select className={SELECT_CLASS} value={timing} onChange={(event) => setTiming(event.target.value as "later" | "dispatch")}>
                    <option value="later">{t.pages.refill.timings.later}</option>
                    <option value="dispatch">{t.pages.refill.timings.dispatch}</option>
                  </select>
                </Field>
                {timing === "dispatch" && (
                  <Field label={t.pages.refill.batchesTitle}>
                    <select className={SELECT_CLASS} value={batchId} onChange={(event) => setBatchId(event.target.value)}>
                      <option value="">—</option>
                      {supplierBatches.map((batch) => (
                        <option key={batch.id} value={batch.id}>
                          {batch.dispatchNumber}
                        </option>
                      ))}
                    </select>
                  </Field>
                )}
              </div>
              <button type="submit" disabled={busy} className={cn(BTN_PRIMARY, "mt-4")}>
                {busy ? t.common.saving : t.pages.refill.payPlant}
              </button>
            </form>
          </>
        )}
      </div>
    </section>
  )
}

function RatesSection({
  suppliers,
  products,
  sessionRates,
  onRateSaved,
}: {
  suppliers: Supplier[]
  products: Product[]
  sessionRates: RefillRate[]
  onRateSaved: (rate: RefillRate) => void
}) {
  const { lang, t } = useDashboardLanguage()
  const toast = useToast()
  const [supplierId, setSupplierId] = React.useState("")
  const [productId, setProductId] = React.useState("")
  const [rateTaka, setRateTaka] = React.useState("")
  const [effective, setEffective] = React.useState(todayInputValue())
  const [busy, setBusy] = React.useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const poisha = takaToPoisha(rateTaka)
    if (!supplierId || !productId || poisha === null) {
      toast.error(t.common.somethingWrong)
      return
    }
    setBusy(true)
    try {
      const rate = await createRefillRate({
        supplierId,
        productId,
        unitRatePoisha: poisha,
        effectiveFrom: effective || undefined,
      })
      toast.success(t.pages.refill.rateSaved)
      setRateTaka("")
      onRateSaved(rate)
    } catch {
      toast.error(t.common.somethingWrong)
    } finally {
      setBusy(false)
    }
  }

  const supplierName = (id: string) => suppliers.find((s) => s._id === id)?.name ?? "—"
  const productName = (id: string) => {
    const product = products.find((p) => p._id === id)
    return product ? productLabel(product) : "—"
  }

  return (
    <section className="space-y-4">
      <SectionTitle>{t.pages.refill.ratesTitle}</SectionTitle>
      <div className={cn("rounded-2xl border border-border/70 bg-card p-5", CARD_SHADOW)}>
        <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label={t.pages.refill.supplierLabel}>
            <select className={SELECT_CLASS} value={supplierId} onChange={(event) => setSupplierId(event.target.value)}>
              <option value="">—</option>
              {suppliers.map((supplier) => (
                <option key={supplier._id} value={supplier._id}>
                  {supplier.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t.pages.refill.productLabel}>
            <select className={SELECT_CLASS} value={productId} onChange={(event) => setProductId(event.target.value)}>
              <option value="">—</option>
              {products
                .filter((p) => p.status === "active")
                .map((product) => (
                  <option key={product._id} value={product._id}>
                    {productLabel(product)}
                  </option>
                ))}
            </select>
          </Field>
          <Field label={t.pages.refill.rateLabel}>
            <input className={INPUT_CLASS} inputMode="decimal" value={rateTaka} onChange={(event) => setRateTaka(event.target.value)} />
          </Field>
          <Field label={t.pages.refill.effectiveLabel}>
            <input type="date" className={INPUT_CLASS} value={effective} onChange={(event) => setEffective(event.target.value)} />
          </Field>
          <div className="sm:col-span-2 lg:col-span-4">
            <button type="submit" disabled={busy} className={BTN_PRIMARY}>
              {busy ? t.common.saving : t.pages.refill.rateFormTitle}
            </button>
          </div>
        </form>
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{t.pages.refill.rateHint}</p>
        {sessionRates.length > 0 && (
          <ul className="mt-4 divide-y divide-border/70" role="list">
            {sessionRates.map((rate) => (
              <li key={rate._id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <span>
                  {supplierName(rate.supplierId)} · {productName(rate.productId)}
                  <span className="ml-2 text-muted-foreground">{formatDate(rate.effectiveFrom, lang)}</span>
                </span>
                <strong className="tabular-nums">{formatTaka(rate.unitRatePoisha, lang)}</strong>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

interface DispatchLine {
  productId: string
  qty: string
}

function DispatchSection({
  suppliers,
  products,
  onDispatched,
}: {
  suppliers: Supplier[]
  products: Product[]
  onDispatched: (batch: LocalBatch) => void
}) {
  const { t } = useDashboardLanguage()
  const toast = useToast()
  const activeProducts = products.filter((p) => p.status === "active")
  const [supplierId, setSupplierId] = React.useState("")
  const [dispatchNumber, setDispatchNumber] = React.useState(() => {
    const today = todayInputValue().replaceAll("-", "")
    return `DSP-${today}-001`
  })
  const [date, setDate] = React.useState(todayInputValue())
  const [lines, setLines] = React.useState<DispatchLine[]>([{ productId: "", qty: "" }])
  const [busy, setBusy] = React.useState(false)

  // One brand per batch (plant rule): once a product is picked, other
  // lines can only pick products of the same brand.
  const lockedBrand = React.useMemo(() => {
    const first = lines.find((line) => line.productId)
    return first ? activeProducts.find((p) => p._id === first.productId)?.brand : undefined
  }, [lines, activeProducts])

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const items = lines
      .filter((line) => line.productId && Number(line.qty) >= 1)
      .map((line) => ({ productId: line.productId, quantity: Number(line.qty) }))
    if (!supplierId || !dispatchNumber.trim() || items.length === 0) {
      toast.error(t.common.somethingWrong)
      return
    }
    setBusy(true)
    try {
      const batch = await dispatchRefillBatch({
        supplierId,
        dispatchNumber: dispatchNumber.trim(),
        items,
        dispatchedAt: date || undefined,
      })
      const supplier = suppliers.find((s) => s._id === supplierId)
      const local: LocalBatch = {
        id: batch._id,
        dispatchNumber: batch.dispatchNumber,
        supplierId: batch.supplierId,
        supplierName: supplier?.name ?? "—",
        brand: batch.brand,
        dispatchedAt: batch.dispatchedAt,
        status: batch.status,
        items: batch.items.map((item) => {
          const product = activeProducts.find((p) => p._id === item.productId)
          return {
            batchItemId: item._id,
            productId: item.productId,
            label: product ? productLabel(product) : `${item.brand} ${item.cylinderSizeKg}kg`,
            dispatchedQty: item.dispatchedQty,
            receivedQty: item.receivedQty,
            unitRatePoisha: item.unitRatePoisha,
          }
        }),
      }
      toast.success(t.pages.refill.dispatchSaved)
      setLines([{ productId: "", qty: "" }])
      onDispatched(local)
    } catch {
      toast.error(t.common.somethingWrong)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="space-y-4">
      <SectionTitle>{t.pages.refill.dispatchTitle}</SectionTitle>
      <form
        onSubmit={submit}
        className={cn("space-y-4 rounded-2xl border border-border/70 bg-card p-5", CARD_SHADOW)}
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label={t.pages.refill.supplierLabel}>
            <select className={SELECT_CLASS} value={supplierId} onChange={(event) => setSupplierId(event.target.value)}>
              <option value="">—</option>
              {suppliers
                .filter((s) => s.status === "active")
                .map((supplier) => (
                  <option key={supplier._id} value={supplier._id}>
                    {supplier.name}
                  </option>
                ))}
            </select>
          </Field>
          <Field label={t.pages.refill.dispatchNumberLabel}>
            <input className={INPUT_CLASS} value={dispatchNumber} onChange={(event) => setDispatchNumber(event.target.value)} />
          </Field>
          <Field label={t.common.date}>
            <input type="date" className={INPUT_CLASS} value={date} onChange={(event) => setDate(event.target.value)} />
          </Field>
        </div>

        <div className="space-y-2.5">
          {lines.map((line, index) => (
            <div key={index} className="flex items-center gap-2.5">
              <select
                className={SELECT_CLASS}
                value={line.productId}
                onChange={(event) =>
                  setLines((current) =>
                    current.map((l, i) => (i === index ? { ...l, productId: event.target.value } : l))
                  )
                }
                aria-label={t.pages.refill.productLabel}
              >
                <option value="">{t.pages.refill.productLabel}</option>
                {activeProducts
                  .filter((p) => !lockedBrand || p.brand === lockedBrand || p._id === line.productId)
                  .map((product) => (
                    <option key={product._id} value={product._id}>
                      {productLabel(product)}
                    </option>
                  ))}
              </select>
              <input
                className={cn(INPUT_CLASS, "w-24 shrink-0")}
                inputMode="numeric"
                placeholder={t.common.quantity}
                value={line.qty}
                onChange={(event) =>
                  setLines((current) =>
                    current.map((l, i) => (i === index ? { ...l, qty: event.target.value } : l))
                  )
                }
                aria-label={t.common.quantity}
              />
              {lines.length > 1 && (
                <button
                  type="button"
                  onClick={() => setLines((current) => current.filter((_, i) => i !== index))}
                  aria-label={t.pages.sales.removeLine}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border text-[#b3271e] transition-colors hover:bg-[#b3271e]/10 dark:text-red-300"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              )}
            </div>
          ))}
          <button
            type="button"
            onClick={() => setLines((current) => [...current, { productId: "", qty: "" }])}
            className="text-sm font-bold text-[#175c3a] hover:underline dark:text-green-300"
          >
            + {t.pages.sales.addLine}
          </button>
        </div>

        <p className="text-xs text-muted-foreground">{t.pages.refill.sameBrandNote}</p>
        <button type="submit" disabled={busy} className={BTN_PRIMARY}>
          <Repeat className="size-4" aria-hidden="true" />
          {busy ? t.common.saving : t.pages.refill.dispatchButton}
        </button>
      </form>
    </section>
  )
}

function BatchesSection({
  batches,
  onRecordReceipt,
}: {
  batches: LocalBatch[]
  onRecordReceipt: (batch: LocalBatch) => void
}) {
  const { lang, t } = useDashboardLanguage()
  return (
    <section className="space-y-4">
      <SectionTitle>{t.pages.refill.batchesTitle}</SectionTitle>
      <p className="text-sm text-muted-foreground">{t.pages.refill.batchesNote}</p>
      {batches.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border bg-card/60 px-5 py-8 text-center text-sm text-muted-foreground">
          {t.pages.refill.noBatches}
        </p>
      ) : (
        <ul className="space-y-3" role="list">
          {batches.map((batch, i) => {
            const dispatched = batch.items.reduce((sum, item) => sum + item.dispatchedQty, 0)
            const received = batch.items.reduce((sum, item) => sum + item.receivedQty, 0)
            return (
              <li
                key={batch.id}
                className={cn("ghd-rise rounded-2xl border border-border/70 bg-card p-4 sm:p-5", CARD_SHADOW)}
                style={{ animationDelay: `${Math.min(i, 6) * 60}ms` }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[15px] font-bold">
                    {batch.dispatchNumber}
                    <span className="ml-2 text-sm font-medium text-muted-foreground">
                      {batch.supplierName} · {formatDate(batch.dispatchedAt, lang)}
                    </span>
                  </p>
                  <StatusBadge status={batch.status} />
                </div>
                <ul className="mt-2.5 space-y-1 text-sm text-muted-foreground">
                  {batch.items.map((item) => (
                    <li key={item.batchItemId} className="flex flex-wrap justify-between gap-2">
                      <span>{item.label}</span>
                      <span className="tabular-nums">
                        {t.pages.refill.dispatchedWord} {formatCount(item.dispatchedQty, lang)} ·{" "}
                        {t.pages.refill.receivedWord} {formatCount(item.receivedQty, lang)}
                        {item.receivedQty < item.dispatchedQty &&
                          ` · ${t.pages.refill.remaining(formatCount(item.dispatchedQty - item.receivedQty, lang))}`}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <span className="text-sm tabular-nums">
                    {formatCount(received, lang)} / {formatCount(dispatched, lang)}
                  </span>
                  {batch.status !== "received" && (
                    <button
                      type="button"
                      onClick={() => onRecordReceipt(batch)}
                      className="text-sm font-bold text-[#175c3a] hover:underline dark:text-green-300"
                    >
                      {t.pages.refill.recordReceipt}
                    </button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

function ReceiptForm({ batch, onDone }: { batch: LocalBatch; onDone: (batch: LocalBatch) => void }) {
  const { lang, t } = useDashboardLanguage()
  const toast = useToast()
  const [rows, setRows] = React.useState(() =>
    batch.items.map((item) => ({
      batchItemId: item.batchItemId,
      full: String(item.dispatchedQty - item.receivedQty),
      rejected: "0",
      damaged: "0",
    }))
  )
  const [date, setDate] = React.useState(todayInputValue())
  const [note, setNote] = React.useState("")
  const [payNow, setPayNow] = React.useState(false)
  const [payAmount, setPayAmount] = React.useState("")
  const [payMethod, setPayMethod] = React.useState<PaymentMethod>("cash")
  const [busy, setBusy] = React.useState(false)
  const receiptKeyRef = React.useRef(newIdempotencyKey("receipt"))

  const setRow = (index: number, field: "full" | "rejected" | "damaged", value: string) => {
    setRows((current) => current.map((row, i) => (i === index ? { ...row, [field]: value } : row)))
  }

  const expectedCharge = batch.items.reduce((sum, item, i) => {
    const full = Number(rows[i]?.full || "0")
    return sum + (Number.isSafeInteger(full) && full > 0 ? full * item.unitRatePoisha : 0)
  }, 0)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const items: { batchItemId: string; fullQty: number; rejectedQty: number; damagedQty: number }[] = []
    let valid = true
    rows.forEach((row, i) => {
      const full = Number(row.full || "0")
      const rejected = Number(row.rejected || "0")
      const damaged = Number(row.damaged || "0")
      const item = batch.items[i]
      if (!item) return
      const remaining = item.dispatchedQty - item.receivedQty
      if (
        ![full, rejected, damaged].every((v) => Number.isSafeInteger(v) && v >= 0) ||
        full + rejected + damaged > remaining
      ) {
        valid = false
        return
      }
      if (full + rejected + damaged > 0) {
        items.push({ batchItemId: row.batchItemId, fullQty: full, rejectedQty: rejected, damagedQty: damaged })
      }
    })
    const payPoisha = payNow ? takaToPoisha(payAmount) : 0
    if (!valid || items.length === 0 || (payNow && (payPoisha === null || payPoisha <= 0))) {
      toast.error(t.common.somethingWrong)
      return
    }
    setBusy(true)
    try {
      const receipt = await recordRefillReceipt(batch.id, {
        idempotencyKey: receiptKeyRef.current,
        items,
        receivedAt: date || undefined,
        note: note.trim() || undefined,
      })

      // Mirror the receipt into the local batch so progress stays true.
      const byItem = new Map(items.map((item) => [item.batchItemId, item]))
      const nextItems = batch.items.map((item) => {
        const got = byItem.get(item.batchItemId)
        if (!got) return item
        return { ...item, receivedQty: item.receivedQty + got.fullQty + got.rejectedQty + got.damagedQty }
      })
      const allIn = nextItems.every((item) => item.receivedQty >= item.dispatchedQty)
      const anyIn = nextItems.some((item) => item.receivedQty > 0)
      const updated: LocalBatch = {
        ...batch,
        items: nextItems,
        status: allIn ? "received" : anyIn ? "partially_received" : "dispatched",
      }

      if (payNow && payPoisha && payPoisha > 0) {
        try {
          await recordRefillPayment({
            supplierId: batch.supplierId,
            batchId: batch.id,
            receiptId: receipt._id,
            amountPoisha: payPoisha,
            method: payMethod,
            timing: "receiving",
            idempotencyKey: newIdempotencyKey("refillpay"),
          })
          toast.success(t.pages.refill.paymentSaved)
        } catch {
          toast.error(t.common.somethingWrong)
        }
      }
      toast.success(t.pages.refill.receiptSaved)
      onDone(updated)
    } catch {
      toast.error(t.common.somethingWrong)
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {batch.dispatchNumber} · {batch.supplierName} · {formatDate(batch.dispatchedAt, lang)}
      </p>
      <div className="space-y-3">
        {batch.items.map((item, i) => (
          <div key={item.batchItemId} className="rounded-2xl border border-border/70 p-3.5">
            <p className="text-sm font-bold">
              {item.label}
              <span className="ml-2 font-medium text-muted-foreground">
                {t.pages.refill.remaining(formatCount(item.dispatchedQty - item.receivedQty, lang))}
              </span>
            </p>
            <div className="mt-2.5 grid grid-cols-3 gap-2.5">
              <Field label={t.pages.refill.fullLabel}>
                <input className={INPUT_CLASS} inputMode="numeric" value={rows[i]?.full ?? "0"} onChange={(event) => setRow(i, "full", event.target.value)} />
              </Field>
              <Field label={t.pages.refill.rejectedLabel}>
                <input className={INPUT_CLASS} inputMode="numeric" value={rows[i]?.rejected ?? "0"} onChange={(event) => setRow(i, "rejected", event.target.value)} />
              </Field>
              <Field label={t.pages.refill.damagedLabel}>
                <input className={INPUT_CLASS} inputMode="numeric" value={rows[i]?.damaged ?? "0"} onChange={(event) => setRow(i, "damaged", event.target.value)} />
              </Field>
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-baseline justify-between border-t border-dashed border-border pt-3">
        <span className="text-sm font-bold">{t.pages.refill.charges}</span>
        <span className="text-xl font-black tabular-nums">{formatTaka(expectedCharge, lang)}</span>
      </div>

      <Field label={t.common.date}>
        <input type="date" className={INPUT_CLASS} value={date} onChange={(event) => setDate(event.target.value)} />
      </Field>
      <Field label={t.common.note}>
        <input className={INPUT_CLASS} value={note} onChange={(event) => setNote(event.target.value)} />
      </Field>

      <label className="flex items-center gap-2.5 text-sm font-semibold">
        <input
          type="checkbox"
          checked={payNow}
          onChange={(event) => setPayNow(event.target.checked)}
          className="size-4 accent-[#175c3a]"
        />
        {t.pages.refill.payAtReceiving}
      </label>
      {payNow && (
        <div className="grid grid-cols-2 gap-3">
          <Field label={t.common.amount}>
            <input className={INPUT_CLASS} inputMode="decimal" value={payAmount} onChange={(event) => setPayAmount(event.target.value)} />
          </Field>
          <Field label={t.common.method}>
            <select className={SELECT_CLASS} value={payMethod} onChange={(event) => setPayMethod(event.target.value as PaymentMethod)}>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {t.common.methods[m]}
                </option>
              ))}
            </select>
          </Field>
        </div>
      )}

      <button type="submit" disabled={busy} className={cn(BTN_PRIMARY, "w-full")}>
        {busy ? t.common.saving : t.common.save}
      </button>
    </form>
  )
}
