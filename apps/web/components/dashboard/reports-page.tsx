"use client"

import * as React from "react"
import { BarChart3, Download, Printer } from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"
import {
  fetchCustomers,
  fetchProducts,
  fetchReport,
  fetchSuppliers,
  formatCount,
  formatTaka,
  type Expense,
  type Purchase,
  type Sale,
  type StockMovementRow,
  type StockRow,
} from "@/lib/api"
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
  SkeletonRows,
  formatDate,
  productLabel,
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

export function ReportsPage() {
  const { lang, t } = useDashboardLanguage()
  const [type, setType] = React.useState<ReportType>("sales")
  const [from, setFrom] = React.useState(() => `${todayInputValue().slice(0, 8)}01`)
  const [to, setTo] = React.useState(todayInputValue())
  const [page, setPage] = React.useState(1)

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
      return {
        customer: new Map(
          customersResult.status === "fulfilled"
            ? customersResult.value.customers.map((c) => [c._id, c.name] as const)
            : []
        ),
        supplier: new Map(
          suppliersResult.status === "fulfilled"
            ? suppliersResult.value.suppliers.map((s) => [s._id, s.name] as const)
            : []
        ),
        product: new Map(
          productsResult.status === "fulfilled"
            ? productsResult.value.map((p) => [p._id, productLabel(p)] as const)
            : []
        ),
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
  }

  const downloadCsv = () => {
    if (!report.data) return
    const { headers, rows } = buildTable(type, report.data.items, names.data, t, lang)
    const csv = [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(","))
      .join("\n")
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement("a")
    anchor.href = url
    anchor.download = `gashisab-${type}-${from}-to-${to}.csv`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  const table = report.data ? buildTable(type, report.data.items, names.data, t, lang) : null

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.pages.reports.heading}
        sub={t.pages.reports.sub}
        action={
          <div className="flex gap-2">
            <button type="button" onClick={downloadCsv} disabled={!report.data} className={BTN_GHOST}>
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

      {report.data && table && report.data.items.length > 0 && (
        <div className="ghd-rise space-y-4">
          <TotalsBar type={type} totals={report.data.totals} total={report.data.total} />
          <div className={cn("overflow-x-auto rounded-2xl border border-border/70 bg-card", CARD_SHADOW)}>
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-left dark:bg-white/[0.03]">
                  {table.headers.map((header) => (
                    <th key={header} className="px-4 py-3 text-[11px] font-bold tracking-wide whitespace-nowrap text-muted-foreground uppercase">
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {table.rows.map((row, i) => (
                  <tr key={i} className="transition-colors hover:bg-accent/50">
                    {row.map((cell, j) => (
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
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={report.data.page} totalPages={report.data.totalPages} onPage={setPage} />
        </div>
      )}
    </div>
  )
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
}

function buildTable(
  type: ReportType,
  items: AnyRow[],
  names: NameMaps | null,
  t: ReturnType<typeof useDashboardLanguage>["t"],
  lang: "en" | "bn"
): { headers: string[]; rows: string[][] } {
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
        rows: rows.map((r) => [
          date(r.purchasedAt),
          r.purchaseNumber || "—",
          supplierName(r.supplierId),
          money(r.totalAmountPoisha),
          money(r.amountPaidPoisha),
          money(r.amountDuePoisha),
        ]),
      }
    }
    case "sales": {
      const rows = items as unknown as Sale[]
      return {
        headers: [t.common.date, t.pages.customers.invoice, C.customer, C.cylinders, t.common.total, t.common.paid, t.common.due],
        rows: rows.map((r) => [
          date(r.saleDate),
          r.invoiceNumber,
          customerName(r.customerId),
          count(r.items.reduce((sum, item) => sum + item.quantity, 0)),
          money(r.total),
          money(r.paidAmount),
          money(r.dueAmount),
        ]),
      }
    }
    case "refills": {
      const rows = items as unknown as RefillReceiptRow[]
      return {
        headers: [t.common.date, C.supplier, t.common.buckets.full, t.common.buckets.rejected, t.common.buckets.damaged, C.charge],
        rows: rows.map((r) => [
          date(r.receivedAt),
          supplierName(r.supplierId),
          count(r.items.reduce((sum, item) => sum + item.fullQty, 0)),
          count(r.items.reduce((sum, item) => sum + item.rejectedQty, 0)),
          count(r.items.reduce((sum, item) => sum + item.damagedQty, 0)),
          money(r.items.reduce((sum, item) => sum + item.chargePoisha, 0)),
        ]),
      }
    }
    case "expenses": {
      const rows = items as unknown as Expense[]
      return {
        headers: [t.common.date, C.number, C.category, t.common.method, t.common.amount, t.common.status],
        rows: rows.map((r) => [
          date(r.expenseDate),
          r.expenseNumber,
          r.category,
          t.common.methods[r.method],
          money(r.amountPoisha),
          (t.common.statuses as Record<string, string>)[r.status] ?? r.status,
        ]),
      }
    }
    case "customer-due": {
      const rows = items as unknown as CustomerDueRow[]
      return {
        headers: [C.customer, C.salesCount, t.common.total, t.common.paid, t.common.due],
        rows: rows.map((r) => [
          customerName(r.customerId),
          count(r.salesCount),
          money(r.totalPoisha),
          money(r.paidPoisha),
          money(r.outstandingDuePoisha),
        ]),
      }
    }
    case "supplier-due": {
      const rows = items as unknown as SupplierDueRow[]
      return {
        headers: [C.supplier, C.purchaseDue, C.refillCredit],
        rows: rows.map((r) => [supplierName(r.supplierId), money(r.purchaseDuePoisha), money(r.refillCreditPoisha)]),
      }
    }
    case "stock-movements": {
      const rows = items as unknown as StockMovementRow[]
      return {
        headers: [t.common.date, C.movement, t.pages.refill.productLabel, C.bucket, C.direction, t.common.quantity],
        rows: rows.map((r) => [
          date(r.createdAt),
          (t.pages.stock.movementTypes as Record<string, string>)[r.movementType] ?? r.movementType,
          productName(r.productId),
          t.common.buckets[r.stockBucket],
          r.direction === "in" ? t.pages.stock.inWord : t.pages.stock.outWord,
          count(r.quantity),
        ]),
      }
    }
    case "current-stock": {
      const rows = items as unknown as StockRow[]
      return {
        headers: [t.pages.refill.productLabel, t.common.buckets.new, t.common.buckets.full, t.common.buckets.empty, t.common.buckets.damaged, t.common.buckets.rejected],
        rows: rows.map((r) => [
          productName(r.productId),
          count(r.newQty),
          count(r.fullQty),
          count(r.emptyQty),
          count(r.damagedQty),
          count(r.rejectedQty),
        ]),
      }
    }
  }
}
