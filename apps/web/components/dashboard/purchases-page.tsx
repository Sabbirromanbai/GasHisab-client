"use client"

import * as React from "react"
import { Plus, Trash2, Truck } from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"
import {
  createPurchase,
  createSupplier,
  fetchBrands,
  fetchProducts,
  fetchPurchasePayments,
  fetchPurchases,
  fetchSupplierBalance,
  fetchSuppliers,
  formatTaka,
  newIdempotencyKey,
  PAYMENT_METHODS,
  poishaToTakaInput,
  recordPurchasePayment,
  takaToPoisha,
  updateSupplier,
  type CatalogBrand,
  type PaymentMethod,
  type Purchase,
  type Supplier,
} from "@/lib/api"
import { useToast } from "@/components/toast"
import { useDashboardLanguage } from "./language"
import {
  BTN_PRIMARY,
  CARD_SHADOW,
  EmptyState,
  ErrorState,
  Field,
  INPUT_CLASS,
  PageHeader,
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
 * section shows each supplier's purchase-stream due from
 * GET /api/suppliers/:id/balance.
 */
export function PurchasesPage() {
  const { t } = useDashboardLanguage()
  const [purchaseFormOpen, setPurchaseFormOpen] = React.useState(false)
  const [supplierSheet, setSupplierSheet] = React.useState<
    { mode: "create" } | { mode: "edit"; supplier: Supplier } | null
  >(null)
  const [balances, setBalances] = React.useState<Record<string, number | null>>({})

  const { data, error, loading, reload } = useApiData(
    async (signal) => {
      // Purchases are primary: their failure is the page error state.
      // Suppliers/products/brands feed the forms and labels, so a
      // failure there degrades to a partial notice over the purchases
      // that DID load — never a dead page for one broken fetch.
      const [purchasesResult, suppliersResult, productsResult, brandsResult] =
        await Promise.allSettled([
          fetchPurchases({ signal }),
          fetchSuppliers({ signal }),
          fetchProducts(signal),
          fetchBrands(signal),
        ])
      if (purchasesResult.status === "rejected") throw purchasesResult.reason
      return {
        purchases: purchasesResult.value,
        suppliers: suppliersResult.status === "fulfilled" ? suppliersResult.value.suppliers : [],
        products: productsResult.status === "fulfilled" ? productsResult.value : [],
        brands: brandsResult.status === "fulfilled" ? brandsResult.value : [],
        partial:
          suppliersResult.status === "rejected" ||
          productsResult.status === "rejected" ||
          brandsResult.status === "rejected",
      }
    },
    []
  )

  const suppliers = data?.suppliers
  React.useEffect(() => {
    if (!suppliers || suppliers.length === 0) return
    const controller = new AbortController()
    Promise.allSettled(suppliers.map((s) => fetchSupplierBalance(s._id, controller.signal))).then(
      (results) => {
        if (controller.signal.aborted) return
        const next: Record<string, number | null> = {}
        suppliers.forEach((s, i) => {
          const result = results[i]
          next[s._id] = result?.status === "fulfilled" ? result.value.purchase.outstandingDuePoisha : null
        })
        setBalances(next)
      }
    )
    return () => controller.abort()
  }, [suppliers])

  const supplierName = React.useCallback(
    (id: string) => data?.suppliers.find((s) => s._id === id)?.name ?? "—",
    [data]
  )

  return (
    <div className="space-y-8">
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
            onClick={() => setSupplierSheet({ mode: "create" })}
            className="text-sm font-bold text-[#175c3a] hover:underline dark:text-green-300"
          >
            + {t.pages.purchases.addSupplier}
          </button>
        </div>
        {loading && <SkeletonRows rows={2} />}
        {data && data.suppliers.length === 0 && (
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
                duePoisha={balances[supplier._id]}
                onEdit={() => setSupplierSheet({ mode: "edit", supplier })}
              />
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-4">
        {error && <ErrorState onRetry={reload} />}
        {data && data.purchases.length === 0 && (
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
                onChanged={reload}
              />
            ))}
          </ul>
        )}
      </section>

      {data && (
        <Sheet open={purchaseFormOpen} title={t.pages.purchases.formTitle} onClose={() => setPurchaseFormOpen(false)}>
          <PurchaseForm
            suppliers={data.suppliers}
            products={data.products}
            onDone={() => {
              setPurchaseFormOpen(false)
              reload()
            }}
          />
        </Sheet>
      )}
      <Sheet
        open={supplierSheet !== null}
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
            onDone={() => {
              setSupplierSheet(null)
              reload()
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
        {t.pages.purchases.supplierDueLabel}:{" "}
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

/**
 * Supplier create/edit. The refill brands are a multi-select of the
 * catalog brands (shared + own) — each ticked brand is saved as a
 * `brandAuthorizations` entry carrying BOTH the legacy brand-code
 * string and the catalog brandId, the two keys the refill service
 * matches on. Authorizations that predate the catalog (no matching
 * brand entry) are preserved untouched so an edit never silently
 * drops a plant's refill permission.
 */
function SupplierForm({
  brands,
  supplier,
  onDone,
}: {
  brands: CatalogBrand[]
  supplier?: Supplier
  onDone: () => void
}) {
  const { t } = useDashboardLanguage()
  const toast = useToast()
  const [name, setName] = React.useState(supplier?.name ?? "")
  const [phone, setPhone] = React.useState(supplier?.mobile || supplier?.contact?.phone || "")
  const [email, setEmail] = React.useState(supplier?.contact?.email ?? "")
  const [address, setAddress] = React.useState(supplier?.address ?? "")
  const [selectedBrandIds, setSelectedBrandIds] = React.useState<Set<string>>(() => {
    const ids = new Set<string>()
    for (const auth of supplier?.brandAuthorizations ?? []) {
      const match = brands.find(
        (b) => (auth.brandId && b._id === auth.brandId) || b.code === auth.brand
      )
      if (match) ids.add(match._id)
    }
    return ids
  })
  const [busy, setBusy] = React.useState(false)
  const [nameError, setNameError] = React.useState(false)

  const toggleBrand = (brandId: string) => {
    setSelectedBrandIds((current) => {
      const next = new Set(current)
      if (next.has(brandId)) next.delete(brandId)
      else next.add(brandId)
      return next
    })
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!name.trim()) {
      setNameError(true)
      return
    }
    setBusy(true)
    try {
      const chosen = brands.filter((b) => selectedBrandIds.has(b._id))
      // Keep authorizations with no catalog counterpart (legacy strings).
      const preserved = (supplier?.brandAuthorizations ?? [])
        .filter((auth) => !brands.some((b) => b._id === auth.brandId || b.code === auth.brand))
        .map((auth) => ({
          brand: auth.brand,
          ...(auth.brandId ? { brandId: auth.brandId } : {}),
          status: (auth.status === "inactive" ? "inactive" : "active") as "active" | "inactive",
        }))
      const brandAuthorizations = [
        ...preserved,
        ...chosen
          .filter((b) => !preserved.some((p) => p.brand === b.code))
          .map((b) => ({ brand: b.code, brandId: b._id, status: "active" as const })),
      ]
      const payload = {
        name: name.trim(),
        mobile: phone.trim() || undefined,
        email: email.trim() || undefined,
        address: address.trim() || undefined,
        brandAuthorizations,
      }
      if (supplier) {
        await updateSupplier(supplier._id, payload)
        toast.success(t.pages.purchases.supplierUpdated)
      } else {
        await createSupplier(payload)
        toast.success(t.pages.purchases.supplierAdded)
      }
      onDone()
    } catch {
      toast.error(t.common.somethingWrong)
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label={t.common.name}>
        <input className={INPUT_CLASS} value={name} onChange={(event) => setName(event.target.value)} aria-invalid={nameError} autoFocus />
        {nameError && (
          <span className="mt-1 block text-xs font-semibold text-[#b3271e] dark:text-red-300">{t.common.required}</span>
        )}
      </Field>
      <Field label={t.common.phone}>
        <input className={INPUT_CLASS} value={phone} onChange={(event) => setPhone(event.target.value)} inputMode="tel" />
      </Field>
      <Field label={t.common.email}>
        <input className={INPUT_CLASS} value={email} onChange={(event) => setEmail(event.target.value)} inputMode="email" />
      </Field>
      <Field label={t.common.address}>
        <input className={INPUT_CLASS} value={address} onChange={(event) => setAddress(event.target.value)} />
      </Field>
      <Field label={t.pages.purchases.brandsLabel} hint={brands.length > 0 ? t.pages.purchases.brandsHint : undefined}>
        {brands.length === 0 ? (
          <p className="rounded-xl bg-muted/50 px-3.5 py-3 text-sm leading-relaxed text-muted-foreground dark:bg-white/[0.04]">
            {t.pages.purchases.brandsEmpty}
          </p>
        ) : (
          <span className="flex flex-wrap gap-2">
            {brands
              .filter((b) => b.status === "active")
              .map((brand) => {
                const selected = selectedBrandIds.has(brand._id)
                return (
                  <button
                    key={brand._id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleBrand(brand._id)}
                    className={cn(
                      "rounded-full px-3.5 py-2 text-sm font-bold ring-1 ring-inset transition-all duration-200 focus-visible:outline-2 focus-visible:outline-ring",
                      selected
                        ? "bg-[#175c3a] text-white ring-[#175c3a] dark:bg-green-700 dark:ring-green-700"
                        : "bg-card text-muted-foreground ring-border hover:bg-accent hover:text-foreground"
                    )}
                  >
                    {brand.nameEn}
                  </button>
                )
              })}
          </span>
        )}
      </Field>
      <button type="submit" disabled={busy} className={cn(BTN_PRIMARY, "w-full")}>
        {busy ? t.common.saving : t.common.save}
      </button>
    </form>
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
  onChanged: () => void
}) {
  const { lang, t } = useDashboardLanguage()
  const toast = useToast()
  const [open, setOpen] = React.useState(false)
  const [payments, setPayments] = React.useState<Awaited<ReturnType<typeof fetchPurchasePayments>> | null>(null)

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
    try {
      await recordPurchasePayment(purchase._id, {
        amountPoisha,
        method,
        idempotencyKey: newIdempotencyKey("purpay"),
      })
      toast.success(t.pages.purchases.paymentRecorded)
      setPayments(null)
      onChanged()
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
                {formatDate(purchase.purchasedAt, lang)} · {supplierName}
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
              {t.common.due}: <strong>{formatTaka(purchase.amountDuePoisha, lang)}</strong>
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
  onDone,
}: {
  suppliers: Supplier[]
  products: Awaited<ReturnType<typeof fetchProducts>>
  onDone: () => void
}) {
  const { lang, t } = useDashboardLanguage()
  const toast = useToast()
  const activeProducts = products.filter((p) => p.status === "active")
  const [supplierId, setSupplierId] = React.useState("")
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
        try {
          await recordPurchasePayment(purchase._id, {
            amountPoisha: paidPoisha,
            method,
            idempotencyKey: newIdempotencyKey("purpay"),
          })
        } catch {
          // Purchase posted; the payment can be recorded from the list.
          toast.error(t.pages.sales.paymentFailedToast)
          onDone()
          return
        }
      }
      toast.success(t.pages.purchases.createdToast)
      onDone()
    } catch {
      toast.error(t.common.somethingWrong)
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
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
        <Field label={t.pages.sales.paidNowLabel} hint={t.pages.sales.paidNowHint}>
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
