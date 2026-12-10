"use client"

import * as React from "react"
import { AlertTriangle, ChevronDown, ChevronUp, Plus, Repeat, Trash2, X } from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"
import {
  ApiError,
  createRefillRate,
  dispatchRefillBatch,
  fetchBrands,
  fetchProducts,
  fetchRefillAccount,
  fetchRefillBatch,
  fetchRefillBatches,
  fetchRefillRates,
  fetchSuppliers,
  formatCount,
  formatTaka,
  newIdempotencyKey,
  PAYMENT_METHODS,
  recordRefillPayment,
  recordRefillReceipt,
  recordReplacementReceipt,
  resolveRefillIssue,
  takaToPoisha,
  updateSupplier,
  type PaymentMethod,
  type Product,
  type RefillBatchDetail,
  type RefillBatchListItem,
  type RefillIssueAction,
  type RefillIssueCondition,
  type RefillIssueResolution,
  type RefillRate,
  type Supplier,
} from "@/lib/api"
import { useToast } from "@/components/toast"
import { apiErrorMessage } from "@/lib/errors"
import { useDashboardLanguage } from "./language"
import { SupplierForm } from "./supplier-form"
import {
  BTN_PRIMARY,
  CARD_SHADOW,
  ErrorState,
  Field,
  INPUT_CLASS,
  PageHeader,
  PartialNotice,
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
 * (POST /api/refill-rates, listed by GET /api/refill-rates); dispatch
 * decrements empty stock (POST /api/refill-batches); receipts charge
 * ONLY the full cylinders that come back
 * (POST /api/refill-batches/:id/receipts); rejected/damaged cylinders
 * are settled per receipt item (POST /api/refills/receipts/:id/issues:
 * replace | return | hold, holds superseded later) and replacements
 * recorded against a replace settlement
 * (POST /api/refills/issues/:id/replacement-receipts). The batch list
 * and batch detail (receipts, settlements, replacements, payments)
 * come straight from the server — nothing is kept on the device.
 * Plant money stays in its own stream (POST /api/refills/payments,
 * account at GET /api/refills/suppliers/:id/account).
 */

/** "beximco" + 12 → "Beximco · 12 kg" from a batch/rate snapshot. */
function snapshotLabel(brand: string, cylinderSizeKg: number): string {
  const name = brand ? brand.charAt(0).toUpperCase() + brand.slice(1) : brand
  return `${name} · ${cylinderSizeKg} kg`
}

/** An ISO timestamp as a yyyy-mm-dd day in Asia/Dhaka — the same day reckoning as todayInputValue(), so "dispatched today" matches the date the dealer sees. */
function dhakaDateValue(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ""
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Asia/Dhaka",
  }).formatToParts(date)
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ""
  return `${get("year")}-${get("month")}-${get("day")}`
}

/** True when the API refused because the plant lacks this brand's refill authorization. */
function isBrandAuthError(error: unknown): boolean {
  return error instanceof ApiError && error.code === "SUPPLIER_BRAND_NOT_AUTHORIZED"
}

/**
 * Add one brand to a supplier's refill authorizations via PATCH —
 * sending BOTH the legacy brand-code string and the catalog brandId,
 * the two keys the refill service matches on. Existing entries are
 * preserved as-is; an already-authorized brand is left untouched.
 */
async function authorizeSupplierBrand(supplier: Supplier, product: Product): Promise<void> {
  const exists = supplier.brandAuthorizations.some(
    (auth) => auth.brand === product.brand || (product.brandId && auth.brandId === product.brandId)
  )
  if (exists) return
  await updateSupplier(supplier._id, {
    brandAuthorizations: [
      ...supplier.brandAuthorizations.map((auth) => ({
        brand: auth.brand,
        ...(auth.brandId ? { brandId: auth.brandId } : {}),
        status: (auth.status === "inactive" ? "inactive" : "active") as "active" | "inactive",
      })),
      {
        brand: product.brand ?? "",
        ...(product.brandId ? { brandId: product.brandId } : {}),
        status: "active" as const,
      },
    ],
  })
}

/**
 * Inline explanation + one-click fix shown when a rate/dispatch hits
 * SUPPLIER_BRAND_NOT_AUTHORIZED: authorize the brand for the plant,
 * then the caller's retry continues the interrupted work.
 */
function BrandAuthNotice({
  supplierName,
  product,
  busy,
  onAuthorize,
  onDismiss,
}: {
  supplierName: string
  product: Product
  busy: boolean
  onAuthorize: () => void
  onDismiss: () => void
}) {
  const { t } = useDashboardLanguage()
  return (
    <div
      className="ghd-rise flex flex-wrap items-center gap-3 rounded-2xl border border-[#e9a13b]/40 bg-[#e9a13b]/10 px-4 py-3"
      role="alert"
    >
      <span className="inline-flex shrink-0 rounded-lg bg-[#e9a13b]/15 p-1.5 text-[#9a6a14] dark:text-amber-300">
        <AlertTriangle className="h-4 w-4" aria-hidden="true" />
      </span>
      <p className="min-w-0 flex-1 text-sm leading-relaxed text-foreground/85">
        {t.pages.refill.brandNotAuthorized(supplierName, productLabel(product))}
      </p>
      <button type="button" onClick={onAuthorize} disabled={busy} className={cn(BTN_PRIMARY, "shrink-0")}>
        {busy ? t.common.saving : t.pages.refill.authorizeBrandButton}
      </button>
      <button
        type="button"
        onClick={onDismiss}
        aria-label={t.common.close}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  )
}

