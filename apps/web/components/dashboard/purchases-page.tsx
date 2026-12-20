"use client"

import * as React from "react"
import { Plus, Trash2, Truck } from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"
import {
  createPurchase,
  fetchBrands,
  fetchProducts,
  fetchPurchasePayments,
  fetchPurchases,
  fetchAllSuppliers,
  fetchSupplierBalancesBatch,
  fetchSuppliers,
  formatTaka,
  clearPersistedIdempotencyAttempt,
  newIdempotencyKey,
  persistedIdempotencyAttempt,
  PAYMENT_METHODS,
  poishaToTakaInput,
  recordPurchasePayment,
  takaToPoisha,
  type PaymentMethod,
  type Purchase,
  type Supplier,
} from "@/lib/api"
import { useToast } from "@/components/toast"
import { useDashboardLanguage } from "./language"
import { SupplierForm } from "./supplier-form"
import {
  BTN_PRIMARY,
  CARD_SHADOW,
  EmptyState,
  ErrorState,
  Field,
  INPUT_CLASS,
  PageHeader,
  Pagination,
  PartialNotice,
  PaymentForm,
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
 * Purchases — new-cylinder buys from suppliers. Creating a purchase
 * posts stock into the SEPARATE new-cylinder bucket; "paid now" is a
 * follow-up POST /api/purchases/:id/payments (append-only supplier
 * payments, kept apart from refill money by the backend). The supplier
 * section is server-paginated (50/page) and shows each listed
 * supplier's purchase-stream due from ONE batch request
 * (GET /api/suppliers/balance/batch). The purchase form's supplier
 * picker reads every supplier page-by-page, so it never stops at 100.
 */
/**
 * Stale-UI guard for saves. useApiData's reload() is fire-and-forget
 * and its `loading` is only true before the FIRST data lands, so after
 * a save the success toast used to appear over the old (or empty) list
 * for seconds. This tracks a post-save refetch: `refreshing` hides the
 * empty state behind skeletons, and reloadAndWait() resolves when the
 * fresh data (or an error) lands so forms toast only after the list
 * is current. TODO(ui-bits): fold this into useApiData itself
 * (`refreshing` + `reload(): Promise<void>`) so customers/sales/refill
 * get the same behaviour without copying this hook.
 */
function useRefreshingReload(data: unknown, error: boolean, reload: () => void) {
  const [refreshing, setRefreshing] = React.useState(false)
  const waitersRef = React.useRef<Array<() => void>>([])

  React.useEffect(() => {
    setRefreshing(false)
    const waiters = waitersRef.current
    waitersRef.current = []
    waiters.forEach((resolve) => resolve())
  }, [data, error])

  const reloadAndWait = React.useCallback(() => {
    setRefreshing(true)
    reload()
    return new Promise<void>((resolve) => {
      waitersRef.current.push(resolve)
      // Never hang a form if the refetch fails without changing
      // data/error — the list then shows its error/partial state.
      window.setTimeout(resolve, 10000)
    })
  }, [reload])

  const beginRefresh = React.useCallback(() => setRefreshing(true), [])
  return { refreshing, reloadAndWait, beginRefresh }
}

export function PurchasesPage() {
  const { t } = useDashboardLanguage()
  const [purchaseFormOpen, setPurchaseFormOpen] = React.useState(false)
  const [supplierSheet, setSupplierSheet] = React.useState<
    { mode: "create" } | { mode: "edit"; supplier: Supplier } | null
  >(null)
  // A supplier created from INSIDE the purchase form: once the page
  // data reloads, the purchase form auto-selects it — tracked here as
  // a pending id the form consumes when the supplier appears in its
  // (refreshed) list.
  const [pendingSupplierId, setPendingSupplierId] = React.useState<string | null>(null)
  const [supplierForPurchase, setSupplierForPurchase] = React.useState(false)

  const openSupplierSheet = (
    sheet: { mode: "create" } | { mode: "edit"; supplier: Supplier },
    forPurchase: boolean
  ) => {
    setSupplierForPurchase(forPurchase)
    setSupplierSheet(sheet)
  }
  const [balances, setBalances] = React.useState<Record<string, number | null>>({})
  const [supplierPage, setSupplierPage] = React.useState(1)

  const { data, error, loading, reload } = useApiData(
    async (signal) => {
      // Purchases are primary: their failure is the page error state.
      // Suppliers/products/brands feed the forms and labels, so a
      // failure there degrades to a partial notice over the purchases
      // that DID load — never a dead page for one broken fetch.
      const [purchasesResult, suppliersResult, optionsResult, productsResult, brandsResult] =
        await Promise.allSettled([
          fetchPurchases({ signal }),
          // Main supplier list: one server page (50).
          fetchSuppliers({ page: supplierPage, limit: 50, signal }),
          // Form picker + purchase-row names: every supplier, page by
          // page — never silently truncated at the first 100.
          fetchAllSuppliers(signal),
          fetchProducts(signal),
          fetchBrands(signal),
        ])
      if (purchasesResult.status === "rejected") throw purchasesResult.reason
      const pageSuppliers =
        suppliersResult.status === "fulfilled" ? suppliersResult.value.suppliers : []
      return {
        purchases: purchasesResult.value,
        suppliers: pageSuppliers,
        supplierTotal:
          suppliersResult.status === "fulfilled" ? suppliersResult.value.total : pageSuppliers.length,
        supplierTotalPages:
          suppliersResult.status === "fulfilled" ? suppliersResult.value.totalPages : 1,
        supplierPage:
          suppliersResult.status === "fulfilled" ? suppliersResult.value.page : supplierPage,
        supplierOptions:
          optionsResult.status === "fulfilled" ? optionsResult.value : pageSuppliers,
        products: productsResult.status === "fulfilled" ? productsResult.value : [],
        brands: brandsResult.status === "fulfilled" ? brandsResult.value : [],
        partial:
          suppliersResult.status === "rejected" ||
          optionsResult.status === "rejected" ||
          productsResult.status === "rejected" ||
          brandsResult.status === "rejected",
      }
    },
    [supplierPage]
  )

  const { refreshing, reloadAndWait, beginRefresh } = useRefreshingReload(data, error, reload)

  // Clamp if the last supplier of the last page went away.
  React.useEffect(() => {
    if (data && data.supplierTotalPages >= 1 && supplierPage > data.supplierTotalPages) {
      setSupplierPage(data.supplierTotalPages)
    }
  }, [data, supplierPage])

  const suppliers = data?.suppliers
  React.useEffect(() => {
    if (!suppliers || suppliers.length === 0) return
    const controller = new AbortController()
    // ONE batch request for the whole supplier page (was one per card).
    fetchSupplierBalancesBatch(
      suppliers.map((s) => s._id),
      controller.signal
    )
      .then((batch) => {
        if (controller.signal.aborted) return
        const byId = new Map(batch.map((b) => [b.supplierId, b] as const))
        const next: Record<string, number | null> = {}
        for (const s of suppliers) {
          next[s._id] = byId.get(s._id)?.purchase.outstandingDuePoisha ?? null
        }
        setBalances(next)
      })
      .catch(() => {
        if (controller.signal.aborted) return
        const next: Record<string, number | null> = {}
        for (const s of suppliers) next[s._id] = null
        setBalances(next)
      })
    return () => controller.abort()
  }, [suppliers])

  const supplierName = React.useCallback(
    (id: string) =>
      data?.supplierOptions.find((s) => s._id === id)?.name ??
      data?.suppliers.find((s) => s._id === id)?.name ??
      "—",
    [data]
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.pages.purchases.heading}
        sub={t.pages.purchases.sub}
        action={
          <button type="button" onClick={() => setPurchaseFormOpen(true)} className={BTN_PRIMARY}>
            <Plus className="size-4" aria-hidden="true" />
            {t.pages.purchases.newButton}
          </button>
        }
      />

      {data && data.partial && <PartialNotice onRetry={reload} />}

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="ghd-rise text-lg font-bold tracking-tight">{t.pages.purchases.suppliersTitle}</h2>
          <button
            type="button"
            onClick={() => openSupplierSheet({ mode: "create" }, false)}
            className="text-sm font-bold text-[#175c3a] hover:underline dark:text-green-300"
          >
            + {t.pages.purchases.addSupplier}
          </button>
        </div>
        {(loading || (refreshing && data?.suppliers.length === 0)) && <SkeletonRows rows={2} />}
        {data && !refreshing && data.suppliers.length === 0 && (
          <p className="rounded-2xl border border-dashed border-border bg-card/60 px-5 py-6 text-sm text-muted-foreground">
            {t.pages.purchases.noSuppliers}
          </p>
        )}
        {data && data.suppliers.length > 0 && (
          <ul className="grid gap-3 sm:grid-cols-2" role="list">
            {data.suppliers.map((supplier, i) => (
              <SupplierCard
                key={supplier._id}
                supplier={supplier}
                index={i}
                duePoisha={refreshing ? undefined : balances[supplier._id]}
                onEdit={() => openSupplierSheet({ mode: "edit", supplier }, false)}
              />
            ))}
          </ul>
        )}
        {data && data.supplierTotal > 0 && (
          <Pagination
            page={data.supplierPage}
            totalPages={data.supplierTotalPages}
            total={data.supplierTotal}
            showing={data.suppliers.length}
            disabled={refreshing}
            onPage={(next) => {
              beginRefresh()
              setBalances({})
              setSupplierPage(next)
            }}
          />
        )}
      </section>

      <section className="space-y-4">
        {error && <ErrorState onRetry={reload} />}
        {refreshing && data && data.purchases.length > 0 && (
          <p className="text-sm text-muted-foreground" aria-busy="true">
            {t.common.loading}
          </p>
        )}
        {refreshing && data?.purchases.length === 0 && <SkeletonRows rows={2} />}
        {data && !refreshing && data.purchases.length === 0 && (
          <EmptyState
            icon={Truck}
            title={t.pages.purchases.emptyTitle}
            body={t.pages.purchases.emptyBody}
            action={
              <button type="button" onClick={() => setPurchaseFormOpen(true)} className={BTN_PRIMARY}>
                <Plus className="size-4" aria-hidden="true" />
                {t.pages.purchases.newButton}
              </button>
            }
          />
        )}
        {data && data.purchases.length > 0 && (
          <ul className="space-y-3" role="list">
            {data.purchases.map((purchase, i) => (
              <PurchaseRow
                key={purchase._id}
                purchase={purchase}
                index={i}
                supplierName={supplierName(purchase.supplierId)}
                onChanged={reloadAndWait}
              />
            ))}
          </ul>
        )}
      </section>

      {data && (
        <Sheet open={purchaseFormOpen} title={t.pages.purchases.formTitle} onClose={() => setPurchaseFormOpen(false)}>
          <PurchaseForm
            suppliers={data.supplierOptions}
            products={data.products}
            pendingSupplierId={pendingSupplierId}
            onPendingSupplierConsumed={() => setPendingSupplierId(null)}
            onAddSupplier={() => openSupplierSheet({ mode: "create" }, true)}
            onDone={async () => {
              await reloadAndWait()
              setPurchaseFormOpen(false)
            }}
          />
        </Sheet>
      )}
      <Sheet
        open={supplierSheet !== null}
        elevated
        title={
          supplierSheet?.mode === "edit"
            ? t.pages.purchases.supplierEditTitle
            : t.pages.purchases.supplierFormTitle
        }
        onClose={() => setSupplierSheet(null)}
      >
        {supplierSheet && data && (
          <SupplierForm
            brands={data.brands}
            supplier={supplierSheet.mode === "edit" ? supplierSheet.supplier : undefined}
            onDone={(saved) => {
              setSupplierSheet(null)
              if (supplierForPurchase && saved) setPendingSupplierId(saved._id)
              setSupplierForPurchase(false)
              void reloadAndWait()
            }}
          />
        )}
      </Sheet>
    </div>
  )
}

