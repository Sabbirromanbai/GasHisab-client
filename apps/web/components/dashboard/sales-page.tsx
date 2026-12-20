"use client"

import * as React from "react"
import Link from "next/link"
import { MessageCircle, Package, Plus, Printer, Receipt, Search, ShoppingCart, Trash2, Wrench } from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"
import {
  ApiError,
  createSale,
  fetchBusinesses,
  fetchCurrentStockAll,
  fetchCustomers,
  fetchProducts,
  fetchSalePayments,
  fetchSales,
  formatCount,
  formatTaka,
  clearPersistedIdempotencyAttempt,
  newIdempotencyKey,
  persistedIdempotencyAttempt,
  PAYMENT_METHODS,
  poishaToTakaInput,
  recordSalePayment,
  takaToPoisha,
  type PaymentMethod,
  type Sale,
  type SaleLineSource,
  type StockRow,
} from "@/lib/api"
import { useToast } from "@/components/toast"
import { useDashboardLanguage } from "./language"
import { useBusinessRole } from "./business-role"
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
  PaymentForm,
  SELECT_CLASS,
  Sheet,
  SkeletonRows,
  StatusBadge,
  formatDate,
  productLabel,
  saleItemLabel,
  todayInputValue,
  useApiData,
} from "./ui-bits"

/**
 * Sales — cylinder sales at the dealer's own prices. Each line picks
 * its stock source: "new" draws the new-cylinder bucket, "refill" is
 * the everyday exchange sale and draws the refilled-full bucket. A
 * sale is created unpaid by the backend, so "paid now" is a second,
 * immediate POST /api/sales/:id/payments; each line can carry
 * returnedEmptyQty (খালি ফেরত) — empties of that line's own product,
 * credited to empty stock by the backend's exchange rule.
 */