export function RefillPage() {
  const { t } = useDashboardLanguage()
  const [receiptFor, setReceiptFor] = React.useState<RefillBatchListItem | null>(null)
  const [expandedId, setExpandedId] = React.useState<string | null>(null)
  const [version, setVersion] = React.useState(0)
  const [supplierSheetOpen, setSupplierSheetOpen] = React.useState(false)

  const { data, error, loading, reload } = useApiData(
    async (signal) => {
      // Suppliers are primary (every section keys off them): their
      // failure is the page error state. Products only feed the rate /
      // dispatch pickers, and brands only feed the add-supplier form,
      // so their failure degrades to a partial notice — one broken
      // fetch must not kill the whole page.
      const [suppliersResult, productsResult, brandsResult] = await Promise.allSettled([
        fetchSuppliers({ signal }),
        fetchProducts(signal),
        fetchBrands(signal),
      ])
      if (suppliersResult.status === "rejected") throw suppliersResult.reason
      return {
        suppliers: suppliersResult.value.suppliers,
        products: productsResult.status === "fulfilled" ? productsResult.value : [],
        brands: brandsResult.status === "fulfilled" ? brandsResult.value : [],
        partial: productsResult.status === "rejected" || brandsResult.status === "rejected",
      }
    },
    []
  )

  const batchesState = useApiData(
    async (signal) => (await fetchRefillBatches({ signal })).batches,
    []
  )

  const refreshAll = React.useCallback(() => {
    batchesState.reload()
    setVersion((v) => v + 1)
  }, [batchesState])

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.pages.refill.heading}
        sub={t.pages.refill.sub}
        action={
          <button type="button" onClick={() => setSupplierSheetOpen(true)} className={BTN_PRIMARY}>
            <Plus className="size-4" aria-hidden="true" />
            {t.pages.purchases.addSupplier}
          </button>
        }
      />

      {loading && <SkeletonRows />}
      {error && <ErrorState onRetry={reload} />}
      {data && data.partial && <PartialNotice onRetry={reload} />}
      {data && (
        <>
          <AccountSection suppliers={data.suppliers} batches={batchesState.data ?? []} />
          <RatesSection suppliers={data.suppliers} products={data.products} onSuppliersChanged={reload} />
          <DispatchSection
            suppliers={data.suppliers}
            products={data.products}
            batches={batchesState.data ?? []}
            onDispatched={refreshAll}
            onSuppliersChanged={reload}
          />
          <BatchesSection
            batches={batchesState.data}
            loading={batchesState.loading}
            error={batchesState.error}
            onRetry={batchesState.reload}
            expandedId={expandedId}
            onToggleDetail={(id) => setExpandedId((cur) => (cur === id ? null : id))}
            onRecordReceipt={setReceiptFor}
            onChanged={refreshAll}
            version={version}
          />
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
            onDone={() => {
              setReceiptFor(null)
              refreshAll()
            }}
          />
        )}
      </Sheet>

      <Sheet
        open={supplierSheetOpen}
        title={t.pages.purchases.supplierFormTitle}
        onClose={() => setSupplierSheetOpen(false)}
      >
        {data && (
          <SupplierForm
            brands={data.brands}
            onDone={() => {
              setSupplierSheetOpen(false)
              reload()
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

function AccountSection({
  suppliers,
  batches,
}: {
  suppliers: Supplier[]
  batches: RefillBatchListItem[]
}) {
  const { lang, t } = useDashboardLanguage()
  const toast = useToast()
  const [supplierId, setSupplierId] = React.useState("")
  const [amount, setAmount] = React.useState("")
  const [method, setMethod] = React.useState<PaymentMethod>("cash")
  const [timing, setTiming] = React.useState<"later" | "dispatch">("later")
  const [batchId, setBatchId] = React.useState("")
  const [paymentMode, setPaymentMode] = React.useState<"batch" | "advance">("batch")
  const [note, setNote] = React.useState("")
  const [busy, setBusy] = React.useState(false)

  const { data: account, error, loading, reload } = useApiData(
    async (signal) => {
      if (!supplierId) return null
      return fetchRefillAccount(supplierId, signal)
    },
    [supplierId]
  )

  const supplierBatches = batches.filter((b) => b.supplierId === supplierId)

  const isAdvance = paymentMode === "advance"

  const submitPayment = async (event: React.FormEvent) => {
    event.preventDefault()
    const poisha = takaToPoisha(amount)
    // Batch payments are always against a batch — without one the API
    // can only refuse, so the form requires a batch in batch mode.
    // Advance payments carry no batch/receipt and are always "later".
    if (!supplierId || (!isAdvance && !batchId) || poisha === null || poisha <= 0) {
      toast.error(t.common.somethingWrong)
      return
    }
    setBusy(true)
    try {
      await recordRefillPayment({
        supplierId,
        ...(isAdvance ? {} : { batchId }),
        amountPoisha: poisha,
        method,
        timing: isAdvance ? "later" : timing,
        idempotencyKey: newIdempotencyKey("refillpay"),
        note: note.trim() || undefined,
      })
      toast.success(t.pages.refill.paymentSaved)
      setAmount("")
      setNote("")
      reload()
    } catch (error) {
      toast.error(apiErrorMessage(error, t))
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
            <select
              className={SELECT_CLASS}
              value={supplierId}
              onChange={(event) => {
                setSupplierId(event.target.value)
                setBatchId("")
              }}
            >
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
                { label: t.pages.refill.charges, value: account.refillChargesPoisha, credit: false },
                { label: t.pages.refill.replacementCharges, value: account.replacementChargesPoisha, credit: false },
                { label: t.pages.refill.paymentsMade, value: account.paymentsPoisha, credit: false },
                { label: t.pages.refill.balance, value: account.balancePoisha, credit: false },
                ...(account.advancePaymentsPoisha > 0
                  ? [
                      { label: t.pages.refill.advancePaid, value: account.advancePaymentsPoisha, credit: false },
                      { label: t.pages.refill.advanceBalance, value: account.advanceBalancePoisha, credit: true },
                    ]
                  : []),
              ].map((stat) => (
                <div
                  key={stat.label}
                  className={
                    stat.credit
                      ? "rounded-2xl bg-[#175c3a]/10 px-3.5 py-3 ring-1 ring-inset ring-[#175c3a]/25 dark:bg-green-400/10 dark:ring-green-400/25"
                      : "rounded-2xl bg-muted/50 px-3.5 py-3 dark:bg-white/[0.04]"
                  }
                >
                  <dt
                    className={
                      stat.credit
                        ? "text-[11px] font-bold tracking-wide text-[#175c3a] uppercase dark:text-green-300"
                        : "text-[11px] font-bold tracking-wide text-muted-foreground uppercase"
                    }
                  >
                    {stat.label}
                  </dt>
                  <dd
                    className={
                      stat.credit
                        ? "mt-1 truncate text-base font-black text-[#175c3a] tabular-nums sm:text-lg dark:text-green-300"
                        : "mt-1 truncate text-base font-black tabular-nums sm:text-lg"
                    }
                  >
                    {formatTaka(stat.value, lang)}
                  </dd>
                </div>
              ))}
            </dl>

            <form onSubmit={submitPayment} className="mt-5 border-t border-dashed border-border pt-4">
              <p className="mb-3 text-[13px] font-semibold text-foreground/85">{t.pages.refill.paymentTitle}</p>
              <p className="text-[13px] font-semibold text-foreground/85">{t.pages.refill.paymentModeLabel}</p>
              <div className="mt-1.5 grid grid-cols-2 gap-2" role="group" aria-label={t.pages.refill.paymentModeLabel}>
                {(["batch", "advance"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={paymentMode === mode}
                    onClick={() => setPaymentMode(mode)}
                    className={cn(
                      "rounded-xl px-3 py-2 text-sm font-bold ring-1 ring-inset transition-all duration-200 focus-visible:outline-2 focus-visible:outline-ring",
                      paymentMode === mode
                        ? "bg-[#175c3a] text-white ring-[#175c3a] dark:bg-green-700 dark:ring-green-700"
                        : "bg-card text-muted-foreground ring-border hover:bg-accent hover:text-foreground"
                    )}
                  >
                    {mode === "batch" ? t.pages.refill.paymentModeBatch : t.pages.refill.paymentModeAdvance}
                  </button>
                ))}
              </div>
              {isAdvance && (
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t.pages.refill.advanceHint}</p>
              )}
              <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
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
                {!isAdvance && (
                  <Field label={t.pages.refill.timingLabel}>
                    <select className={SELECT_CLASS} value={timing} onChange={(event) => setTiming(event.target.value as "later" | "dispatch")}>
                      <option value="later">{t.pages.refill.timings.later}</option>
                      <option value="dispatch">{t.pages.refill.timings.dispatch}</option>
                    </select>
                  </Field>
                )}
                {!isAdvance && (
                  <Field label={t.pages.refill.batchesTitle}>
                    <select className={SELECT_CLASS} value={batchId} onChange={(event) => setBatchId(event.target.value)}>
                      <option value="">—</option>
                      {supplierBatches.map((batch) => (
                        <option key={batch._id} value={batch._id}>
                          {batch.dispatchNumber}
                        </option>
                      ))}
                    </select>
                  </Field>
                )}
                <Field label={t.common.note}>
                  <input className={INPUT_CLASS} value={note} onChange={(event) => setNote(event.target.value)} />
                </Field>
              </div>
              {!isAdvance && supplierBatches.length === 0 && (
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  {t.pages.refill.paymentNoBatchHint}
                </p>
              )}
              <button type="submit" disabled={busy || (!isAdvance && !batchId)} className={cn(BTN_PRIMARY, "mt-4")}>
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
  onSuppliersChanged,
}: {
  suppliers: Supplier[]
  products: Product[]
  onSuppliersChanged: () => void
}) {
  const { lang, t } = useDashboardLanguage()
  const toast = useToast()
  const [supplierId, setSupplierId] = React.useState("")
  const [productId, setProductId] = React.useState("")
  const [rateTaka, setRateTaka] = React.useState("")
  const [effective, setEffective] = React.useState(todayInputValue())
  const [busy, setBusy] = React.useState(false)
  const [authPrompt, setAuthPrompt] = React.useState<Product | null>(null)
  const [authorizing, setAuthorizing] = React.useState(false)

  const ratesState = useApiData(
    async (signal) => (await fetchRefillRates({ signal })).rates,
    []
  )

  const saveRate = async (poisha: number) => {
    await createRefillRate({
      supplierId,
      productId,
      unitRatePoisha: poisha,
      effectiveFrom: effective || undefined,
    })
    toast.success(t.pages.refill.rateSaved)
    setRateTaka("")
    ratesState.reload()
  }

  /** A rate already sitting on this supplier+product+date is a plain CONFLICT from the API — say exactly that, not the generic string. */
  const showRateError = (error: unknown) => {
    if (error instanceof ApiError && error.code === "CONFLICT") {
      toast.error(t.common.errors.duplicateRate)
      return
    }
    toast.error(apiErrorMessage(error, t))
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const poisha = takaToPoisha(rateTaka)
    if (!supplierId || !productId || poisha === null) {
      toast.error(t.common.somethingWrong)
      return
    }
    setBusy(true)
    try {
      await saveRate(poisha)
    } catch (error) {
      if (isBrandAuthError(error)) {
        const product = products.find((p) => p._id === productId)
        if (product) {
          setAuthPrompt(product)
          return
        }
      }
      showRateError(error)
    } finally {
      setBusy(false)
    }
  }

  /** Authorize the brand for the plant, then retry the rate save. */
  const authorize = async () => {
    if (!authPrompt) return
    const supplier = suppliers.find((s) => s._id === supplierId)
    const poisha = takaToPoisha(rateTaka)
    if (!supplier || poisha === null) return
    setAuthorizing(true)
    try {
      await authorizeSupplierBrand(supplier, authPrompt)
      toast.success(t.pages.refill.brandAuthorized)
      setAuthPrompt(null)
      onSuppliersChanged()
      await saveRate(poisha)
    } catch (error) {
      showRateError(error)
    } finally {
      setAuthorizing(false)
    }
  }

  const supplierName = (id: string) => suppliers.find((s) => s._id === id)?.name ?? "—"

  // The list is newest-version-first: the first rate of each
  // supplier + product group is the current one, the rest are history.
  const currentRates = React.useMemo(() => {
    const groups = new Map<string, { rate: RefillRate; versions: number }>()
    for (const rate of ratesState.data ?? []) {
      const key = `${rate.supplierId}|${rate.productId}`
      const group = groups.get(key)
      if (group) group.versions += 1
      else groups.set(key, { rate, versions: 1 })
    }
    return [...groups.values()]
  }, [ratesState.data])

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
        {authPrompt && (
          <div className="mt-4">
            <BrandAuthNotice
              supplierName={suppliers.find((s) => s._id === supplierId)?.name ?? "—"}
              product={authPrompt}
              busy={authorizing}
              onAuthorize={authorize}
              onDismiss={() => setAuthPrompt(null)}
            />
          </div>
        )}
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{t.pages.refill.rateHint}</p>

        <div className="mt-5 border-t border-dashed border-border pt-4">
          <p className="mb-2 text-[13px] font-semibold text-foreground/85">
            {t.pages.refill.currentRatesTitle}
          </p>
          {ratesState.loading && (
            <p className="text-sm text-muted-foreground">{t.common.loading}</p>
          )}
          {ratesState.error && (
            <p className="text-sm text-muted-foreground">{t.common.loadFailed}</p>
          )}
          {ratesState.data && currentRates.length === 0 && (
            <p className="text-sm text-muted-foreground">{t.pages.refill.noRates}</p>
          )}
          {currentRates.length > 0 && (
            <ul className="divide-y divide-border/70" role="list">
              {currentRates.map(({ rate, versions }) => (
                <li key={rate._id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                  <span>
                    {supplierName(rate.supplierId)} · {snapshotLabel(rate.brand, rate.cylinderSizeKg)}
                    <span className="ml-2 text-muted-foreground">{formatDate(rate.effectiveFrom, lang)}</span>
                    {versions > 1 && (
                      <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-[11px] font-bold text-muted-foreground">
                        {t.pages.refill.rateVersions(formatCount(versions, lang))}
                      </span>
                    )}
                  </span>
                  <strong className="tabular-nums">{formatTaka(rate.unitRatePoisha, lang)}</strong>
                </li>
              ))}
            </ul>
          )}
        </div>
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
  batches,
  onDispatched,
  onSuppliersChanged,
}: {
  suppliers: Supplier[]
  products: Product[]
  batches: RefillBatchListItem[]
  onDispatched: () => void
  onSuppliersChanged: () => void
}) {
  const { t } = useDashboardLanguage()
  const toast = useToast()
  // Refill is cylinders only — accessories never go to the plant.
  const activeProducts = products.filter((p) => p.status === "active" && p.kind !== "accessory")
  const [supplierId, setSupplierId] = React.useState("")
  const [dispatchNumber, setDispatchNumber] = React.useState(() => {
    const today = todayInputValue().replaceAll("-", "")
    return `DSP-${today}-001`
  })
  // The challan number is a suggestion, not a cage: once the dealer
  // types his own, auto-suggest stops overwriting it (until the plant
  // changes or a dispatch goes through, when a fresh number is due).
  const [numberEdited, setNumberEdited] = React.useState(false)

  // Next free challan number for today: DSP-<YYYYMMDD>-<NNN> where NNN
  // is how many batches already went out today, plus one.
  const suggestedNumber = React.useMemo(() => {
    const today = todayInputValue()
    const dispatchedToday = batches.filter(
      (batch) => dhakaDateValue(batch.dispatchedAt) === today
    ).length
    return `DSP-${today.replaceAll("-", "")}-${String(dispatchedToday + 1).padStart(3, "0")}`
  }, [batches])

  React.useEffect(() => {
    if (!numberEdited) setDispatchNumber(suggestedNumber)
  }, [suggestedNumber, numberEdited])
  const [date, setDate] = React.useState(todayInputValue())
  const [lines, setLines] = React.useState<DispatchLine[]>([{ productId: "", qty: "" }])
  const [busy, setBusy] = React.useState(false)
  const [authPrompt, setAuthPrompt] = React.useState<Product | null>(null)
  const [authorizing, setAuthorizing] = React.useState(false)

  // One brand per batch (plant rule): once a product is picked, other
  // lines can only pick products of the same brand.
  const lockedBrand = React.useMemo(() => {
    const first = lines.find((line) => line.productId)
    return first ? activeProducts.find((p) => p._id === first.productId)?.brand : undefined
  }, [lines, activeProducts])

  const buildItems = () =>
    lines
      .filter((line) => line.productId && Number(line.qty) >= 1)
      .map((line) => ({ productId: line.productId, quantity: Number(line.qty) }))

  const sendDispatch = async (items: { productId: string; quantity: number }[]) => {
    await dispatchRefillBatch({
      supplierId,
      dispatchNumber: dispatchNumber.trim(),
      items,
      dispatchedAt: date || undefined,
    })
    toast.success(t.pages.refill.dispatchSaved)
    setLines([{ productId: "", qty: "" }])
    // The used number is spent — let the next free one be suggested
    // once the refreshed batch list lands.
    setNumberEdited(false)
    onDispatched()
  }

  /** Reusing a challan number with different data is an IDEMPOTENCY_CONFLICT from the API — name the real problem, not the generic string. */
  const showDispatchError = (error: unknown) => {
    if (error instanceof ApiError && error.code === "IDEMPOTENCY_CONFLICT") {
      toast.error(t.common.errors.duplicateDispatchNumber)
      return
    }
    toast.error(apiErrorMessage(error, t))
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const items = buildItems()
    if (!supplierId || !dispatchNumber.trim() || items.length === 0) {
      toast.error(t.common.somethingWrong)
      return
    }
    setBusy(true)
    try {
      await sendDispatch(items)
    } catch (error) {
      if (isBrandAuthError(error)) {
        // One brand per batch — the first line's product names it.
        const product = activeProducts.find((p) => p._id === items[0]?.productId)
        if (product) {
          setAuthPrompt(product)
          return
        }
      }
      showDispatchError(error)
    } finally {
      setBusy(false)
    }
  }

  /** Authorize the brand for the plant, then retry the dispatch. */
  const authorize = async () => {
    if (!authPrompt) return
    const supplier = suppliers.find((s) => s._id === supplierId)
    if (!supplier) return
    setAuthorizing(true)
    try {
      await authorizeSupplierBrand(supplier, authPrompt)
      toast.success(t.pages.refill.brandAuthorized)
      setAuthPrompt(null)
      onSuppliersChanged()
      const items = buildItems()
      if (items.length > 0) await sendDispatch(items)
    } catch (error) {
      showDispatchError(error)
    } finally {
      setAuthorizing(false)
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
            <select
              className={SELECT_CLASS}
              value={supplierId}
              onChange={(event) => {
                setSupplierId(event.target.value)
                // A new plant gets a fresh suggested challan number.
                setNumberEdited(false)
              }}
            >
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
            <input
              className={INPUT_CLASS}
              value={dispatchNumber}
              onChange={(event) => {
                setDispatchNumber(event.target.value)
                setNumberEdited(true)
              }}
            />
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
        {authPrompt && (
          <BrandAuthNotice
            supplierName={suppliers.find((s) => s._id === supplierId)?.name ?? "—"}
            product={authPrompt}
            busy={authorizing}
            onAuthorize={authorize}
            onDismiss={() => setAuthPrompt(null)}
          />
        )}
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
  loading,
  error,
  onRetry,
  expandedId,
  onToggleDetail,
  onRecordReceipt,
  onChanged,
  version,
}: {
  batches: RefillBatchListItem[] | null
  loading: boolean
  error: boolean
  onRetry: () => void
  expandedId: string | null
  onToggleDetail: (id: string) => void
  onRecordReceipt: (batch: RefillBatchListItem) => void
  onChanged: () => void
  version: number
}) {
  const { lang, t } = useDashboardLanguage()
  return (
    <section className="space-y-4">
      <SectionTitle>{t.pages.refill.batchesTitle}</SectionTitle>
      <p className="text-sm text-muted-foreground">{t.pages.refill.batchesNote}</p>
      {loading && <SkeletonRows rows={2} />}
      {error && <ErrorState onRetry={onRetry} />}
      {batches && batches.length === 0 && (
        <p className="rounded-2xl border border-dashed border-border bg-card/60 px-5 py-8 text-center text-sm text-muted-foreground">
          {t.pages.refill.noBatches}
        </p>
      )}
      {batches && batches.length > 0 && (
        <ul className="space-y-3" role="list">
          {batches.map((batch, i) => {
            const expanded = expandedId === batch._id
            return (
              <li
                key={batch._id}
                className={cn("ghd-rise rounded-2xl border border-border/70 bg-card p-4 sm:p-5", CARD_SHADOW)}
                style={{ animationDelay: `${Math.min(i, 6) * 60}ms` }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[15px] font-bold">
                    {batch.dispatchNumber}
                    <span className="ml-2 text-sm font-medium text-muted-foreground">
                      {batch.supplierName ?? "—"} · {formatDate(batch.dispatchedAt, lang)}
                    </span>
                  </p>
                  <StatusBadge status={batch.status} />
                </div>
                <ul className="mt-2.5 space-y-1 text-sm text-muted-foreground">
                  {batch.items.map((item) => (
                    <li key={item._id} className="flex flex-wrap justify-between gap-2">
                      <span>{snapshotLabel(item.brand, item.cylinderSizeKg)}</span>
                      <span className="tabular-nums">
                        {t.pages.refill.dispatchedWord} {formatCount(item.dispatchedQty, lang)} ·{" "}
                        {t.pages.refill.receivedWord} {formatCount(item.receivedQty, lang)}
                        {item.receivedQty < item.dispatchedQty &&
                          ` · ${t.pages.refill.remaining(formatCount(item.dispatchedQty - item.receivedQty, lang))}`}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-sm tabular-nums">
                    {formatCount(batch.totals.receivedQty, lang)} / {formatCount(batch.totals.dispatchedQty, lang)}
                  </span>
                  <span className="flex items-center gap-4">
                    {batch.status !== "received" && (
                      <button
                        type="button"
                        onClick={() => onRecordReceipt(batch)}
                        className="text-sm font-bold text-[#175c3a] hover:underline dark:text-green-300"
                      >
                        {t.pages.refill.recordReceipt}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onToggleDetail(batch._id)}
                      aria-expanded={expanded}
                      className="inline-flex items-center gap-1 text-sm font-bold text-[#175c3a] hover:underline dark:text-green-300"
                    >
                      {expanded ? t.pages.refill.hideDetails : t.pages.refill.detailsButton}
                      {expanded ? (
                        <ChevronUp className="size-4" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="size-4" aria-hidden="true" />
                      )}
                    </button>
                  </span>
                </div>
                {expanded && (
                  <BatchDetail batchId={batch._id} version={version} onChanged={onChanged} />
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

/** Quantity of a resolution not yet re-decided by a superseding one. */
function resolutionRemaining(
  resolution: RefillIssueResolution,
  issues: RefillIssueResolution[]
): number {
  const childQty = issues
    .filter((ix) => ix.supersedesResolutionId === resolution._id)
    .reduce((sum, ix) => sum + ix.quantity, 0)
  return resolution.quantity - childQty
}

interface DefectLine {
  key: string
  receiptId: string
  receiptItemId: string
  label: string
  condition: RefillIssueCondition
  defectQty: number
  openQty: number
}

/**
 * Rejected/damaged quantities per receipt item that no live settlement
 * covers yet — mirrors the backend's allocation math (a superseding
 * resolution takes over its parent's quantity).
 */
function defectLines(detail: RefillBatchDetail): DefectLine[] {
  const lines: DefectLine[] = []
  for (const receipt of detail.receipts) {
    for (const item of receipt.items) {
      if (!item._id) continue
      for (const condition of ["rejected", "damaged"] as const) {
        const defectQty = condition === "rejected" ? item.rejectedQty : item.damagedQty
        if (defectQty <= 0) continue
        const related = detail.issues.filter(
          (ix) => ix.receiptId === receipt._id && ix.receiptItemId === item._id && ix.condition === condition
        )
        const allocated = related.reduce((sum, ix) => sum + resolutionRemaining(ix, detail.issues), 0)
        lines.push({
          key: `${receipt._id}:${item._id}:${condition}`,
          receiptId: receipt._id,
          receiptItemId: item._id,
          label: snapshotLabel(item.brand, item.cylinderSizeKg),
          condition,
          defectQty,
          openQty: defectQty - allocated,
        })
      }
    }
  }
  return lines
}

interface ResolveTarget {
  receiptId: string
  receiptItemId: string
  condition: RefillIssueCondition
  maxQty: number
  label: string
  supersedesResolutionId?: string
  supersede: boolean
}

function BatchDetail({
  batchId,
  version,
  onChanged,
}: {
  batchId: string
  version: number
  onChanged: () => void
}) {
  const { lang, t } = useDashboardLanguage()
  const [resolveTarget, setResolveTarget] = React.useState<ResolveTarget | null>(null)
  const [replacementTarget, setReplacementTarget] = React.useState<{
    resolution: RefillIssueResolution
    remaining: number
    label: string
  } | null>(null)

  const { data: detail, error, loading, reload } = useApiData(
    (signal) => fetchRefillBatch(batchId, signal),
    [batchId, version]
  )

  const refresh = React.useCallback(() => {
    reload()
    onChanged()
  }, [reload, onChanged])

  if (loading) return <p className="mt-4 text-sm text-muted-foreground">{t.common.loading}</p>
  if (error || !detail) {
    return (
      <p className="mt-4 text-sm text-muted-foreground">
        {t.common.loadFailed}{" "}
        <button type="button" onClick={reload} className="font-bold text-[#175c3a] hover:underline dark:text-green-300">
          {t.common.retry}
        </button>
      </p>
    )
  }

  const lines = defectLines(detail)
  const openLines = lines.filter((line) => line.openQty > 0)
  const labelForProduct = (productId: string) => {
    const item = detail.items.find((ix) => ix.productId === productId)
    return item ? snapshotLabel(item.brand, item.cylinderSizeKg) : "—"
  }
  const replacementReceived = (resolutionId: string) =>
    detail.replacementReceipts
      .filter((rr) => rr.resolutionId === resolutionId)
      .reduce((sum, rr) => sum + rr.quantity, 0)

  return (
    <div className="mt-4 space-y-6 border-t border-dashed border-border pt-4">
      {/* Receipts */}
      <div>
        <h3 className="text-[13px] font-bold tracking-wide text-foreground/85 uppercase">
          {t.pages.refill.receiptsListTitle}
        </h3>
        {detail.receipts.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">{t.pages.refill.noReceipts}</p>
        ) : (
          <ul className="mt-2 space-y-3" role="list">
            {detail.receipts.map((receipt) => {
              const charge = receipt.items.reduce((sum, item) => sum + item.chargePoisha, 0)
              return (
                <li key={receipt._id} className="rounded-xl bg-muted/40 px-3.5 py-3 dark:bg-white/[0.03]">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                    <span className="font-semibold">{formatDate(receipt.receivedAt, lang)}</span>
                    <span className="tabular-nums">
                      {t.pages.refill.receiptCharge}: <strong>{formatTaka(charge, lang)}</strong>
                    </span>
                  </div>
                  <ul className="mt-1.5 space-y-1 text-sm text-muted-foreground">
                    {receipt.items.map((item) => (
                      <li key={item._id ?? item.batchItemId} className="flex flex-wrap justify-between gap-2">
                        <span>{snapshotLabel(item.brand, item.cylinderSizeKg)}</span>
                        <span className="tabular-nums">
                          {t.pages.refill.fullLabel} {formatCount(item.fullQty, lang)} ·{" "}
                          {t.pages.refill.rejectedLabel} {formatCount(item.rejectedQty, lang)} ·{" "}
                          {t.pages.refill.damagedLabel} {formatCount(item.damagedQty, lang)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {receipt.note && <p className="mt-1.5 text-xs text-muted-foreground">{receipt.note}</p>}
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {/* Issue settlements */}
      <div>
        <h3 className="text-[13px] font-bold tracking-wide text-foreground/85 uppercase">
          {t.pages.refill.issuesTitle}
        </h3>
        {lines.length === 0 && detail.issues.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">{t.pages.refill.noIssues}</p>
        ) : (
          <>
            {openLines.length > 0 && (
              <ul className="mt-2 space-y-2" role="list">
                {openLines.map((line) => (
                  <li
                    key={line.key}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#b3271e]/25 bg-[#b3271e]/[0.05] px-3.5 py-2.5 text-sm dark:border-red-400/20 dark:bg-red-400/[0.06]"
                  >
                    <span>
                      {line.label} · {t.pages.refill.conditions[line.condition]} ·{" "}
                      {t.pages.refill.toSettle(formatCount(line.openQty, lang))}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setResolveTarget({
                          receiptId: line.receiptId,
                          receiptItemId: line.receiptItemId,
                          condition: line.condition,
                          maxQty: line.openQty,
                          label: line.label,
                          supersede: false,
                        })
                      }
                      className="font-bold text-[#b3271e] hover:underline dark:text-red-300"
                    >
                      {t.pages.refill.resolveButton}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {detail.issues.length > 0 && (
              <ul className="mt-2 space-y-2" role="list">
                {detail.issues.map((issue) => {
                  const remaining = resolutionRemaining(issue, detail.issues)
                  const received = issue.action === "replace" ? replacementReceived(issue._id) : 0
                  const toCome = issue.action === "replace" ? issue.quantity - received : 0
                  return (
                    <li key={issue._id} className="rounded-xl bg-muted/40 px-3.5 py-2.5 text-sm dark:bg-white/[0.03]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span>
                          {labelForProduct(issue.productId)} · {t.pages.refill.conditions[issue.condition]} ·{" "}
                          {t.pages.refill.actions[issue.action]} · {formatCount(issue.quantity, lang)}
                        </span>
                        <span className="text-xs text-muted-foreground">{formatDate(issue.createdAt, lang)}</span>
                      </div>
                      {issue.action === "hold" && remaining > 0 && (
                        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-muted-foreground">
                            {t.pages.refill.heldNote} {t.pages.refill.toSettle(formatCount(remaining, lang))}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setResolveTarget({
                                receiptId: issue.receiptId,
                                receiptItemId: issue.receiptItemId,
                                condition: issue.condition,
                                maxQty: remaining,
                                label: labelForProduct(issue.productId),
                                supersedesResolutionId: issue._id,
                                supersede: true,
                              })
                            }
                            className="font-bold text-[#175c3a] hover:underline dark:text-green-300"
                          >
                            {t.pages.refill.decideNow}
                          </button>
                        </div>
                      )}
                      {issue.action === "replace" && (
                        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-muted-foreground">
                            {t.pages.refill.receivedWord} {formatCount(received, lang)} / {formatCount(issue.quantity, lang)}
                            {toCome > 0 && ` · ${t.pages.refill.toCome(formatCount(toCome, lang))}`}
                          </span>
                          {toCome > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                setReplacementTarget({
                                  resolution: issue,
                                  remaining: toCome,
                                  label: labelForProduct(issue.productId),
                                })
                              }
                              className="font-bold text-[#175c3a] hover:underline dark:text-green-300"
                            >
                              {t.pages.refill.recordReplacement}
                            </button>
                          )}
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
            {detail.replacementReceipts.length > 0 && (
              <div className="mt-3">
                <p className="text-[13px] font-semibold text-foreground/85">
                  {t.pages.refill.replacementsTitle}
                </p>
                <ul className="mt-1.5 space-y-1 text-sm text-muted-foreground" role="list">
                  {detail.replacementReceipts.map((rr) => (
                    <li key={rr._id} className="flex flex-wrap justify-between gap-2">
                      <span>
                        {labelForProduct(rr.productId)} · {t.pages.refill.conditions[rr.condition]} ·{" "}
                        {formatDate(rr.receivedAt, lang)}
                      </span>
                      <span className="tabular-nums">
                        {formatCount(rr.quantity, lang)}
                        {rr.chargePoisha > 0 && ` · ${formatTaka(rr.chargePoisha, lang)}`}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </div>

      {/* Payments */}
      <div>
        <h3 className="text-[13px] font-bold tracking-wide text-foreground/85 uppercase">
          {t.pages.refill.paymentsListTitle}
        </h3>
        {detail.payments.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">{t.pages.refill.noPayments}</p>
        ) : (
          <ul className="mt-2 space-y-1 text-sm text-muted-foreground" role="list">
            {detail.payments.map((payment) => (
              <li key={payment._id} className="flex flex-wrap justify-between gap-2">
                <span>
                  {t.common.methods[payment.method]}
                  {payment.timing && ` · ${t.pages.refill.timings[payment.timing]}`} ·{" "}
                  {formatDate(payment.paidAt ?? payment.createdAt, lang)}
                  {payment.sourceType === "advance" && !payment.batchId && (
                    <span className="ml-2 rounded-full bg-[#175c3a]/10 px-2 py-0.5 text-[11px] font-bold text-[#175c3a] ring-1 ring-inset ring-[#175c3a]/25 dark:bg-green-400/10 dark:text-green-300 dark:ring-green-400/25">
                      {t.pages.refill.advanceChip}
                    </span>
                  )}
                </span>
                <span className="font-semibold text-foreground tabular-nums">
                  {formatTaka(payment.amountPoisha, lang)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Sheet
        open={resolveTarget !== null}
        title={resolveTarget?.supersede ? t.pages.refill.supersedeTitle : t.pages.refill.resolveTitle}
        onClose={() => setResolveTarget(null)}
      >
        {resolveTarget && (
          <ResolveForm
            target={resolveTarget}
            onDone={() => {
              setResolveTarget(null)
              refresh()
            }}
          />
        )}
      </Sheet>

      <Sheet
        open={replacementTarget !== null}
        title={t.pages.refill.replacementTitle}
        onClose={() => setReplacementTarget(null)}
      >
        {replacementTarget && (
          <ReplacementForm
            resolution={replacementTarget.resolution}
            remaining={replacementTarget.remaining}
            label={replacementTarget.label}
            onDone={() => {
              setReplacementTarget(null)
              refresh()
            }}
          />
        )}
      </Sheet>
    </div>
  )
}

function ResolveForm({ target, onDone }: { target: ResolveTarget; onDone: () => void }) {
  const { lang, t } = useDashboardLanguage()
  const toast = useToast()
  const [qty, setQty] = React.useState(String(target.maxQty))
  const [action, setAction] = React.useState<RefillIssueAction>("replace")
  const [chargeTaka, setChargeTaka] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const keyRef = React.useRef(newIdempotencyKey("issue"))

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const quantity = Number(qty)
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > target.maxQty) {
      toast.error(t.common.somethingWrong)
      return
    }
    let replacementChargePoisha: number | undefined
    if (action === "replace" && chargeTaka.trim()) {
      const parsed = takaToPoisha(chargeTaka)
      if (parsed === null) {
        toast.error(t.common.somethingWrong)
        return
      }
      replacementChargePoisha = parsed
    }
    setBusy(true)
    try {
      await resolveRefillIssue(target.receiptId, {
        receiptItemId: target.receiptItemId,
        condition: target.condition,
        quantity,
        action,
        supersedesResolutionId: target.supersedesResolutionId,
        replacementChargePoisha,
        idempotencyKey: keyRef.current,
      })
      toast.success(t.pages.refill.resolveSaved)
      onDone()
    } catch (error) {
      toast.error(apiErrorMessage(error, t))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {target.label} · {t.pages.refill.conditions[target.condition]} ·{" "}
        {t.pages.refill.toSettle(formatCount(target.maxQty, lang))}
      </p>
      <Field label={t.common.quantity}>
        <input
          className={INPUT_CLASS}
          inputMode="numeric"
          value={qty}
          onChange={(event) => setQty(event.target.value)}
        />
      </Field>
      <Field label={t.pages.refill.actionLabel}>
        <select
          className={SELECT_CLASS}
          value={action}
          onChange={(event) => setAction(event.target.value as RefillIssueAction)}
        >
          {(["replace", "return", "hold"] as const).map((a) => (
            <option key={a} value={a}>
              {t.pages.refill.actions[a]}
            </option>
          ))}
        </select>
      </Field>
      {action === "replace" && (
        <Field label={t.pages.refill.replacementChargeLabel}>
          <input
            className={INPUT_CLASS}
            inputMode="decimal"
            value={chargeTaka}
            onChange={(event) => setChargeTaka(event.target.value)}
          />
        </Field>
      )}
      <button type="submit" disabled={busy} className={cn(BTN_PRIMARY, "w-full")}>
        {busy ? t.common.saving : t.common.save}
      </button>
    </form>
  )
}

function ReplacementForm({
  resolution,
  remaining,
  label,
  onDone,
}: {
  resolution: RefillIssueResolution
  remaining: number
  label: string
  onDone: () => void
}) {
  const { lang, t } = useDashboardLanguage()
  const toast = useToast()
  const [qty, setQty] = React.useState(String(remaining))
  const [chargeTaka, setChargeTaka] = React.useState("")
  const [date, setDate] = React.useState(todayInputValue())
  const [note, setNote] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const keyRef = React.useRef(newIdempotencyKey("replreceipt"))

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const quantity = Number(qty)
    const chargePoisha = chargeTaka.trim() ? takaToPoisha(chargeTaka) : 0
    if (
      !Number.isSafeInteger(quantity) ||
      quantity < 1 ||
      quantity > remaining ||
      chargePoisha === null
    ) {
      toast.error(t.common.somethingWrong)
      return
    }
    setBusy(true)
    try {
      await recordReplacementReceipt(resolution._id, {
        idempotencyKey: keyRef.current,
        quantity,
        chargePoisha,
        receivedAt: date || undefined,
        note: note.trim() || undefined,
      })
      toast.success(t.pages.refill.replacementSaved)
      onDone()
    } catch (error) {
      toast.error(apiErrorMessage(error, t))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {label} · {t.pages.refill.conditions[resolution.condition]} ·{" "}
        {t.pages.refill.toCome(formatCount(remaining, lang))}
      </p>
      <Field label={t.common.quantity}>
        <input
          className={INPUT_CLASS}
          inputMode="numeric"
          value={qty}
          onChange={(event) => setQty(event.target.value)}
        />
      </Field>
      <Field label={t.pages.refill.chargeLabel}>
        <input
          className={INPUT_CLASS}
          inputMode="decimal"
          value={chargeTaka}
          onChange={(event) => setChargeTaka(event.target.value)}
        />
      </Field>
      <Field label={t.common.date}>
        <input type="date" className={INPUT_CLASS} value={date} onChange={(event) => setDate(event.target.value)} />
      </Field>
      <Field label={t.common.note}>
        <input className={INPUT_CLASS} value={note} onChange={(event) => setNote(event.target.value)} />
      </Field>
      <button type="submit" disabled={busy} className={cn(BTN_PRIMARY, "w-full")}>
        {busy ? t.common.saving : t.common.save}
      </button>
    </form>
  )
}

function ReceiptForm({
  batch,
  onDone,
}: {
  batch: RefillBatchListItem
  onDone: () => void
}) {
  const { lang, t } = useDashboardLanguage()
  const toast = useToast()
  const [rows, setRows] = React.useState(() =>
    batch.items.map((item) => ({
      batchItemId: item._id,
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
    let exceeds = false
    rows.forEach((row, i) => {
      const full = Number(row.full || "0")
      const rejected = Number(row.rejected || "0")
      const damaged = Number(row.damaged || "0")
      const item = batch.items[i]
      if (!item) return
      const remaining = item.dispatchedQty - item.receivedQty
      if (full + rejected + damaged > remaining) exceeds = true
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
    if (exceeds) {
      // The Dec 3 case: ভরা + রিজেক্ট + নষ্ট যোগ করে পাঠানোর চেয়ে বেশি
      // হলে আগে generic "কিছু একটা সমস্যা হয়েছে" আসত — এখন আসল কারণটাই
      // দেখায়, যাতে dealer নিজেই সংখ্যাটা ঠিক করতে পারে।
      toast.error(t.common.errors.receiptExceedsDispatch)
      return
    }
    if (!valid || items.length === 0 || (payNow && (payPoisha === null || payPoisha <= 0))) {
      toast.error(t.common.somethingWrong)
      return
    }
    setBusy(true)
    try {
      const receipt = await recordRefillReceipt(batch._id, {
        idempotencyKey: receiptKeyRef.current,
        items,
        receivedAt: date || undefined,
        note: note.trim() || undefined,
      })

      if (payNow && payPoisha && payPoisha > 0) {
        try {
          await recordRefillPayment({
            supplierId: batch.supplierId,
            batchId: batch._id,
            receiptId: receipt._id,
            amountPoisha: payPoisha,
            method: payMethod,
            timing: "receiving",
            idempotencyKey: newIdempotencyKey("refillpay"),
          })
          toast.success(t.pages.refill.paymentSaved)
        } catch (error) {
          toast.error(apiErrorMessage(error, t))
        }
      }
      toast.success(t.pages.refill.receiptSaved)
      onDone()
    } catch (error) {
      toast.error(apiErrorMessage(error, t))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {batch.dispatchNumber} · {batch.supplierName ?? "—"} · {formatDate(batch.dispatchedAt, lang)}
      </p>
      <div className="space-y-3">
        {batch.items.map((item, i) => (
          <div key={item._id} className="rounded-2xl border border-border/70 p-3.5">
            <p className="text-sm font-bold">
              {snapshotLabel(item.brand, item.cylinderSizeKg)}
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