function SupplierCard({
  supplier,
  index,
  duePoisha,
  onEdit,
}: {
  supplier: Supplier
  index: number
  duePoisha: number | null | undefined
  onEdit: () => void
}) {
  const { lang, t } = useDashboardLanguage()
  const phone = supplier.mobile || supplier.contact?.phone
  return (
    <li
      className={cn("ghd-rise rounded-2xl border border-border/70 bg-card p-4 sm:p-5", CARD_SHADOW)}
      style={{ animationDelay: `${Math.min(index, 6) * 60}ms` }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[15px] font-bold">{supplier.name}</p>
          <p className="mt-0.5 truncate text-sm text-muted-foreground">
            {phone || "—"}
            {supplier.address ? ` · ${supplier.address}` : ""}
          </p>
        </div>
        <span className="flex shrink-0 items-center gap-2">
          {supplier.status !== "active" && <StatusBadge status={supplier.status} />}
          <button
            type="button"
            onClick={onEdit}
            className="text-sm font-bold text-[#175c3a] hover:underline dark:text-green-300"
          >
            {t.common.edit}
          </button>
        </span>
      </div>
      {supplier.brandAuthorizations.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label={t.pages.purchases.brandsLabel}>
          {supplier.brandAuthorizations.map((auth) => (
            <li
              key={auth.brand}
              className="rounded-full bg-[#175c3a]/10 px-2.5 py-1 text-[11px] font-bold text-[#175c3a] capitalize dark:bg-green-400/10 dark:text-green-300"
            >
              {auth.brand}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-sm tabular-nums">
        {lang === "bn" ? t.pages.purchases.supplierDueLabel : "কেনার বাকি / Purchase due"}:{" "}
        {duePoisha === undefined ? (
          <span className="text-muted-foreground">{t.common.loading}</span>
        ) : duePoisha === null ? (
          <span className="text-muted-foreground">—</span>
        ) : (
          <strong className={duePoisha > 0 ? "text-[#b3271e] dark:text-red-300" : ""}>
            {formatTaka(duePoisha, lang)}
          </strong>
        )}
      </p>
    </li>
  )
}

function PurchaseRow({
  purchase,
  index,
  supplierName,
  onChanged,
}: {
  purchase: Purchase
  index: number
  supplierName: string
  onChanged: () => Promise<void>
}) {
  const { lang, t } = useDashboardLanguage()
  const toast = useToast()
  const [open, setOpen] = React.useState(false)
  const [payments, setPayments] = React.useState<Awaited<ReturnType<typeof fetchPurchasePayments>> | null>(null)
  // Persisted payment key: retrying after an uncertain failure —
  // including a paid-now payment from a create form that closed —
  // reuses it (no double payment); editing amount/method mints a
  // new one. See persistedIdempotencyAttempt in lib/api.ts.

  React.useEffect(() => {
    if (!open || payments !== null) return
    const controller = new AbortController()
    fetchPurchasePayments(purchase._id, controller.signal)
      .then((rows) => {
        if (!controller.signal.aborted) setPayments(rows)
      })
      .catch(() => {
        if (!controller.signal.aborted) setPayments([])
      })
    return () => controller.abort()
  }, [open, payments, purchase._id])

  const submitPayment = async (amountPoisha: number, method: PaymentMethod) => {
    const attempt = persistedIdempotencyAttempt(
      JSON.stringify([purchase._id, amountPoisha, method]),
      "purpay"
    )
    try {
      await recordPurchasePayment(purchase._id, {
        amountPoisha,
        method,
        idempotencyKey: attempt.key,
      })
      clearPersistedIdempotencyAttempt("purpay", attempt.fingerprint, attempt.key)
      setPayments(null)
      await onChanged()
      toast.success(t.pages.purchases.paymentRecorded)
    } catch {
      toast.error(t.common.somethingWrong)
    }
  }

  return (
    <li className="ghd-rise" style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}>
      <div className={cn("rounded-2xl border border-border/70 bg-card p-4 sm:p-5", CARD_SHADOW)}>
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="w-full text-left">
          <span className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[15px] font-bold">
              {purchase.purchaseNumber || formatDate(purchase.purchasedAt, lang)}
              <span className="ml-2 text-sm font-medium text-muted-foreground">
                {/* Date once only: when there is no purchase number the
                    title IS the date, so the sub-line is just supplier. */}
                {purchase.purchaseNumber
                  ? `${formatDate(purchase.purchasedAt, lang)} · ${supplierName}`
                  : supplierName}
              </span>
            </span>
            <StatusBadge status={purchase.paymentStatus} />
          </span>
          <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums">
            <span>
              {t.common.total}: <strong>{formatTaka(purchase.totalAmountPoisha, lang)}</strong>
            </span>
            <span>
              {t.common.paid}: <strong>{formatTaka(purchase.amountPaidPoisha, lang)}</strong>
            </span>
            <span>
              {lang === "bn" ? t.common.due : "বাকি / Due"}:{" "}
              <strong>{formatTaka(purchase.amountDuePoisha, lang)}</strong>
            </span>
          </span>
        </button>

        {open && (
          <div className="mt-4 border-t border-dashed border-border pt-4">
            <h3 className="text-sm font-bold">{t.pages.purchases.paymentsTitle}</h3>
            {payments === null ? (
              <p className="mt-2 text-sm text-muted-foreground">{t.common.loading}</p>
            ) : payments.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">{t.pages.purchases.noPayments}</p>
            ) : (
              <ul className="mt-2 divide-y divide-border/70" role="list">
                {payments.map((payment) => (
                  <li key={payment._id} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span className="text-muted-foreground">
                      {formatDate(payment.paidAt ?? payment.createdAt, lang)} · {t.common.methods[payment.method]}
                    </span>
                    <span className="font-bold tabular-nums">{formatTaka(payment.amountPoisha, lang)}</span>
                  </li>
                ))}
              </ul>
            )}
            {purchase.amountDuePoisha > 0 && (
              <div className="mt-4">
                <p className="mb-2 text-[13px] font-semibold text-foreground/85">{t.pages.purchases.paySupplier}</p>
                <PaymentForm
                  maxPoisha={purchase.amountDuePoisha}
                  onSubmit={submitPayment}
                  submitLabel={t.common.recordPayment}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </li>
  )
}

interface PurchaseLine {
  productId: string
  qty: string
  costTaka: string
  sellTaka: string
}

function PurchaseForm({
  suppliers,
  products,
  pendingSupplierId,
  onPendingSupplierConsumed,
  onAddSupplier,
  onDone,
}: {
  suppliers: Supplier[]
  products: Awaited<ReturnType<typeof fetchProducts>>
  /** A supplier just created from this form — auto-select once it lands in the refreshed list. */
  pendingSupplierId: string | null
  onPendingSupplierConsumed: () => void
  onAddSupplier: () => void
  onDone: () => Promise<void>
}) {
  const { lang, t } = useDashboardLanguage()
  const toast = useToast()
  const activeProducts = products.filter((p) => p.status === "active")
  const [supplierId, setSupplierId] = React.useState("")

  React.useEffect(() => {
    if (!pendingSupplierId) return
    if (suppliers.some((s) => s._id === pendingSupplierId)) {
      setSupplierId(pendingSupplierId)
      onPendingSupplierConsumed()
    }
  }, [pendingSupplierId, suppliers, onPendingSupplierConsumed])
  const [number, setNumber] = React.useState("")
  const [date, setDate] = React.useState(todayInputValue())
  const [lines, setLines] = React.useState<PurchaseLine[]>([
    { productId: "", qty: "1", costTaka: "", sellTaka: "" },
  ])
  const [paidNow, setPaidNow] = React.useState("")
  const [method, setMethod] = React.useState<PaymentMethod>("cash")
  const [busy, setBusy] = React.useState(false)
  const [invalid, setInvalid] = React.useState(false)
  const purchaseKeyRef = React.useRef(newIdempotencyKey("purchase"))
  // Persisted key for the paid-now payment (see sales form): the
  // list-row retry reuses it after this form closes.

  const updateLine = (index: number, patch: Partial<PurchaseLine>) => {
    setLines((current) =>
      current.map((line, i) => {
        if (i !== index) return line
        const next = { ...line, ...patch }
        if (patch.productId !== undefined) {
          const product = activeProducts.find((p) => p._id === patch.productId)
          if (product) {
            next.costTaka = poishaToTakaInput(product.purchasePrice)
            next.sellTaka = poishaToTakaInput(product.sellingPrice)
          }
        }
        return next
      })
    )
  }

  const linePoisha = (line: PurchaseLine) => {
    const qty = Number(line.qty)
    const cost = takaToPoisha(line.costTaka)
    if (!Number.isSafeInteger(qty) || qty < 1 || cost === null) return 0
    return qty * cost
  }
  const totalPoisha = lines.reduce((sum, line) => sum + linePoisha(line), 0)
  const paidPoisha = paidNow.trim() === "" ? 0 : (takaToPoisha(paidNow) ?? -1)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const items = lines
      .filter((line) => line.productId)
      .map((line) => ({
        productId: line.productId,
        quantity: Number(line.qty),
        unitCostPoisha: takaToPoisha(line.costTaka) ?? -1,
        sellingPricePoisha: takaToPoisha(line.sellTaka) ?? -1,
      }))
    const valid =
      supplierId !== "" &&
      items.length > 0 &&
      items.every(
        (item) =>
          Number.isSafeInteger(item.quantity) &&
          item.quantity >= 1 &&
          item.unitCostPoisha >= 0 &&
          item.sellingPricePoisha >= 0
      ) &&
      paidPoisha >= 0 &&
      paidPoisha <= totalPoisha
    if (!valid) {
      setInvalid(true)
      return
    }
    setInvalid(false)
    setBusy(true)
    try {
      const purchase = await createPurchase({
        supplierId,
        purchaseNumber: number.trim() || undefined,
        purchasedAt: date || undefined,
        items,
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
          // Purchase posted; the payment can be recorded from the list.
          await onDone()
          toast.error(t.pages.sales.paymentFailedToast)
          return
        }
      }
      await onDone()
      toast.success(t.pages.purchases.createdToast)
    } catch {
      toast.error(t.common.somethingWrong)
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <Field label={t.pages.purchases.supplierLabel}>
          <select className={SELECT_CLASS} value={supplierId} onChange={(event) => setSupplierId(event.target.value)}>
            <option value="">{t.pages.purchases.supplierLabel}</option>
            {suppliers
              .filter((s) => s.status === "active")
              .map((supplier) => (
                <option key={supplier._id} value={supplier._id}>
                  {supplier.name}
                </option>
              ))}
          </select>
        </Field>
        {suppliers.length === 0 ? (
          <>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {t.pages.purchases.noSupplierYetHint}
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
      <div className="grid grid-cols-2 gap-3">
        <Field label={t.pages.purchases.numberLabel}>
          <input className={INPUT_CLASS} value={number} onChange={(event) => setNumber(event.target.value)} />
        </Field>
        <Field label={t.pages.purchases.dateLabel}>
          <input type="date" className={INPUT_CLASS} value={date} onChange={(event) => setDate(event.target.value)} />
        </Field>
      </div>

      <fieldset>
        <legend className="mb-2 text-[13px] font-semibold text-foreground/85">{t.pages.purchases.itemsLabel}</legend>
        <div className="space-y-3">
          {lines.map((line, index) => (
            <div key={index} className="rounded-2xl border border-border/70 p-3.5">
              <div className="flex items-center gap-2">
                <select
                  className={SELECT_CLASS}
                  value={line.productId}
                  onChange={(event) => updateLine(index, { productId: event.target.value })}
                  aria-label={t.pages.sales.productLabel}
                >
                  <option value="">{t.pages.sales.productLabel}</option>
                  {activeProducts.map((product) => (
                    <option key={product._id} value={product._id}>
                      {productLabel(product)}
                    </option>
                  ))}
                </select>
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
              <div className="mt-3 grid grid-cols-3 gap-2.5">
                <Field label={t.pages.sales.qtyLabel}>
                  <input className={INPUT_CLASS} inputMode="numeric" value={line.qty} onChange={(event) => updateLine(index, { qty: event.target.value })} />
                </Field>
                <Field label={t.pages.purchases.costLabel}>
                  <input className={INPUT_CLASS} inputMode="decimal" value={line.costTaka} onChange={(event) => updateLine(index, { costTaka: event.target.value })} />
                </Field>
                <Field label={t.pages.purchases.sellLabel}>
                  <input className={INPUT_CLASS} inputMode="decimal" value={line.sellTaka} onChange={(event) => updateLine(index, { sellTaka: event.target.value })} />
                </Field>
              </div>
              {linePoisha(line) > 0 && (
                <p className="mt-2 text-right text-sm font-bold tabular-nums">{formatTaka(linePoisha(line), lang)}</p>
              )}
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setLines((current) => [...current, { productId: "", qty: "1", costTaka: "", sellTaka: "" }])}
          className="mt-3 text-sm font-bold text-[#175c3a] hover:underline dark:text-green-300"
        >
          + {t.pages.sales.addLine}
        </button>
      </fieldset>

      <div className="flex items-baseline justify-between border-t border-dashed border-border pt-3">
        <span className="text-sm font-bold">{t.common.total}</span>
        <span className="text-xl font-black tabular-nums">{formatTaka(totalPoisha, lang)}</span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label={t.pages.sales.paidNowLabel} hint={t.pages.purchases.paidNowHint}>
          <input className={INPUT_CLASS} inputMode="decimal" value={paidNow} onChange={(event) => setPaidNow(event.target.value)} placeholder="0" />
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
      </div>

      {invalid && <p className="text-sm font-semibold text-[#b3271e] dark:text-red-300">{t.common.somethingWrong}</p>}
      <button type="submit" disabled={busy} className={cn(BTN_PRIMARY, "w-full")}>
        {busy ? t.common.saving : t.common.save}
      </button>
    </form>
  )
}