export function SalesPage() {
  const { lang, t } = useDashboardLanguage()
  const { isStaff } = useBusinessRole()
  const [search, setSearch] = React.useState("")
  const [dueOnly, setDueOnly] = React.useState(false)
  const [refreshing, setRefreshing] = React.useState(false)
  const [formOpen, setFormOpen] = React.useState(false)
  const [receiptSale, setReceiptSale] = React.useState<Sale | null>(null)
  const [businessName, setBusinessName] = React.useState("")

  // The receipt carries the shop's own name — fetched once, quietly;
  // a failure just leaves the receipt without the header name.
  React.useEffect(() => {
    const controller = new AbortController()
    fetchBusinesses(controller.signal)
      .then((businesses) => {
        if (!controller.signal.aborted) setBusinessName(businesses[0]?.name ?? "")
      })
      .catch(() => {})
    return () => controller.abort()
  }, [])

  const { data, error, loading, reload: reloadRaw } = useApiData(
    async (signal) => {
      // The sales list is primary: its failure is the page error state.
      // Customers/products only feed the sale form, so a failure there
      // degrades to a partial notice over the sales that DID load —
      // never a dead page for one broken supporting fetch.
      const [salesResult, customersResult, productsResult, stockResult] =
        await Promise.allSettled([
          fetchSales({ signal }),
          fetchCustomers({ limit: 100, signal }),
          fetchProducts(signal),
          // Bucket counts (newQty / fullQty) feed the sale form's
          // per-line availability hint — every stock page, so products
          // past the first 100 rows still show true availability.
          fetchCurrentStockAll(signal),
        ])
      if (salesResult.status === "rejected") throw salesResult.reason
      return {
        sales: salesResult.value,
        customers: customersResult.status === "fulfilled" ? customersResult.value.customers : [],
        customersTotal:
          customersResult.status === "fulfilled"
            ? customersResult.value.total
            : 0,
        products: productsResult.status === "fulfilled" ? productsResult.value : [],
        stockRows: stockResult.status === "fulfilled" ? stockResult.value.rows : [],
        stockKnown: stockResult.status === "fulfilled",
        partial:
          customersResult.status === "rejected" ||
          productsResult.status === "rejected" ||
          stockResult.status === "rejected",
      }
    },
    []
  )

  // useApiData keeps the previous list while refetching — after a sale
  // or payment the dealer saw stale figures for seconds. Show loading
  // (and never the empty state) until fresh data lands.
  React.useEffect(() => {
    if (data || error) setRefreshing(false)
  }, [data, error])
  const reload = React.useCallback(() => {
    setRefreshing(true)
    reloadRaw()
  }, [reloadRaw])

  // Name on the sale row itself wins (server sends customerName);
  // the first-100 customers map is only the fallback for older rows.
  const customerName = React.useCallback(
    (sale: Sale) => {
      const fromRow = sale.customerName?.trim()
      if (fromRow) return fromRow
      if (!sale.customerId) return null
      return data?.customers.find((c) => c._id === sale.customerId)?.name ?? null
    },
    [data]
  )

  const visibleSales = React.useMemo(() => {
    const query = search.trim().toLowerCase()
    return (data?.sales ?? []).filter((sale) => {
      if (dueOnly && sale.dueAmount <= 0) return false
      if (!query) return true
      const name = (customerName(sale) ?? "").toLowerCase()
      return name.includes(query) || sale.invoiceNumber.toLowerCase().includes(query)
    })
  }, [data, search, dueOnly, customerName])
  const filtering = search.trim() !== "" || dueOnly

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.pages.sales.heading}
        sub={t.pages.sales.sub}
        action={
          <button type="button" onClick={() => setFormOpen(true)} className={BTN_PRIMARY}>
            <Plus className="size-4" aria-hidden="true" />
            {t.pages.sales.newButton}
          </button>
        }
      />

      {data && data.sales.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              className={cn(INPUT_CLASS, "pl-10")}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="কাস্টমার বা ইনভয়েস খুঁজুন (Search customer / invoice)"
              aria-label="কাস্টমার বা ইনভয়েস খুঁজুন (Search customer / invoice)"
            />
          </div>
          <button
            type="button"
            aria-pressed={dueOnly}
            onClick={() => setDueOnly((v) => !v)}
            className={cn(
              "min-h-11 shrink-0 rounded-full px-4 py-2 text-sm font-bold ring-1 ring-inset transition-all",
              dueOnly
                ? "bg-[#b3271e] text-white ring-[#b3271e]"
                : "bg-card text-foreground ring-border hover:bg-accent"
            )}
          >
            শুধু বাকি (Due only)
          </button>
        </div>
      )}

      {(loading || refreshing) && <SkeletonRows rows={2} />}
      {error && <ErrorState onRetry={reload} />}
      {data && data.partial && <PartialNotice onRetry={reload} />}
      {data && data.sales.length === 0 && data.products.length === 0 && !refreshing && (
        <EmptyState
          icon={Package}
          title={t.pages.sales.noProductsTitle}
          body={t.pages.sales.noProductsBody}
          action={
            // Products is owner-only — staff never get a button that
            // would bounce them off the route guard.
            isStaff ? undefined : (
              <Link href="/dashboard/products" className={BTN_PRIMARY}>
                {t.pages.sales.setupProductsButton}
              </Link>
            )
          }
        />
      )}
      {data && data.sales.length === 0 && data.products.length > 0 && !refreshing && (
        <EmptyState
          icon={ShoppingCart}
          title={t.pages.sales.emptyTitle}
          body={t.pages.sales.emptyBody}
          action={
            <button type="button" onClick={() => setFormOpen(true)} className={BTN_PRIMARY}>
              <Plus className="size-4" aria-hidden="true" />
              {t.pages.sales.newButton}
            </button>
          }
        />
      )}

      {data && data.sales.length > 0 && visibleSales.length === 0 && !refreshing && (
        <p className="rounded-2xl bg-muted/50 px-4 py-3 text-sm text-muted-foreground dark:bg-white/[0.04]">
          {dueOnly && search.trim() === ""
            ? "বাকি আছে এমন বিক্রি নেই। (No sales with due.)"
            : "এই খোঁজে কোনো বিক্রি পাওয়া যায়নি। (No matching sale.)"}
        </p>
      )}
      {data && visibleSales.length > 0 && (
        <>
          <p className="text-sm font-semibold text-muted-foreground">
            {lang === "bn"
              ? `${formatCount(visibleSales.length, lang)}টি বিক্রি`
              : visibleSales.length === 1
                ? "1 sale"
                : `${formatCount(visibleSales.length, lang)} sales`}
            {filtering ? " · ফিল্টার করা (filtered)" : ""}
          </p>
          <ul
            className={cn("space-y-3", refreshing && "pointer-events-none opacity-60")}
            role="list"
            aria-busy={refreshing}
          >
            {visibleSales.map((sale, i) => (
            <SaleRow
              key={sale._id}
              sale={sale}
              index={i}
              customerName={customerName(sale)}
              onChanged={reload}
              onReceipt={() => setReceiptSale(sale)}
              />
            ))}
          </ul>
        </>
      )}

      {data && (
        <Sheet open={formOpen} title={t.pages.sales.formTitle} onClose={() => setFormOpen(false)}>
          <SaleForm
            customers={data.customers}
            customersTotal={data.customersTotal}
            products={data.products}
            stockRows={data.stockRows}
            stockKnown={data.stockKnown}
            onDone={() => {
              setFormOpen(false)
              reload()
            }}
            onCreated={(sale) => setReceiptSale(sale)}
          />
        </Sheet>
      )}

      <Sheet
        open={receiptSale !== null}
        title={t.pages.sales.receiptTitle}
        onClose={() => setReceiptSale(null)}
      >
        {receiptSale && (
          <SaleReceipt
            sale={receiptSale}
            businessName={businessName}
            customerName={customerName(receiptSale)}
            customerPhone={
              receiptSale.customerPhone ??
              data?.customers.find((c) => c._id === receiptSale.customerId)?.mobile ??
              data?.customers.find((c) => c._id === receiptSale.customerId)?.phone ??
              null
            }
          />
        )}
      </Sheet>
    </div>
  )
}

/**
 * The sale receipt (মেমো): everything the customer needs — shop name,
 * invoice, items, total, paid, due — with two ways out: print it, or
 * send it to the customer on WhatsApp. While the receipt sheet is
 * open, a body class scopes the print CSS so Print prints ONLY the
 * receipt, never the whole page (the Reports page print is untouched
 * because the class is absent there).
 */
