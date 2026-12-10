"use client"

import * as React from "react"
import { BarChart3, ChevronRight, Download, Printer } from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"
import {
  fetchCustomerDue,
  fetchCustomerPayments,
  fetchCustomerSales,
  fetchCustomers,
  fetchPurchasePayments,
  fetchPurchases,
  fetchProducts,
  fetchRefillAccount,
  fetchReport,
  fetchSalePayments,
  fetchSupplierBalance,
  fetchSuppliers,
  formatCount,
  formatTaka,
  type Customer,
  type Expense,
  type Purchase,
  type Sale,
  type StockMovementRow,
  type StockRow,
  type Supplier,
} from "@/lib/api"
import { useToast } from "@/components/toast"
import { useDashboardLanguage } from "./language"
import {
  BTN_GHOST,
  CARD_SHADOW,
  EmptyState,
  ErrorState,
  Field,
  INPUT_CLASS,
  PageHeader,
  PartialNotice,
  Sheet,
  SkeletonRows,
  StatusBadge,
  formatDate,
  productLabel,
  saleItemLabel,
  todayInputValue,
  useApiData,
} from "./ui-bits"
import { Pager } from "./stock-page"

/**
 * Reports — the Step 9 report types, read exactly as the backend
 * computes them. Dated reports (purchases, sales, refills, expenses,
 * stock-movements) require a from/to range; the due and current-stock
 * reports are snapshots of now. CSV is generated client-side from the
 * rows on screen; Print uses the browser's own print.
 *
 * Every record row is a drill-down: tapping it (desktop table row or
 * the stacked mobile card) opens a detail Sheet with the ledger,
 * items and payments behind the totals. On phones the tables render
 * as stacked label:value cards instead — no horizontal scrolling, so
 * no money column is ever cut off.
 */

const REPORT_TYPES = [
  "purchases",
  "sales",
  "refills",
  "expenses",
  "customer-due",
  "supplier-due",
  "stock-movements",
  "current-stock",
] as const

type ReportType = (typeof REPORT_TYPES)[number]

const DATED: ReportType[] = ["purchases", "sales", "refills", "expenses", "stock-movements"]

/** Asia/Dhaka is a fixed UTC+6 (no DST). The report API treats from/to as
 * inclusive ISO instants, so a yyyy-mm-dd Dhaka calendar date maps to
 * [date 00:00 +06, date 23:59:59.999 +06] in UTC instants. */
const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

function dhakaDayStartIso(date: string): string {
  return new Date(Date.parse(`${date}T00:00:00.000Z`) - DHAKA_OFFSET_MS).toISOString()
}

function dhakaDayEndIso(date: string): string {
  return new Date(Date.parse(`${date}T00:00:00.000Z`) - DHAKA_OFFSET_MS + DAY_MS - 1).toISOString()
}

interface RefillReceiptRow {
  _id: string
  supplierId: string
  receivedAt: string
  items: { fullQty: number; rejectedQty: number; damagedQty: number; chargePoisha: number }[]
}

interface CustomerDueRow {
  customerId: string | null
  salesCount: number
  totalPoisha: number
  paidPoisha: number
  outstandingDuePoisha: number
}

interface SupplierDueRow {
  supplierId: string
  purchaseDuePoisha: number
  refillCreditPoisha: number
}

type AnyRow = Record<string, unknown>

/** What a tapped report row opens. Rows whose data is already fully on
 * screen (current-stock) — or an aggregate with no single record
 * behind it (walk-in customer due) — carry no target and stay inert. */
type DetailTarget =
  | { kind: "customer"; customerId: string }
  | { kind: "supplier"; supplierId: string }
  | { kind: "movement"; movement: StockMovementRow }
  | { kind: "purchase"; purchase: Purchase }
  | { kind: "sale"; sale: Sale }
  | { kind: "receipt"; receipt: RefillReceiptRow }
  | { kind: "expense"; expense: Expense }

interface ReportRowView {
  /** Card heading on mobile (one of the cells, or a composite). */
  title: string
  /** Index of the cell the title came from — skipped in card pairs. */
  titleCellIndex: number | null
  cells: string[]
  detail: DetailTarget | null
}

interface ReportView {
  headers: string[]
  rows: ReportRowView[]
}