function SaleReceipt({
  sale,
  businessName,
  customerName,
  customerPhone,
}: {
  sale: Sale
  businessName: string
  customerName: string | null
  customerPhone: string | null
}) {
  const { lang, t } = useDashboardLanguage()
  const [payments, setPayments] = React.useState<
    Awaited<ReturnType<typeof fetchSalePayments>> | null
  >(null)

  React.useEffect(() => {
    document.body.classList.add("gh-print-receipt")
    return () => document.body.classList.remove("gh-print-receipt")
  }, [])

  // Payment method(s) live on the payment records, not the sale.
  React.useEffect(() => {
    const controller = new AbortController()
    fetchSalePayments(sale._id, controller.signal)
      .then((rows) => {
        if (!controller.signal.aborted) setPayments(rows)
      })
      .catch(() => {
        if (!controller.signal.aborted) setPayments([])
      })
    return () => controller.abort()
  }, [sale._id])

  const emptiesReturned = sale.items.reduce(
    (sum, item) => sum + (item.returnedEmptyQty ?? 0),
    0
  )
  const methodLabel =
    payments && payments.length > 0
      ? [...new Set(payments.map((payment) => t.common.methods[payment.method]))].join(", ")
      : null

  const digits = (customerPhone ?? "").replace(/\D/g, "")
  const intl = digits.startsWith("880")
    ? digits
    : digits.startsWith("0")
      ? `880${digits.slice(1)}`
      : digits
  const lines = [
    businessName || "GasHisab",
    `${t.pages.customers.invoice} ${sale.invoiceNumber} · ${formatDate(sale.saleDate, lang)}`,
    ...sale.items.map(
      (item) =>
        `${saleItemLabel(item)} ×${formatCount(item.quantity, lang)} — ${formatTaka(item.lineTotal, lang)}`
    ),
    ...(customerName ? [`কাস্টমার (Customer): ${customerName}`] : []),
    ...(customerPhone ? [`মোবাইল (Phone): ${customerPhone}`] : []),
    ...(emptiesReturned > 0
      ? [`খালি বোতল ফেরত (Empties returned): ${formatCount(emptiesReturned, lang)}টা`]
      : []),
    `${t.common.total}: ${formatTaka(sale.total, lang)}`,
    `${t.common.paid}: ${formatTaka(sale.paidAmount, lang)}${methodLabel ? ` (${methodLabel})` : ""}`,
    `বাকি (Due): ${formatTaka(sale.dueAmount, lang)}`,
    t.pages.sales.receiptThanks,
  ]
  const whatsappHref = intl
    ? `https://wa.me/${intl}?text=${encodeURIComponent(lines.join("\n"))}`
    : `https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`


  // Print: real browsers use window.print() with the print CSS (only
  // the slip). Inside the Android APK WebView window.print() silently
  // does nothing — there we render the slip to a PNG and open the
  // share sheet (or download), so the button always does something.
  const handlePrint = React.useCallback(async () => {
    const w = window as unknown as {
      Capacitor?: { isNativePlatform?: () => boolean }
    }
    const isNative =
      w.Capacitor?.isNativePlatform?.() === true ||
      /; wv\)/.test(navigator.userAgent)
    if (!isNative) {
      window.print()
      return
    }
    try {
      const scale = 2
      const width = 640
      const lineH = 34
      const pad = 36
      const canvas = document.createElement("canvas")
      canvas.width = width * scale
      canvas.height = (pad * 2 + lines.length * lineH + 20) * scale
      const ctx = canvas.getContext("2d")
      if (!ctx) throw new Error("no canvas")
      ctx.scale(scale, scale)
      ctx.fillStyle = "#ffffff"
      ctx.fillRect(0, 0, width, canvas.height / scale)
      ctx.fillStyle = "#000000"
      ctx.textBaseline = "top"
      lines.forEach((line, i) => {
        ctx.font = i === 0 ? "bold 30px sans-serif" : "24px sans-serif"
        ctx.textAlign = i === 0 ? "center" : "left"
        ctx.fillText(line, i === 0 ? width / 2 : pad, pad + i * lineH, width - pad * 2)
      })
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/png")
      )
      if (!blob) throw new Error("no blob")
      const file = new File([blob], `receipt-${sale.invoiceNumber}.png`, {
        type: "image/png",
      })
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: sale.invoiceNumber })
      } else {
        const url = URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = file.name
        a.click()
        setTimeout(() => URL.revokeObjectURL(url), 4000)
      }
    } catch {
      window.print()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sale.invoiceNumber, lines.join("\n")])

  return (
    <div className="space-y-4">
      <div id="gh-sale-receipt" className="rounded-xl border border-neutral-300 bg-white px-5 py-5 text-black shadow-sm">
        {businessName && (
          <p className="text-center text-[22px] leading-tight font-black tracking-tight">{businessName}</p>
        )}
        <p className="mt-0.5 text-center text-sm font-bold">বিক্রির রসিদ</p>
        <p className="mt-2 text-center text-[15px] font-semibold">
          {t.pages.customers.invoice} {sale.invoiceNumber} · {formatDate(sale.saleDate, lang)}
        </p>
        <p className="text-center text-[15px]">
          {customerName ?? t.common.walkIn}
          {customerPhone ? ` · ${customerPhone}` : ""}
        </p>
        <ul className="mt-4 space-y-3 border-t-2 border-dashed border-neutral-400 pt-4 text-base" role="list">
          {sale.items.map((item) => (
            <li key={item._id ?? `${item.kind}-${saleItemLabel(item)}`} className="flex items-baseline justify-between gap-3">
              <span>
                {saleItemLabel(item)} ×{formatCount(item.quantity, lang)}
                <span className="block text-sm text-neutral-600">
                  {formatTaka(item.unitPrice, lang)} · {t.pages.sales.receiptEach}
                  {item.returnedEmptyQty
                    ? ` · খালি বোতল ফেরত ${formatCount(item.returnedEmptyQty, lang)}টা`
                    : ""}
                </span>
              </span>
              <span className="text-lg font-black tabular-nums">{formatTaka(item.lineTotal, lang)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-4 space-y-1.5 border-t-2 border-dashed border-neutral-400 pt-4 text-base tabular-nums">
          <div className="flex justify-between">
            <dt>{t.pages.sales.itemsLabel}</dt>
            <dd>{formatTaka(sale.subtotal, lang)}</dd>
          </div>
          {sale.discount > 0 && (
            <div className="flex justify-between">
              <dt>{t.pages.sales.discountLabel}</dt>
              <dd>−{formatTaka(sale.discount, lang)}</dd>
            </div>
          )}
          <div className="flex justify-between border-t border-neutral-300 pt-2 text-xl font-black">
            <dt>{t.common.total}</dt>
            <dd>{formatTaka(sale.total, lang)}</dd>
          </div>
          {emptiesReturned > 0 && (
            <div className="flex justify-between">
              <dt>খালি বোতল ফেরত (Empties)</dt>
              <dd>{formatCount(emptiesReturned, lang)}টা</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt>
              {t.common.paid}
              {methodLabel ? ` · ${methodLabel}` : ""}
            </dt>
            <dd>{formatTaka(sale.paidAmount, lang)}</dd>
          </div>
          <div className="flex justify-between text-lg font-black">
            <dt>বাকি (Due)</dt>
            <dd>{formatTaka(sale.dueAmount, lang)}</dd>
          </div>
        </dl>
        <p className="mt-3 border-t-2 border-dashed border-neutral-400 pt-3 text-center text-base font-black">
          {sale.dueAmount > 0
            ? `বাকি আছে: ${formatTaka(sale.dueAmount, lang)}`
            : "পরিশোধিত ✓"}
        </p>
        <p className="mt-2 text-center text-sm">{t.pages.sales.receiptThanks}</p>
        <p className="text-center text-xs text-neutral-500">GasHisab দিয়ে তৈরি</p>
      </div>
      <div className="flex gap-2">
        <a
          href={whatsappHref}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-[#25d366] px-4 text-sm font-bold text-[#0b3d20] shadow-sm transition-transform hover:-translate-y-0.5"
        >
          <MessageCircle className="size-4" aria-hidden="true" />
          {t.pages.sales.receiptShare}
        </a>
        <button
          type="button"
          onClick={handlePrint}
          className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-bold shadow-sm transition-transform hover:-translate-y-0.5"
        >
          <Printer className="size-4" aria-hidden="true" />
          {t.pages.sales.receiptPrint}
        </button>
      </div>
    </div>
  )
}

function SaleRow({
  sale,
  index,
  customerName,
  onChanged,
  onReceipt,
}: {
  sale: Sale
  index: number
  customerName: string | null
  onChanged: () => void
  onReceipt: () => void
}) {
  const { lang, t } = useDashboardLanguage()
  const toast = useToast()
  const [open, setOpen] = React.useState(false)
  const [payments, setPayments] = React.useState<Awaited<ReturnType<typeof fetchSalePayments>> | null>(null)
  // Persisted payment key: retrying after an uncertain failure —
  // including a paid-now payment from the create form that closed —
  // reuses it (no double payment); editing amount/method mints a
  // new one. See persistedIdempotencyAttempt in lib/api.ts.

  React.useEffect(() => {
    if (!open || payments !== null) return
    const controller = new AbortController()
    fetchSalePayments(sale._id, controller.signal)
      .then((rows) => {
        if (!controller.signal.aborted) setPayments(rows)
      })
      .catch(() => {
        if (!controller.signal.aborted) setPayments([])
      })
    return () => controller.abort()
  }, [open, payments, sale._id])

  const submitPayment = async (amountPoisha: number, method: PaymentMethod) => {
    const attempt = persistedIdempotencyAttempt(
      JSON.stringify([sale._id, amountPoisha, method]),
      "salepay"
    )
    try {
      await recordSalePayment(sale._id, {
        amountPoisha,
        method,
        idempotencyKey: attempt.key,
      })
      clearPersistedIdempotencyAttempt("salepay", attempt.fingerprint, attempt.key)
      toast.success(t.pages.sales.paymentRecorded)
      setPayments(null)
      onChanged()
    } catch {
      toast.error(t.common.somethingWrong)
    }
  }

  const itemSummary = sale.items
    .map((item) => {
      let base = `${saleItemLabel(item)} ×${formatCount(item.quantity, lang)}`
      if (item.source === "refill") base = `${base} (${t.pages.sales.sources.refill})`
      return item.returnedEmptyQty ? `${base} (−${formatCount(item.returnedEmptyQty, lang)})` : base
    })
    .join(", ")

  return (
    <li className="ghd-rise" style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}>
      <div className={cn("rounded-2xl border border-border/70 bg-card p-4 sm:p-5", CARD_SHADOW)}>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="w-full text-left"
        >
          <span className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[15px] font-bold">
              {sale.invoiceNumber}
              <span className="ml-2 text-sm font-medium text-muted-foreground">
                {formatDate(sale.saleDate, lang)} · {customerName ?? t.common.walkIn}
              </span>
            </span>
            <StatusBadge status={sale.status} />
          </span>
          <span className="mt-1 block truncate text-sm text-muted-foreground">{itemSummary}</span>
          {sale.soldByName && (
            <span className="mt-1 block text-[13px] font-semibold text-muted-foreground">
              {t.staff.soldBy(sale.soldByName)}
            </span>
          )}
          <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums">
            <span>
              {t.common.total}: <strong>{formatTaka(sale.total, lang)}</strong>
            </span>
            <span>
              {t.common.paid}: <strong>{formatTaka(sale.paidAmount, lang)}</strong>
            </span>
            <span>
              বাকি (Due): <strong>{formatTaka(sale.dueAmount, lang)}</strong>
            </span>
          </span>
        </button>

        {open && (
          <div className="mt-4 border-t border-dashed border-border pt-4">
            <div className="mb-3 flex justify-end">
              <button type="button" onClick={onReceipt} className={BTN_GHOST}>
                <Receipt className="size-4" aria-hidden="true" />
                {t.pages.sales.receiptButton}
              </button>
            </div>
            <h3 className="text-sm font-bold">{t.pages.sales.paymentsTitle}</h3>
            {payments === null ? (
              <p className="mt-2 text-sm text-muted-foreground">{t.common.loading}</p>
            ) : payments.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">{t.pages.sales.noPayments}</p>
            ) : (
              <ul className="mt-2 divide-y divide-border/70" role="list">
                {payments.map((payment) => (
                  <li key={payment._id} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span className="text-muted-foreground">
                      {formatDate(payment.paidAt ?? payment.createdAt, lang)} · {t.common.methods[payment.method]}
                      {payment.receivedByName
                        ? ` · ${t.staff.receivedBy(payment.receivedByName)}`
                        : ""}
                    </span>
                    <span className="font-bold tabular-nums">{formatTaka(payment.amount, lang)}</span>
                  </li>
                ))}
              </ul>
            )}
            {sale.dueAmount > 0 && (
              <div className="mt-4">
                <p className="mb-2 text-[13px] font-semibold text-foreground/85">{t.pages.sales.collectDue}</p>
                <PaymentForm
                  maxPoisha={sale.dueAmount}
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

/**
 * Stock hint that always says WHICH pool and, at zero, WHY and what to
 * do — never a bare "In stock: 0" that leaves the dealer guessing.
 */
function stockHint(
  line: SaleLine,
  available: number,
  lang: "en" | "bn",
  accessory = false,
  isStaff = false
): string {
  const count = formatCount(available, lang)
  if (available > 0) {
    if (accessory) return `মজুদ আছে: ${count}টা (In stock)`
    const pool = line.source === "refill" ? "ভরা বোতল" : "নতুন বোতল"
    return `মজুদ আছে: ${count}টা (${pool} · In stock)`
  }
  if (isStaff) {
    // Purchases / refill / products are owner-only screens — the
    // salesman's next step is simply to tell the owner.
    return "স্টক নেই — মালিককে জানান। (Out of stock — please tell the owner.)"
  }
  if (accessory) {
    return "স্টক নেই — Products পেজ থেকে এই জিনিসের স্টক যোগ করুন। (Out of stock.)"
  }
  if (line.source === "refill") {
    return "স্টক নেই — ভরা বোতল মজুদে নেই। আগে Refill ফেরত আনুন বা কেনা থেকে স্টক আনুন, অথবা New বেছে দেখুন। (No refilled stock.)"
  }
  return "স্টক নেই — নতুন বোতল মজুদে নেই। আগে কেনা (Purchase) থেকে স্টক আনুন, অথবা Refill বেছে দেখুন। (No new stock.)"
}

interface SaleLine {
  productId: string
  qty: string
  priceTaka: string
  returnedQty: string
  source: SaleLineSource
}

function SaleForm({
  customers,
  customersTotal,
  products,
  stockRows,
  stockKnown,
  onDone,
  onCreated,
}: {
  customers: { _id: string; name: string; status?: string }[]
  customersTotal: number
  products: Awaited<ReturnType<typeof fetchProducts>>
  stockRows: StockRow[]
  stockKnown: boolean
  onDone: () => void
  onCreated?: (sale: Sale) => void
}) {
  const { lang, t } = useDashboardLanguage()
  const { isStaff } = useBusinessRole()
  const toast = useToast()
  const [productSearch, setProductSearch] = React.useState("")
  const activeProducts = products.filter((p) => p.status === "active")
  const productQuery = productSearch.trim().toLowerCase()
  const visibleProducts = productQuery
    ? activeProducts.filter(
        (p) =>
          productLabel(p, lang).toLowerCase().includes(productQuery) ||
          (p.nameEn ?? "").toLowerCase().includes(productQuery) ||
          (p.nameBn ?? "").includes(productSearch.trim()) ||
          (p.brand ?? "").toLowerCase().includes(productQuery)
      )
    : activeProducts
  // A line's already-picked product stays in its dropdown even when
  // the search text would filter it out.
  const lineProducts = (line: SaleLine) => {
    if (!line.productId || visibleProducts.some((p) => p._id === line.productId)) {
      return visibleProducts
    }
    const picked = activeProducts.find((p) => p._id === line.productId)
    return picked ? [picked, ...visibleProducts] : visibleProducts
  }
  const [customerId, setCustomerId] = React.useState("")
  // Customer picker: the initial list is the first 100; typing searches
  // the SERVER (debounced), so customers past 100 are always reachable.
  const [customerSearch, setCustomerSearch] = React.useState("")
  const [searchedCustomers, setSearchedCustomers] = React.useState<
    { _id: string; name: string; status?: string }[] | null
  >(null)
  const [searchedTotal, setSearchedTotal] = React.useState<number | null>(null)
  const [selectedCustomer, setSelectedCustomer] = React.useState<{
    _id: string
    name: string
  } | null>(null)
  React.useEffect(() => {
    const query = customerSearch.trim()
    if (!query) {
      setSearchedCustomers(null)
      setSearchedTotal(null)
      return
    }
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      fetchCustomers({ search: query, limit: 50, signal: controller.signal })
        .then((result) => {
          if (controller.signal.aborted) return
          setSearchedCustomers(result.customers)
          setSearchedTotal(result.total)
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setSearchedCustomers([])
            setSearchedTotal(0)
          }
        })
    }, 300)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [customerSearch])
  const customerOptions = React.useMemo(() => {
    const base = (searchedCustomers ?? customers).filter((c) => c.status !== "inactive")
    // Keep the picked customer selectable even when a new search
    // would filter them out of the option list.
    if (selectedCustomer && !base.some((c) => c._id === selectedCustomer._id)) {
      return [selectedCustomer, ...base]
    }
    return base
  }, [searchedCustomers, customers, selectedCustomer])
  const customerOptionsTotal = searchedTotal ?? customersTotal
  const [date, setDate] = React.useState(todayInputValue())
  const [lines, setLines] = React.useState<SaleLine[]>([
    { productId: "", qty: "1", priceTaka: "", returnedQty: "1", source: "refill" },
  ])
  const [paidNow, setPaidNow] = React.useState("")
  const [method, setMethod] = React.useState<PaymentMethod>("cash")
  const [note, setNote] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [invalid, setInvalid] = React.useState(false)
  const saleKeyRef = React.useRef(newIdempotencyKey("sale"))
  // Persisted key for the paid-now payment: if it fails after the
  // sale posted, this form closes — the list-row retry must reuse
  // the same key so a committed-but-lost payment replays instead
  // of double-recording.

  const stockByProduct = React.useMemo(
    () => new Map(stockRows.map((row) => [row.productId, row])),
    [stockRows]
  )

  /** Bucket availability for a line's chosen source; null = unknown (stock fetch failed). */
  const productOf = (line: SaleLine) => activeProducts.find((p) => p._id === line.productId)
  const isAccessory = (line: SaleLine) => productOf(line)?.kind === "accessory"

  const availableFor = (line: SaleLine): number | null => {
    if (!line.productId || !stockKnown) return null
    const row = stockByProduct.get(line.productId)
    if (!row) return 0
    if (isAccessory(line)) return row.accessoryQty ?? 0
    return line.source === "refill" ? row.fullQty : row.newQty
  }

  const updateLine = (index: number, patch: Partial<SaleLine>) => {
    setLines((current) =>
      current.map((line, i) => {
        if (i !== index) return line
        const next = { ...line, ...patch }
        if (patch.productId !== undefined) {
          const product = activeProducts.find((p) => p._id === patch.productId)
          if (product) next.priceTaka = poishaToTakaInput(product.sellingPrice)
          // Accessories are ordinary goods: no refill source, no empty return.
          if (product?.kind === "accessory") {
            next.source = "new"
            next.returnedQty = "0"
          } else if (product) {
            // Refill/exchange is the dealer's main sale — default to it
            // (empty back for every full one) whenever a cylinder is picked.
            next.source = "refill"
            const qty = Number(next.qty)
            if (Number.isSafeInteger(qty) && qty >= 0) next.returnedQty = String(qty)
          }
        }
        // Keep খালি ফেরত in step with qty on a refill line while the
        // dealer has not edited the return count away from qty.
        if (patch.qty !== undefined && next.source === "refill" && line.returnedQty === line.qty) {
          next.returnedQty = patch.qty
        }
        // An exchange sale hands an empty back for every full one —
        // prefill the return with the line quantity (still editable).
        if (patch.source === "refill") {
          const qty = Number(next.qty)
          if (Number.isSafeInteger(qty) && qty >= 0) next.returnedQty = String(qty)
        }
        return next
      })
    )
  }

  const linePoisha = (line: SaleLine) => {
    const qty = Number(line.qty)
    const price = takaToPoisha(line.priceTaka)
    if (!Number.isSafeInteger(qty) || qty < 1 || price === null) return 0
    return qty * price
  }
  const totalPoisha = lines.reduce((sum, line) => sum + linePoisha(line), 0)
  const paidPoisha = paidNow.trim() === "" ? 0 : (takaToPoisha(paidNow) ?? -1)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const items = lines
      .filter((line) => line.productId)
      .map((line) => {
        const qty = Number(line.qty)
        const returned = isAccessory(line) ? 0 : Number(line.returnedQty || "0")
        return {
          productId: line.productId,
          quantity: qty,
          unitSellingPricePoisha: takaToPoisha(line.priceTaka) ?? -1,
          ...(isAccessory(line) ? {} : { source: line.source }),
          ...(returned > 0 ? { returnedEmptyQty: returned } : {}),
          _qty: qty,
          _returned: returned,
        }
      })
    const valid =
      items.length > 0 &&
      items.every(
        (item) =>
          Number.isSafeInteger(item._qty) &&
          item._qty >= 1 &&
          item.unitSellingPricePoisha >= 0 &&
          Number.isSafeInteger(item._returned) &&
          item._returned >= 0 &&
          item._returned <= item._qty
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
      const sale = await createSale({
        customerId: customerId || undefined,
        // No invoice number from the dealer — the server generates it.
        saleDate: date || undefined,
        items: items.map(({ _qty, _returned, ...item }) => item),
        note: note.trim() || undefined,
        idempotencyKey: saleKeyRef.current,
      })
      let paidRecorded = 0
      if (paidPoisha > 0) {
        const attempt = persistedIdempotencyAttempt(
          JSON.stringify([sale._id, paidPoisha, method]),
          "salepay"
        )
        try {
          await recordSalePayment(sale._id, {
            amountPoisha: paidPoisha,
            method,
            idempotencyKey: attempt.key,
          })
          clearPersistedIdempotencyAttempt("salepay", attempt.fingerprint, attempt.key)
          paidRecorded = paidPoisha
          toast.success(t.pages.sales.createdPaidToast)
        } catch {
          toast.error(t.pages.sales.paymentFailedToast)
        }
      } else {
        toast.success(t.pages.sales.createdToast)
      }
      // The receipt opens right away with the figures as recorded —
      // the created sale object itself still shows paid 0 (payment is
      // a separate record), so the display copy carries the truth.
      onCreated?.({
        ...sale,
        // Keep খালি বোতল ফেরত on the receipt even if the create
        // response omits returnedEmptyQty on its items.
        items: sale.items.map((item, i) => ({
          ...item,
          returnedEmptyQty: item.returnedEmptyQty ?? items[i]?._returned ?? 0,
        })),
        paidAmount: paidRecorded,
        dueAmount: sale.total - paidRecorded,
      })
      onDone()
    } catch (error) {
      // Stock conflicts get their own words — the dealer needs to know
      // WHICH bucket ran out, not a generic failure.
      if (error instanceof ApiError && error.code === "INSUFFICIENT_ACCESSORY_STOCK") {
        toast.error(t.pages.sales.insufficientAccessory)
      } else if (error instanceof ApiError && error.code === "INSUFFICIENT_REFILL_CYLINDER") {
        toast.error(t.pages.sales.insufficientRefill)
      } else if (error instanceof ApiError && error.code === "INSUFFICIENT_NEW_CYLINDER") {
        toast.error(t.pages.sales.insufficientNew)
      } else {
        toast.error(t.common.somethingWrong)
      }
      setBusy(false)
    }
  }

  if (activeProducts.length === 0) {
    return (
      <div className="space-y-4">
        <p className="rounded-2xl bg-muted/50 px-4 py-3 text-sm leading-relaxed text-muted-foreground dark:bg-white/[0.04]">
          {t.pages.sales.noProductsFormNote}
        </p>
        {!isStaff && (
          <Link href="/dashboard/products" className={cn(BTN_PRIMARY, "w-full")}>
            {t.pages.sales.setupProductsButton}
          </Link>
        )}
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label={t.pages.sales.customerLabel}>
        <input
          className={cn(INPUT_CLASS, "mb-2")}
          value={customerSearch}
          onChange={(event) => setCustomerSearch(event.target.value)}
          placeholder={t.common.searchCustomerPlaceholder}
          aria-label={t.common.searchCustomerPlaceholder}
        />
        <select
          className={SELECT_CLASS}
          value={customerId}
          onChange={(event) => {
            setCustomerId(event.target.value)
            const picked = customerOptions.find((c) => c._id === event.target.value)
            setSelectedCustomer(picked ? { _id: picked._id, name: picked.name } : null)
          }}
        >
          <option value="">{t.common.walkIn}</option>
          {customerOptions.map((customer) => (
            <option key={customer._id} value={customer._id}>
              {customer.name}
            </option>
          ))}
        </select>
        {customerOptionsTotal > customerOptions.length && (
          <span className="mt-1 block text-xs text-muted-foreground">
            {t.common.typeToSearchMore(
              formatCount(customerOptions.length, lang),
              formatCount(customerOptionsTotal, lang)
            )}
          </span>
        )}
      </Field>
      <Field label={t.pages.sales.dateLabel}>
        <input type="date" className={INPUT_CLASS} value={date} onChange={(event) => setDate(event.target.value)} />
      </Field>

      <fieldset>
        <legend className="mb-2 text-[13px] font-semibold text-foreground/85">{t.pages.sales.itemsLabel}</legend>
        <input
          className={cn(INPUT_CLASS, "mb-3")}
          value={productSearch}
          onChange={(event) => setProductSearch(event.target.value)}
          placeholder={t.common.searchProductPlaceholder}
          aria-label={t.common.searchProductPlaceholder}
        />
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
                  <optgroup label={t.pages.sales.cylindersGroup}>
                    {lineProducts(line)
                      .filter((product) => product.kind !== "accessory")
                      .map((product) => (
                        <option key={product._id} value={product._id}>
                          {productLabel(product, lang)}
                        </option>
                      ))}
                  </optgroup>
                  {lineProducts(line).some((product) => product.kind === "accessory") && (
                    <optgroup label={t.pages.sales.accessoriesGroup}>
                      {lineProducts(line)
                        .filter((product) => product.kind === "accessory")
                        .map((product) => (
                          <option key={product._id} value={product._id}>
                            {productLabel(product, lang)}
                          </option>
                        ))}
                    </optgroup>
                  )}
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
              {isAccessory(line) ? (
                <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#e9a13b]/15 px-3 py-1.5 text-xs font-bold text-[#8a5a10] ring-1 ring-inset ring-[#e9a13b]/40 dark:bg-amber-400/10 dark:text-amber-300 dark:ring-amber-400/30">
                  <Wrench className="size-3.5" aria-hidden="true" />
                  {t.pages.sales.accessoryBadge}
                </p>
              ) : (
                <>
              <p className="mt-3 text-[13px] font-semibold text-foreground/85">
                {t.pages.sales.sourceLabel}
              </p>
              <div className="mt-1.5 grid grid-cols-2 gap-2" role="group" aria-label={t.pages.sales.sourceLabel}>
                {(["refill", "new"] as const).map((source) => (
                  <button
                    key={source}
                    type="button"
                    aria-pressed={line.source === source}
                    onClick={() => updateLine(index, { source })}
                    className={cn(
                      "rounded-xl px-3 py-2 text-sm font-bold ring-1 ring-inset transition-all duration-200 focus-visible:outline-2 focus-visible:outline-ring",
                      line.source === source
                        ? "bg-[#175c3a] text-white ring-[#175c3a] dark:bg-green-700 dark:ring-green-700"
                        : "bg-card text-muted-foreground ring-border hover:bg-accent hover:text-foreground"
                    )}
                  >
                    {source === "refill" ? "Refill (বদলি)" : "New (নতুন বোতল)"}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                Refill = খালি বোতল ফেরত দিয়ে ভরা নেওয়া; New = নতুন বোতলসহ কেনা।
              </p>
                </>
              )}
              <div className={cn("mt-3 grid gap-2.5", isAccessory(line) ? "grid-cols-2" : "grid-cols-3")}>
                <Field label={t.pages.sales.qtyLabel}>
                  <input
                    className={INPUT_CLASS}
                    inputMode="numeric"
                    value={line.qty}
                    onChange={(event) => updateLine(index, { qty: event.target.value })}
                  />
                </Field>
                <Field label={t.pages.sales.priceLabel}>
                  <input
                    className={INPUT_CLASS}
                    inputMode="decimal"
                    value={line.priceTaka}
                    onChange={(event) => updateLine(index, { priceTaka: event.target.value })}
                  />
                </Field>
                {!isAccessory(line) && (
                  <Field label="খালি বোতল ফেরত (Empties)">
                    <input
                      className={INPUT_CLASS}
                      inputMode="numeric"
                      value={line.returnedQty}
                      onChange={(event) => updateLine(index, { returnedQty: event.target.value })}
                    />
                  </Field>
                )}
              </div>
              {(availableFor(line) !== null || linePoisha(line) > 0) && (
                <div className="mt-2 flex items-baseline justify-between gap-3">
                  <span
                    className={cn(
                      "text-xs font-semibold",
                      availableFor(line) === 0
                        ? "text-[#b3271e] dark:text-red-300"
                        : "text-muted-foreground"
                    )}
                  >
                    {availableFor(line) !== null &&
                      stockHint(line, availableFor(line)!, lang, isAccessory(line), isStaff)}
                  </span>
                  {linePoisha(line) > 0 && (
                    <span className="text-sm font-bold tabular-nums">
                      {formatTaka(linePoisha(line), lang)}
                    </span>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() =>
            setLines((current) => [
              ...current,
              { productId: "", qty: "1", priceTaka: "", returnedQty: "1", source: "refill" as const },
            ])
          }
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
          <input
            className={INPUT_CLASS}
            inputMode="decimal"
            value={paidNow}
            onChange={(event) => setPaidNow(event.target.value)}
            placeholder="0"
          />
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

      <Field label={t.pages.sales.noteLabel}>
        <input className={INPUT_CLASS} value={note} onChange={(event) => setNote(event.target.value)} />
      </Field>

      {invalid && (
        <p className="text-sm font-semibold text-[#b3271e] dark:text-red-300">{t.common.somethingWrong}</p>
      )}
      <button type="submit" disabled={busy} className={cn(BTN_PRIMARY, "w-full")}>
        {busy ? t.common.saving : t.common.save}
      </button>
    </form>
  )
}