export function ReportsPage() {
  const { lang, t } = useDashboardLanguage()
  const [type, setType] = React.useState<ReportType>("sales")
  const [from, setFrom] = React.useState(() => `${todayInputValue().slice(0, 8)}01`)
  const [to, setTo] = React.useState(todayInputValue())
  const [page, setPage] = React.useState(1)
  const [detail, setDetail] = React.useState<DetailTarget | null>(null)

  const isDated = DATED.includes(type)

  // Names are labels only — they must never kill the report. Each
  // lookup settles independently; a failure leaves that map empty
  // (cells fall back to "—") and raises the partial notice instead.
  const names = useApiData(
    async (signal) => {
      const [customersResult, suppliersResult, productsResult] = await Promise.allSettled([
        fetchCustomers({ limit: 100, signal }),
        fetchSuppliers({ signal }),
        fetchProducts(signal),
      ])
      const customers =
        customersResult.status === "fulfilled" ? customersResult.value.customers : []
      const suppliers =
        suppliersResult.status === "fulfilled" ? suppliersResult.value.suppliers : []
      return {
        customer: new Map(customers.map((c) => [c._id, c.name] as const)),
        supplier: new Map(suppliers.map((s) => [s._id, s.name] as const)),
        product: new Map(
          productsResult.status === "fulfilled"
            ? productsResult.value.map((p) => [p._id, productLabel(p)] as const)
            : []
        ),
        customerRecord: new Map(customers.map((c) => [c._id, c] as const)),
        supplierRecord: new Map(suppliers.map((s) => [s._id, s] as const)),
        partial:
          customersResult.status === "rejected" ||
          suppliersResult.status === "rejected" ||
          productsResult.status === "rejected",
      }
    },
    []
  )

  const report = useApiData(
    (signal) =>
      fetchReport<AnyRow, Record<string, number>>({
        type,
        // The backend treats from/to as inclusive ISO instants, so the
        // yyyy-mm-dd input values (Asia/Dhaka calendar dates) must be
        // converted to that day's Dhaka start/end instants — sending the
        // raw date strings would query [00:00 UTC, 00:00 UTC + 1ms) and
        // silently drop the whole "to" day plus 6 hours of the "from" day.
        from: isDated ? dhakaDayStartIso(from) : undefined,
        to: isDated ? dhakaDayEndIso(to) : undefined,
        page,
        limit: 50,
        signal,
      }),
    [type, from, to, page, isDated]
  )

  const pickType = (next: ReportType) => {
    setType(next)
    setPage(1)
    setDetail(null)
  }

  const view = report.data ? buildView(type, report.data.items, names.data, t, lang) : null

  // CSV export must carry the WHOLE report, not just the 50 rows on
  // screen: fetch every remaining page of the same report + range,
  // then build the CSV from the full item set. A failed page fetch
  // aborts the export with an honest error instead of silently
  // downloading a partial file dressed as the full report.
  const toast = useToast()
  const [exporting, setExporting] = React.useState(false)
  const downloadCsv = async () => {
    if (!report.data || !view || exporting) return
    setExporting(true)
    try {
      let allItems = report.data.items
      const totalPages = report.data.totalPages ?? 1
      if (report.data.page !== 1) {
        const first = await fetchReport<AnyRow, Record<string, number>>({
          type,
          from: isDated ? dhakaDayStartIso(from) : undefined,
          to: isDated ? dhakaDayEndIso(to) : undefined,
          page: 1,
          limit: 50,
        })
        allItems = first.items
      }
      for (let p = 2; p <= totalPages; p++) {
        const next = await fetchReport<AnyRow, Record<string, number>>({
          type,
          from: isDated ? dhakaDayStartIso(from) : undefined,
          to: isDated ? dhakaDayEndIso(to) : undefined,
          page: p,
          limit: 50,
        })
        allItems = [...allItems, ...next.items]
      }
      const fullView = buildView(type, allItems, names.data, t, lang)
      const csv = [fullView.headers, ...fullView.rows.map((row) => row.cells)]
        .map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(","))
        .join("\n")
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8" })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement("a")
      anchor.href = url
      anchor.download = `gashisab-${type}-${from}-to-${to}.csv`
      anchor.click()
      URL.revokeObjectURL(url)
    } catch {
      toast.error(t.common.somethingWrong)
    } finally {
      setExporting(false)
    }
  }

  const anyTappable = view?.rows.some((row) => row.detail !== null) ?? false

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.pages.reports.heading}
        sub={t.pages.reports.sub}
        action={
          <div className="flex gap-2">
            <button type="button" onClick={downloadCsv} disabled={!report.data || exporting} className={BTN_GHOST}>
              <Download className="size-4" aria-hidden="true" />
              {t.pages.reports.downloadCsv}
            </button>
            <button type="button" onClick={() => window.print()} className={BTN_GHOST}>
              <Printer className="size-4" aria-hidden="true" />
              {t.pages.reports.print}
            </button>
          </div>
        }
      />

      <div className="ghd-rise flex flex-wrap gap-2" role="tablist" aria-label={t.pages.reports.heading}>
        {REPORT_TYPES.map((reportType) => (
          <button
            key={reportType}
            role="tab"
            aria-selected={type === reportType}
            onClick={() => pickType(reportType)}
            className={cn(
              "rounded-full px-4 py-2 text-sm font-bold transition-all duration-200 focus-visible:outline-2 focus-visible:outline-ring",
              type === reportType
                ? "bg-[#175c3a] text-white shadow-[0_8px_20px_-8px_rgb(23_92_58/0.7)] dark:bg-green-700"
                : "border border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground"
            )}
          >
            {t.pages.reports.types[reportType]}
          </button>
        ))}
      </div>

      {isDated ? (
        <div className="ghd-rise flex flex-wrap items-end gap-3">
          <Field label={t.pages.reports.fromLabel}>
            <input
              type="date"
              className={INPUT_CLASS}
              value={from}
              onChange={(event) => {
                setFrom(event.target.value)
                setPage(1)
              }}
            />
          </Field>
          <Field label={t.pages.reports.toLabel}>
            <input
              type="date"
              className={INPUT_CLASS}
              value={to}
              onChange={(event) => {
                setTo(event.target.value)
                setPage(1)
              }}
            />
          </Field>
        </div>
      ) : (
        <p className="ghd-rise text-sm text-muted-foreground">{t.pages.reports.snapshotNote}</p>
      )}

      {names.data?.partial && <PartialNotice onRetry={names.reload} />}
      {report.loading && <SkeletonRows />}
      {report.error && <ErrorState onRetry={report.reload} />}
      {report.data && report.data.items.length === 0 && (
        <EmptyState icon={BarChart3} title={t.pages.reports.emptyReport} body="" />
      )}

      {report.data && view && report.data.items.length > 0 && (
        <div className="ghd-rise space-y-4">
          <TotalsBar type={type} totals={report.data.totals} total={report.data.total} />
          {anyTappable && (
            <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
              <ChevronRight className="size-3.5" aria-hidden="true" />
              {t.pages.reports.tapHint}
            </p>
          )}

          {/* Desktop / tablet: the table, rows tappable where a detail exists. */}
          <div
            className={cn(
              "hidden overflow-x-auto rounded-2xl border border-border/70 bg-card md:block",
              CARD_SHADOW
            )}
          >
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-left dark:bg-white/[0.03]">
                  {view.headers.map((header) => (
                    <th key={header} className="px-4 py-3 text-[11px] font-bold tracking-wide whitespace-nowrap text-muted-foreground uppercase">
                      {header}
                    </th>
                  ))}
                  {anyTappable && <th aria-hidden="true" className="w-10" />}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {view.rows.map((row, i) => (
                  <tr
                    key={i}
                    onClick={row.detail ? () => setDetail(row.detail) : undefined}
                    className={cn(
                      "transition-colors hover:bg-accent/50",
                      row.detail && "cursor-pointer active:bg-accent"
                    )}
                  >
                    {row.cells.map((cell, j) => (
                      <td
                        key={j}
                        className={cn(
                          "px-4 py-3 whitespace-nowrap",
                          j > 0 && "tabular-nums",
                          j === 0 && "font-semibold"
                        )}
                      >
                        {cell}
                      </td>
                    ))}
                    {anyTappable && (
                      <td className="pr-3">
                        {row.detail && (
                          <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Phones: one stacked card per record — every figure visible,
              nothing clipped, no horizontal scrolling. */}
          <div className="space-y-3 md:hidden">
            {view.rows.map((row, i) => (
              <ReportCard key={i} view={view} row={row} onOpen={setDetail} />
            ))}
          </div>

          <Pager page={report.data.page} totalPages={report.data.totalPages} onPage={setPage} />
        </div>
      )}

      <Sheet open={detail !== null} title={detail ? detailTitle(detail, names.data, t, lang) : ""} onClose={() => setDetail(null)}>
        {detail?.kind === "customer" && (
          <CustomerDueDetail
            key={`customer-${detail.customerId}`}
            customerId={detail.customerId}
            record={names.data?.customerRecord.get(detail.customerId)}
          />
        )}
        {detail?.kind === "supplier" && (
          <SupplierDueDetail
            key={`supplier-${detail.supplierId}`}
            supplierId={detail.supplierId}
            record={names.data?.supplierRecord.get(detail.supplierId)}
          />
        )}
        {detail?.kind === "movement" && (
          <MovementDetail
            key={`movement-${detail.movement._id}`}
            movement={detail.movement}
            productName={names.data?.product.get(detail.movement.productId) ?? "—"}
          />
        )}
        {detail?.kind === "purchase" && (
          <PurchaseDetail
            key={`purchase-${detail.purchase._id}`}
            purchase={detail.purchase}
            supplierName={names.data?.supplier.get(detail.purchase.supplierId) ?? "—"}
            productName={(id) => names.data?.product.get(id) ?? "—"}
          />
        )}
        {detail?.kind === "sale" && (
          <SaleDetail
            key={`sale-${detail.sale._id}`}
            sale={detail.sale}
            customerName={
              detail.sale.customerId ? (names.data?.customer.get(detail.sale.customerId) ?? null) : null
            }
          />
        )}
        {detail?.kind === "receipt" && (
          <ReceiptDetail
            key={`receipt-${detail.receipt._id}`}
            receipt={detail.receipt}
            supplierName={names.data?.supplier.get(detail.receipt.supplierId) ?? "—"}
          />
        )}
        {detail?.kind === "expense" && (
          <ExpenseDetail key={`expense-${detail.expense._id}`} expense={detail.expense} />
        )}
      </Sheet>
    </div>
  )
}

/** One report record as a phone card: bold title, then every column as
 * a label:value pair. The whole card is the tap target when the row
 * has a detail behind it. */
function ReportCard({
  view,
  row,
  onOpen,
}: {
  view: ReportView
  row: ReportRowView
  onOpen: (detail: DetailTarget) => void
}) {
  const inner = (
    <>
      <span className="flex items-center justify-between gap-3">
        <span className="min-w-0 truncate text-[15px] font-bold">{row.title}</span>
        {row.detail && <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
      </span>
      <span className="mt-2.5 block space-y-1.5">
        {view.headers.map((header, j) =>
          j === row.titleCellIndex ? null : (
            <span key={j} className="flex items-baseline justify-between gap-3 text-sm">
              <span className="shrink-0 text-muted-foreground">{header}</span>
              <span className="min-w-0 text-right font-semibold break-words tabular-nums">
                {row.cells[j]}
              </span>
            </span>
          )
        )}
      </span>
    </>
  )
  if (!row.detail) {
    return (
      <article className={cn("rounded-2xl border border-border/70 bg-card p-4", CARD_SHADOW)}>
        {inner}
      </article>
    )
  }
  const detail = row.detail
  return (
    <button
      type="button"
      onClick={() => onOpen(detail)}
      className={cn(
        "block w-full rounded-2xl border border-border/70 bg-card p-4 text-left transition-colors active:bg-accent/60",
        CARD_SHADOW
      )}
    >
      {inner}
    </button>
  )
}

function detailTitle(
  detail: DetailTarget,
  names: NameMaps | null,
  t: ReturnType<typeof useDashboardLanguage>["t"],
  lang: "en" | "bn"
): string {
  switch (detail.kind) {
    case "customer":
      return names?.customer.get(detail.customerId) ?? t.pages.reports.cols.customer
    case "supplier":
      return names?.supplier.get(detail.supplierId) ?? t.pages.reports.cols.supplier
    case "movement":
      return (
        (t.pages.stock.movementTypes as Record<string, string>)[detail.movement.movementType] ??
        detail.movement.movementType
      )
    case "purchase":
      return detail.purchase.purchaseNumber || t.pages.reports.types.purchases
    case "sale":
      return detail.sale.invoiceNumber
    case "receipt":
      return `${t.pages.reports.types.refills} · ${formatDate(detail.receipt.receivedAt, lang)}`
    case "expense":
      return detail.expense.expenseNumber
  }
}

/** Small stat tiles, same shape as the Customers detail view. Values
 * wrap instead of truncating so long money figures never clip. */
function StatTiles({ items }: { items: { label: string; value: string; credit?: boolean }[] }) {
  return (
    <dl className="grid grid-cols-2 gap-3">
      {items.map((stat) => (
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
                ? "mt-1 text-base leading-snug font-black break-words text-[#175c3a] tabular-nums sm:text-lg dark:text-green-300"
                : "mt-1 text-base leading-snug font-black break-words tabular-nums sm:text-lg"
            }
          >
            {stat.value}
          </dd>
        </div>
      ))}
    </dl>
  )
}

function PairRows({ rows }: { rows: { label: string; value: string }[] }) {
  return (
    <dl className="divide-y divide-border/70">
      {rows.map((row) => (
        <div key={row.label} className="flex items-baseline justify-between gap-4 py-2.5 text-sm">
          <dt className="shrink-0 text-muted-foreground">{row.label}</dt>
          <dd className="min-w-0 text-right font-semibold break-words tabular-nums">{row.value}</dd>
        </div>
      ))}
    </dl>
  )
}

function DetailSectionTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="mt-6 text-sm font-bold tracking-wide">{children}</h3>
}

function DetailLoadError({ onRetry }: { onRetry: () => void }) {
  const { t } = useDashboardLanguage()
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <p className="min-w-0 flex-1 text-sm text-muted-foreground">{t.common.loadFailed}</p>
      <button type="button" onClick={onRetry} className={BTN_GHOST}>
        {t.common.retry}
      </button>
    </div>
  )
}

/** Customer ledger behind a due row — the same data the Customers
 * page detail shows: totals, sales history, payments received. Each
 * fetch settles independently so one failure never blanks the rest. */
function CustomerDueDetail({ customerId, record }: { customerId: string; record?: Customer }) {
  const { lang, t } = useDashboardLanguage()
  const { data, error, loading, reload } = useApiData(
    async (signal) => {
      const [dueResult, salesResult, paymentsResult] = await Promise.allSettled([
        fetchCustomerDue(customerId, signal),
        fetchCustomerSales(customerId, signal),
        fetchCustomerPayments(customerId, signal),
      ])
      if (
        dueResult.status === "rejected" &&
        salesResult.status === "rejected" &&
        paymentsResult.status === "rejected"
      ) {
        throw dueResult.reason
      }
      return {
        due:
          dueResult.status === "fulfilled"
            ? dueResult.value
            : {
                customerId,
                salesCount: 0,
                salesWithDue: 0,
                totalSoldPoisha: 0,
                totalPaidPoisha: 0,
                outstandingDuePoisha: 0,
              },
        sales: salesResult.status === "fulfilled" ? salesResult.value.sales : [],
        payments: paymentsResult.status === "fulfilled" ? paymentsResult.value.payments : [],
        partial:
          dueResult.status === "rejected" ||
          salesResult.status === "rejected" ||
          paymentsResult.status === "rejected",
      }
    },
    [customerId]
  )

  return (
    <div>
      {record && (
        <p className="text-sm text-muted-foreground">
          {record.mobile || record.phone || "—"}
          {record.address ? ` · ${record.address}` : ""}
        </p>
      )}
      {loading && (
        <div className="mt-5">
          <SkeletonRows rows={2} />
        </div>
      )}
      {error && (
        <div className="mt-5">
          <ErrorState onRetry={reload} />
        </div>
      )}
      {data && data.partial && (
        <div className="mt-5">
          <PartialNotice onRetry={reload} />
        </div>
      )}
      {data && (
        <>
          <div className="mt-5">
            <StatTiles
              items={[
                { label: t.pages.customers.totalSold, value: formatTaka(data.due.totalSoldPoisha, lang) },
                { label: t.pages.customers.totalPaid, value: formatTaka(data.due.totalPaidPoisha, lang) },
                { label: t.pages.customers.outstanding, value: formatTaka(data.due.outstandingDuePoisha, lang) },
                { label: t.pages.reports.cols.salesCount, value: formatCount(data.due.salesCount, lang) },
              ]}
            />
          </div>

          <DetailSectionTitle>{t.pages.customers.detailSales}</DetailSectionTitle>
          {data.sales.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">{t.pages.customers.noSales}</p>
          ) : (
            <ul className="mt-2 divide-y divide-border/70" role="list">
              {data.sales.map((sale) => (
                <li key={sale._id} className="py-2.5 text-sm">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="font-semibold">
                      {sale.invoiceNumber}
                      <span className="ml-2 font-medium text-muted-foreground">
                        {formatDate(sale.saleDate, lang)}
                      </span>
                    </span>
                    <span className="font-bold tabular-nums">{formatTaka(sale.total, lang)}</span>
                  </span>
                  <span className="mt-0.5 block text-muted-foreground tabular-nums">
                    {t.common.paid}: {formatTaka(sale.paidAmount, lang)} · {t.common.due}:{" "}
                    {formatTaka(sale.dueAmount, lang)}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <DetailSectionTitle>{t.pages.customers.detailPayments}</DetailSectionTitle>
          {data.payments.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">{t.pages.customers.noPayments}</p>
          ) : (
            <ul className="mt-2 divide-y divide-border/70" role="list">
              {data.payments.map((payment) => (
                <li key={payment._id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span className="text-muted-foreground">
                    {formatDate(payment.paidAt ?? payment.createdAt, lang)} · {t.common.methods[payment.method]}
                  </span>
                  <span className="font-bold tabular-nums">{formatTaka(payment.amount, lang)}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

/** Supplier account behind a due row. The purchase ledger and the
 * refill (plant) ledger are shown as two separate sections — the two
 * kinds of money are never combined, per the product rule. */
function SupplierDueDetail({ supplierId, record }: { supplierId: string; record?: Supplier }) {
  const { lang, t } = useDashboardLanguage()
  const { data, error, loading, reload } = useApiData(
    async (signal) => {
      const [balanceResult, refillResult, purchasesResult] = await Promise.allSettled([
        fetchSupplierBalance(supplierId, signal),
        fetchRefillAccount(supplierId, signal),
        fetchPurchases({ supplierId, signal }),
      ])
      if (
        balanceResult.status === "rejected" &&
        refillResult.status === "rejected" &&
        purchasesResult.status === "rejected"
      ) {
        throw balanceResult.reason
      }
      return {
        balance: balanceResult.status === "fulfilled" ? balanceResult.value : null,
        refill: refillResult.status === "fulfilled" ? refillResult.value : null,
        purchases: purchasesResult.status === "fulfilled" ? purchasesResult.value : [],
        purchasesLoaded: purchasesResult.status === "fulfilled",
        partial:
          balanceResult.status === "rejected" ||
          refillResult.status === "rejected" ||
          purchasesResult.status === "rejected",
      }
    },
    [supplierId]
  )

  return (
    <div>
      {record && (
        <p className="text-sm text-muted-foreground">
          {record.mobile || record.contact?.phone || "—"}
          {record.address ? ` · ${record.address}` : ""}
        </p>
      )}
      {loading && (
        <div className="mt-5">
          <SkeletonRows rows={2} />
        </div>
      )}
      {error && (
        <div className="mt-5">
          <ErrorState onRetry={reload} />
        </div>
      )}
      {data && data.partial && (
        <div className="mt-5">
          <PartialNotice onRetry={reload} />
        </div>
      )}
      {data && (
        <>
          {data.balance && (
            <>
              <DetailSectionTitle>{t.pages.reports.detail.purchaseSection}</DetailSectionTitle>
              <div className="mt-3">
                <StatTiles
                  items={[
                    { label: t.pages.reports.detail.totalPurchases, value: formatTaka(data.balance.purchase.obligationsPoisha, lang) },
                    { label: t.common.paid, value: formatTaka(data.balance.purchase.paidPoisha, lang) },
                    { label: t.common.due, value: formatTaka(data.balance.purchase.outstandingDuePoisha, lang) },
                  ]}
                />
              </div>
            </>
          )}

          <p className="mt-5 rounded-2xl bg-muted/50 px-4 py-3 text-[13px] leading-relaxed text-muted-foreground dark:bg-white/[0.04]">
            {t.pages.reports.detail.separateNote}
          </p>

          {data.refill && (
            <>
              <DetailSectionTitle>{t.pages.reports.detail.refillSection}</DetailSectionTitle>
              <div className="mt-3">
                <StatTiles
                  items={[
                    { label: t.pages.refill.charges, value: formatTaka(data.refill.refillChargesPoisha, lang) },
                    { label: t.pages.refill.replacementCharges, value: formatTaka(data.refill.replacementChargesPoisha, lang) },
                    { label: t.pages.refill.paymentsMade, value: formatTaka(data.refill.paymentsPoisha, lang) },
                    { label: t.pages.refill.balance, value: formatTaka(data.refill.balancePoisha, lang) },
                    ...(data.refill.advancePaymentsPoisha > 0
                      ? [
                          { label: t.pages.refill.advancePaid, value: formatTaka(data.refill.advancePaymentsPoisha, lang) },
                          {
                            label: t.pages.refill.advanceBalance,
                            value: formatTaka(data.refill.advanceBalancePoisha, lang),
                            credit: true,
                          },
                        ]
                      : []),
                  ]}
                />
              </div>
            </>
          )}

          <DetailSectionTitle>{t.pages.reports.detail.recentPurchases}</DetailSectionTitle>
          {!data.purchasesLoaded || data.purchases.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">{t.pages.reports.detail.noPurchases}</p>
          ) : (
            <ul className="mt-2 divide-y divide-border/70" role="list">
              {data.purchases.map((purchase) => (
                <li key={purchase._id} className="py-2.5 text-sm">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="font-semibold">
                      {purchase.purchaseNumber || formatDate(purchase.purchasedAt, lang)}
                      <span className="ml-2 font-medium text-muted-foreground">
                        {formatDate(purchase.purchasedAt, lang)}
                      </span>
                    </span>
                    <span className="font-bold tabular-nums">{formatTaka(purchase.totalAmountPoisha, lang)}</span>
                  </span>
                  <span className="mt-0.5 block text-muted-foreground tabular-nums">
                    {t.common.paid}: {formatTaka(purchase.amountPaidPoisha, lang)} · {t.common.due}:{" "}
                    {formatTaka(purchase.amountDuePoisha, lang)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

/** Full stock movement — everything the row carries, including the
 * audit fields (reason / note / reference) the table has no room for. */
function MovementDetail({ movement, productName }: { movement: StockMovementRow; productName: string }) {
  const { lang, t } = useDashboardLanguage()
  const rows: { label: string; value: string }[] = [
    { label: t.common.date, value: formatDate(movement.createdAt, lang) },
    {
      label: t.pages.reports.cols.movement,
      value:
        (t.pages.stock.movementTypes as Record<string, string>)[movement.movementType] ??
        movement.movementType,
    },
    { label: t.pages.refill.productLabel, value: productName },
    { label: t.pages.reports.cols.bucket, value: t.common.buckets[movement.stockBucket] },
    {
      label: t.pages.reports.cols.direction,
      value: movement.direction === "in" ? t.pages.stock.inWord : t.pages.stock.outWord,
    },
    { label: t.common.quantity, value: formatCount(movement.quantity, lang) },
  ]
  if (movement.sourceType) {
    rows.push({
      label: t.pages.reports.detail.source,
      value:
        (t.pages.stock.movementTypes as Record<string, string>)[movement.sourceType] ??
        movement.sourceType.replaceAll("_", " "),
    })
  }
  if (movement.reference) rows.push({ label: t.pages.reports.detail.reference, value: movement.reference })
  if (movement.reason) rows.push({ label: t.pages.reports.detail.reason, value: movement.reason })
  if (movement.note) rows.push({ label: t.common.note, value: movement.note })
  return <PairRows rows={rows} />
}

/** One purchase, as the Purchases page shows it: lines, totals and
 * the payments made on it. Read-only — recording money stays on the
 * Purchases page. */
function PurchaseDetail({
  purchase,
  supplierName,
  productName,
}: {
  purchase: Purchase
  supplierName: string
  productName: (id: string) => string
}) {
  const { lang, t } = useDashboardLanguage()
  const payments = useApiData((signal) => fetchPurchasePayments(purchase._id, signal), [purchase._id])
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {formatDate(purchase.purchasedAt, lang)} · {supplierName}
        </p>
        <StatusBadge status={purchase.paymentStatus} />
      </div>

      <DetailSectionTitle>{t.pages.reports.cols.items}</DetailSectionTitle>
      <ul className="mt-2 divide-y divide-border/70" role="list">
        {purchase.items.map((item, i) => (
          <li key={item._id ?? i} className="flex items-baseline justify-between gap-3 py-2.5 text-sm">
            <span className="min-w-0">
              <span className="font-semibold">{productName(item.productId)}</span>
              <span className="block text-muted-foreground tabular-nums">
                {formatCount(item.quantity, lang)} × {formatTaka(item.unitCostPoisha, lang)}
              </span>
            </span>
            <span className="font-bold tabular-nums">{formatTaka(item.lineTotalPoisha, lang)}</span>
          </li>
        ))}
      </ul>

      <div className="mt-4">
        <PairRows
          rows={[
            { label: t.common.total, value: formatTaka(purchase.totalAmountPoisha, lang) },
            { label: t.common.paid, value: formatTaka(purchase.amountPaidPoisha, lang) },
            { label: t.common.due, value: formatTaka(purchase.amountDuePoisha, lang) },
          ]}
        />
      </div>
      {purchase.note && (
        <p className="mt-3 text-sm text-muted-foreground">
          {t.common.note}: {purchase.note}
        </p>
      )}

      <DetailSectionTitle>{t.pages.purchases.paymentsTitle}</DetailSectionTitle>
      {payments.loading && <p className="mt-2 text-sm text-muted-foreground">{t.common.loading}</p>}
      {payments.error && <DetailLoadError onRetry={payments.reload} />}
      {payments.data && payments.data.length === 0 && (
        <p className="mt-2 text-sm text-muted-foreground">{t.pages.purchases.noPayments}</p>
      )}
      {payments.data && payments.data.length > 0 && (
        <ul className="mt-2 divide-y divide-border/70" role="list">
          {payments.data.map((payment) => (
            <li key={payment._id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <span className="text-muted-foreground">
                {formatDate(payment.paidAt ?? payment.createdAt, lang)} · {t.common.methods[payment.method]}
              </span>
              <span className="font-bold tabular-nums">{formatTaka(payment.amountPoisha, lang)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** One sale, as the Sales page shows it: lines, totals and the
 * payments collected on it. Read-only — collecting money stays on
 * the Sales page. */
function SaleDetail({ sale, customerName }: { sale: Sale; customerName: string | null }) {
  const { lang, t } = useDashboardLanguage()
  const payments = useApiData((signal) => fetchSalePayments(sale._id, signal), [sale._id])
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {formatDate(sale.saleDate, lang)} · {customerName ?? t.common.walkIn}
        </p>
        <StatusBadge status={sale.status} />
      </div>

      <DetailSectionTitle>{t.pages.reports.cols.items}</DetailSectionTitle>
      <ul className="mt-2 divide-y divide-border/70" role="list">
        {sale.items.map((item, i) => (
          <li key={item._id ?? i} className="flex items-baseline justify-between gap-3 py-2.5 text-sm">
            <span className="min-w-0">
              <span className="font-semibold">
                {saleItemLabel(item)} ×{formatCount(item.quantity, lang)}
                {item.source === "refill" && (
                  <span className="ml-1.5 font-medium text-muted-foreground">
                    ({t.pages.sales.sources.refill})
                  </span>
                )}
              </span>
              {item.returnedEmptyQty ? (
                <span className="block text-muted-foreground tabular-nums">
                  −{formatCount(item.returnedEmptyQty, lang)}
                </span>
              ) : null}
            </span>
            <span className="font-bold tabular-nums">{formatTaka(item.lineTotal, lang)}</span>
          </li>
        ))}
      </ul>

      <div className="mt-4">
        <PairRows
          rows={[
            { label: t.pages.reports.detail.subtotal, value: formatTaka(sale.subtotal, lang) },
            ...(sale.discount > 0
              ? [{ label: t.pages.reports.detail.discount, value: formatTaka(sale.discount, lang) }]
              : []),
            { label: t.common.total, value: formatTaka(sale.total, lang) },
            { label: t.common.paid, value: formatTaka(sale.paidAmount, lang) },
            { label: t.common.due, value: formatTaka(sale.dueAmount, lang) },
          ]}
        />
      </div>
      {sale.note && (
        <p className="mt-3 text-sm text-muted-foreground">
          {t.common.note}: {sale.note}
        </p>
      )}

      <DetailSectionTitle>{t.pages.sales.paymentsTitle}</DetailSectionTitle>
      {payments.loading && <p className="mt-2 text-sm text-muted-foreground">{t.common.loading}</p>}
      {payments.error && <DetailLoadError onRetry={payments.reload} />}
      {payments.data && payments.data.length === 0 && (
        <p className="mt-2 text-sm text-muted-foreground">{t.pages.sales.noPayments}</p>
      )}
      {payments.data && payments.data.length > 0 && (
        <ul className="mt-2 divide-y divide-border/70" role="list">
          {payments.data.map((payment) => (
            <li key={payment._id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <span className="text-muted-foreground">
                {formatDate(payment.paidAt ?? payment.createdAt, lang)} · {t.common.methods[payment.method]}
              </span>
              <span className="font-bold tabular-nums">{formatTaka(payment.amount, lang)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** One refill receipt: the per-line breakdown behind the summed
 * full / rejected / damaged / charge columns. The report rows carry
 * quantities and charges per line (no product snapshot), so lines are
 * numbered. */
function ReceiptDetail({ receipt, supplierName }: { receipt: RefillReceiptRow; supplierName: string }) {
  const { lang, t } = useDashboardLanguage()
  const totals = receipt.items.reduce(
    (sum, item) => ({
      full: sum.full + item.fullQty,
      rejected: sum.rejected + item.rejectedQty,
      damaged: sum.damaged + item.damagedQty,
      charge: sum.charge + item.chargePoisha,
    }),
    { full: 0, rejected: 0, damaged: 0, charge: 0 }
  )
  return (
    <div>
      <p className="text-sm text-muted-foreground">
        {formatDate(receipt.receivedAt, lang)} · {supplierName}
      </p>
      <DetailSectionTitle>{t.pages.reports.detail.receiptItems}</DetailSectionTitle>
      <ul className="mt-2 divide-y divide-border/70" role="list">
        {receipt.items.map((item, i) => (
          <li key={i} className="py-2.5 text-sm">
            <span className="font-semibold">{t.pages.reports.detail.itemLine(formatCount(i + 1, lang))}</span>
            <span className="mt-0.5 block text-muted-foreground tabular-nums">
              {t.common.buckets.full}: {formatCount(item.fullQty, lang)} · {t.common.buckets.rejected}:{" "}
              {formatCount(item.rejectedQty, lang)} · {t.common.buckets.damaged}:{" "}
              {formatCount(item.damagedQty, lang)} · {t.pages.reports.cols.charge}:{" "}
              {formatTaka(item.chargePoisha, lang)}
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-4">
        <PairRows
          rows={[
            { label: t.common.buckets.full, value: formatCount(totals.full, lang) },
            { label: t.common.buckets.rejected, value: formatCount(totals.rejected, lang) },
            { label: t.common.buckets.damaged, value: formatCount(totals.damaged, lang) },
            { label: t.pages.reports.cols.charge, value: formatTaka(totals.charge, lang) },
          ]}
        />
      </div>
    </div>
  )
}

/** One expense, in full — category, method, status and the
 * note / reference / void reason the table has no room for. */
function ExpenseDetail({ expense }: { expense: Expense }) {
  const { lang, t } = useDashboardLanguage()
  const rows: { label: string; value: string }[] = [
    { label: t.common.date, value: formatDate(expense.expenseDate, lang) },
    { label: t.pages.reports.cols.number, value: expense.expenseNumber },
    { label: t.pages.reports.cols.category, value: expense.category },
    { label: t.common.method, value: t.common.methods[expense.method] },
    { label: t.common.amount, value: formatTaka(expense.amountPoisha, lang) },
    {
      label: t.common.status,
      value: (t.common.statuses as Record<string, string>)[expense.status] ?? expense.status,
    },
  ]
  if (expense.reference) rows.push({ label: t.pages.reports.detail.reference, value: expense.reference })
  if (expense.note) rows.push({ label: t.common.note, value: expense.note })
  if (expense.voidReason) rows.push({ label: t.pages.reports.detail.reason, value: expense.voidReason })
  return <PairRows rows={rows} />
}

function TotalsBar({
  type,
  totals,
  total,
}: {
  type: ReportType
  totals: Record<string, number>
  total: number
}) {
  const { lang, t } = useDashboardLanguage()
  const parts: string[] = [t.pages.reports.totals.count(formatCount(total, lang))]
  if (typeof totals.quantity === "number") {
    parts.push(t.pages.reports.totals.quantity(formatCount(totals.quantity, lang)))
  }
  if (typeof totals.receiptCount === "number") {
    parts.push(t.pages.reports.totals.receipts(formatCount(totals.receiptCount, lang)))
  }
  const moneyKeys: [string, string][] = [
    ["totalAmountPoisha", t.common.total],
    ["totalPoisha", t.common.total],
    ["chargePoisha", t.pages.reports.cols.charge],
    ["paidPoisha", t.common.paid],
    ["duePoisha", t.common.due],
    ["outstandingDuePoisha", t.common.due],
    ["purchaseDuePoisha", t.pages.reports.cols.purchaseDue],
    ["refillCreditPoisha", t.pages.reports.cols.refillCredit],
    ["totalAmountPoisha", t.common.total],
  ]
  const seen = new Set<string>()
  for (const [key, label] of moneyKeys) {
    if (typeof totals[key] === "number" && !seen.has(label)) {
      seen.add(label)
      parts.push(`${label}: ${formatTaka(totals[key]!, lang)}`)
    }
  }
  if (typeof totals.quantityIn === "number" || typeof totals.quantityOut === "number") {
    parts.push(
      `${t.pages.stock.inWord}: ${formatCount(totals.quantityIn ?? 0, lang)} · ${t.pages.stock.outWord}: ${formatCount(totals.quantityOut ?? 0, lang)}`
    )
  }
  void type
  return (
    <p className="rounded-2xl bg-[#0c3527] px-5 py-3.5 text-sm font-semibold text-[#f3efe6] tabular-nums dark:ring-1 dark:ring-white/10">
      {parts.join("  ·  ")}
    </p>
  )
}

interface NameMaps {
  customer: Map<string, string>
  supplier: Map<string, string>
  product: Map<string, string>
  customerRecord: Map<string, Customer>
  supplierRecord: Map<string, Supplier>
}

function buildView(
  type: ReportType,
  items: AnyRow[],
  names: NameMaps | null,
  t: ReturnType<typeof useDashboardLanguage>["t"],
  lang: "en" | "bn"
): ReportView {
  const customerName = (id: unknown) =>
    typeof id === "string" ? (names?.customer.get(id) ?? "—") : t.common.walkIn
  const supplierName = (id: unknown) =>
    typeof id === "string" ? (names?.supplier.get(id) ?? "—") : "—"
  const productName = (id: unknown) =>
    typeof id === "string" ? (names?.product.get(id) ?? "—") : "—"
  const money = (value: unknown) => formatTaka(typeof value === "number" ? value : 0, lang)
  const count = (value: unknown) => formatCount(typeof value === "number" ? value : 0, lang)
  const date = (value: unknown) => formatDate(typeof value === "string" ? value : undefined, lang)
  const C = t.pages.reports.cols

  switch (type) {
    case "purchases": {
      const rows = items as unknown as Purchase[]
      return {
        headers: [t.common.date, C.number, C.supplier, t.common.total, t.common.paid, t.common.due],
        rows: rows.map((r) => ({
          title: r.purchaseNumber || date(r.purchasedAt),
          titleCellIndex: r.purchaseNumber ? 1 : 0,
          cells: [
            date(r.purchasedAt),
            r.purchaseNumber || "—",
            supplierName(r.supplierId),
            money(r.totalAmountPoisha),
            money(r.amountPaidPoisha),
            money(r.amountDuePoisha),
          ],
          detail: { kind: "purchase", purchase: r } as DetailTarget,
        })),
      }
    }
    case "sales": {
      const rows = items as unknown as Sale[]
      return {
        headers: [t.common.date, t.pages.customers.invoice, C.customer, C.cylinders, t.common.total, t.common.paid, t.common.due],
        rows: rows.map((r) => ({
          title: r.invoiceNumber,
          titleCellIndex: 1,
          cells: [
            date(r.saleDate),
            r.invoiceNumber,
            customerName(r.customerId),
            count(r.items.reduce((sum, item) => sum + item.quantity, 0)),
            money(r.total),
            money(r.paidAmount),
            money(r.dueAmount),
          ],
          detail: { kind: "sale", sale: r } as DetailTarget,
        })),
      }
    }
    case "refills": {
      const rows = items as unknown as RefillReceiptRow[]
      return {
        headers: [t.common.date, C.supplier, t.common.buckets.full, t.common.buckets.rejected, t.common.buckets.damaged, C.charge],
        rows: rows.map((r) => ({
          title: supplierName(r.supplierId),
          titleCellIndex: 1,
          cells: [
            date(r.receivedAt),
            supplierName(r.supplierId),
            count(r.items.reduce((sum, item) => sum + item.fullQty, 0)),
            count(r.items.reduce((sum, item) => sum + item.rejectedQty, 0)),
            count(r.items.reduce((sum, item) => sum + item.damagedQty, 0)),
            money(r.items.reduce((sum, item) => sum + item.chargePoisha, 0)),
          ],
          detail: { kind: "receipt", receipt: r } as DetailTarget,
        })),
      }
    }
    case "expenses": {
      const rows = items as unknown as Expense[]
      return {
        headers: [t.common.date, C.number, C.category, t.common.method, t.common.amount, t.common.status],
        rows: rows.map((r) => ({
          title: r.expenseNumber,
          titleCellIndex: 1,
          cells: [
            date(r.expenseDate),
            r.expenseNumber,
            r.category,
            t.common.methods[r.method],
            money(r.amountPoisha),
            (t.common.statuses as Record<string, string>)[r.status] ?? r.status,
          ],
          detail: { kind: "expense", expense: r } as DetailTarget,
        })),
      }
    }
    case "customer-due": {
      const rows = items as unknown as CustomerDueRow[]
      return {
        headers: [C.customer, C.salesCount, t.common.total, t.common.paid, t.common.due],
        rows: rows.map((r) => ({
          title: customerName(r.customerId),
          titleCellIndex: 0,
          cells: [
            customerName(r.customerId),
            count(r.salesCount),
            money(r.totalPoisha),
            money(r.paidPoisha),
            money(r.outstandingDuePoisha),
          ],
          // The walk-in aggregate (customerId null) has no single
          // ledger behind it — it stays a plain row.
          detail: r.customerId ? ({ kind: "customer", customerId: r.customerId } as DetailTarget) : null,
        })),
      }
    }
    case "supplier-due": {
      const rows = items as unknown as SupplierDueRow[]
      return {
        headers: [C.supplier, C.purchaseDue, C.refillCredit],
        rows: rows.map((r) => ({
          title: supplierName(r.supplierId),
          titleCellIndex: 0,
          cells: [supplierName(r.supplierId), money(r.purchaseDuePoisha), money(r.refillCreditPoisha)],
          detail: { kind: "supplier", supplierId: r.supplierId } as DetailTarget,
        })),
      }
    }
    case "stock-movements": {
      const rows = items as unknown as StockMovementRow[]
      return {
        headers: [t.common.date, C.movement, t.pages.refill.productLabel, C.bucket, C.direction, t.common.quantity],
        rows: rows.map((r) => ({
          title:
            (t.pages.stock.movementTypes as Record<string, string>)[r.movementType] ?? r.movementType,
          titleCellIndex: 1,
          cells: [
            date(r.createdAt),
            (t.pages.stock.movementTypes as Record<string, string>)[r.movementType] ?? r.movementType,
            productName(r.productId),
            t.common.buckets[r.stockBucket],
            r.direction === "in" ? t.pages.stock.inWord : t.pages.stock.outWord,
            count(r.quantity),
          ],
          detail: { kind: "movement", movement: r } as DetailTarget,
        })),
      }
    }
    case "current-stock": {
      const rows = items as unknown as StockRow[]
      return {
        headers: [t.pages.refill.productLabel, t.common.buckets.new, t.common.buckets.full, t.common.buckets.empty, t.common.buckets.damaged, t.common.buckets.rejected],
        rows: rows.map((r) => ({
          title: productName(r.productId),
          titleCellIndex: 0,
          cells: [
            productName(r.productId),
            count(r.newQty),
            count(r.fullQty),
            count(r.emptyQty),
            count(r.damagedQty),
            count(r.rejectedQty),
          ],
          // Every figure is already on the row — nothing to drill into.
          detail: null,
        })),
      }
    }
  }
}
