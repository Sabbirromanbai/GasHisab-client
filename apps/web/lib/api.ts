/**
 * Typed client for the GasHisab backend's tenant APIs.
 *
 * The dashboard endpoint (GET /api/reports/dashboard) is tenant-scoped: the
 * backend resolves the business ONLY from a verified session cookie plus an
 * `X-Business-Id` header checked against an active membership. So the flow
 * here is: list the caller's businesses (session cookie), take the first
 * active one, then request its dashboard with that header. No business id is
 * ever invented client-side.
 *
 * Base URL: in the BROWSER this is "" — calls go to this origin's /api/*
 * and the server proxies them to the backend (app/api/[...path]/route.ts),
 * the same pattern auth uses. That is required, not cosmetic: the Better
 * Auth session cookie lives on this origin, and a browser will not send it
 * on a cross-site request to the backend origin (which is why direct calls
 * to NEXT_PUBLIC_API_URL used to fail with 401 "Authentication required").
 * On the server (SSR) there is no origin to be relative to, so fall back to
 * the absolute backend URL: NEXT_PUBLIC_API_URL, then NEXT_PUBLIC_AUTH_URL
 * (the variable the rest of this codebase already uses), then the local
 * default http://localhost:3001 (the port both lib/auth-client.ts and
 * lib/server-auth.ts default to; the backend itself takes PORT from env).
 */

const API_BASE =
  typeof window !== "undefined"
    ? ""
    : (
        process.env.NEXT_PUBLIC_API_URL ||
        process.env.NEXT_PUBLIC_AUTH_URL ||
        "http://localhost:3001"
      ).replace(/\/+$/, "")

export interface BusinessSummary {
  _id: string
  name: string
  slug?: string
  role?: string
}

/** Exact shape of GET /api/reports/dashboard → { dashboard } (Step 9). */
export interface DashboardData {
  generatedAt: string
  timezone: string
  today: {
    sales: {
      count: number
      quantity: number
      totalPoisha: number
      paidPoisha: number
      duePoisha: number
    }
    refill: {
      receiptCount: number
      fullQty: number
      rejectedQty: number
      damagedQty: number
      cylindersReceived: number
      chargePoisha: number
      dispatchedBatchCount: number
      dispatchedQty: number
    }
  }
  customerDue: {
    outstandingDuePoisha: number
    salesWithDue: number
    customersWithDue: number
  }
  supplierDue: {
    purchaseDuePoisha: number
    purchaseObligationsPoisha: number
    purchasePaidPoisha: number
    refillCreditPoisha: number
    refillChargesPoisha: number
    refillPaidPoisha: number
    combined: false
  }
  stock: {
    fullQty: number
    emptyQty: number
    damagedQty: number
    rejectedQty: number
    newQty: number
  }
  month: {
    incomePoisha: number
    outflowPoisha: number
    netPoisha: number
    /** Always null in the current backend — Step 8 Expense is not in it. */
    expensePoisha: number | null
    expenseNote: string
  }
}

async function apiGet<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    method: "GET",
    credentials: "include",
    headers: { accept: "application/json", ...(init?.headers ?? {}) },
    cache: "no-store",
  })
  if (!response.ok) {
    throw new Error(`GasHisab API request failed (${response.status}) for ${path}`)
  }
  return (await response.json()) as T
}

/** Businesses the signed-in user actively belongs to. */
export async function fetchBusinesses(signal?: AbortSignal): Promise<BusinessSummary[]> {
  const data = await apiGet<{ businesses: BusinessSummary[] }>("/api/businesses", { signal })
  return Array.isArray(data.businesses) ? data.businesses : []
}

/** Create the caller's business (owner membership) — used after sign-up. */
export async function createBusiness(input: {
  name: string
  contact?: { phone?: string; email?: string }
}): Promise<void> {
  const response = await fetch(`${API_BASE}/api/businesses`, {
    method: "POST",
    credentials: "include",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(input),
    cache: "no-store",
  })
  if (!response.ok) {
    throw new Error(`Business creation failed (${response.status})`)
  }
}

/** The caller's first active business — the tenant every report reads. */
async function firstBusiness(signal?: AbortSignal): Promise<BusinessSummary> {
  const businesses = await fetchBusinesses(signal)
  const business = businesses[0]
  if (!business?._id) {
    throw new Error("No active business for this account yet.")
  }
  return business
}

/**
 * Dashboard for the caller's first active business.
 * Throws on any failure (no backend, no session, no business) — callers show
 * the honest empty state instead of invented numbers.
 */
export async function fetchDashboard(signal?: AbortSignal): Promise<DashboardData> {
  const business = await firstBusiness(signal)
  const data = await apiGet<{ dashboard: DashboardData }>("/api/reports/dashboard", {
    signal,
    headers: { "x-business-id": business._id },
  })
  return data.dashboard
}

// ---------- sales trend (GET /api/reports/sales, bucketed per Dhaka day) ----------

/** One day of the sales trend, bucketed by Asia/Dhaka calendar day. */
export interface SalesTrendPoint {
  /** ISO instant of the Dhaka day's start. */
  dayStart: string
  totalPoisha: number
  count: number
}

interface SalesReportItem {
  saleDate: string
  total: number
}

interface SalesReport {
  totalPages: number
  items: SalesReportItem[]
}

// Asia/Dhaka is UTC+06:00 year-round (no DST) — same fixed offset the
// backend report service uses for its day boundaries.
const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

/** Start (ms since epoch) of the Asia/Dhaka calendar day containing `ms`. */
function dhakaDayStartMs(ms: number): number {
  const shifted = new Date(ms + DHAKA_OFFSET_MS)
  return (
    Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()) -
    DHAKA_OFFSET_MS
  )
}

/** Zero-filled day buckets for the last `days` Dhaka days, today last. */
export function emptySalesTrend(days: number, nowMs: number = Date.now()): SalesTrendPoint[] {
  const todayStart = dhakaDayStartMs(nowMs)
  return Array.from({ length: days }, (_, i) => ({
    dayStart: new Date(todayStart - (days - 1 - i) * DAY_MS).toISOString(),
    totalPoisha: 0,
    count: 0,
  }))
}

/**
 * Daily new-cylinder sales totals for the last `days` Dhaka days (today
 * included), aggregated client-side from the sales report. The dashboard
 * endpoint only carries aggregates, so the series comes from
 * GET /api/reports/sales?from&to — same session-cookie proxy path and the
 * same X-Business-Id tenant flow as fetchDashboard. Days with no sales are
 * honest zeros. Throws on failure; the caller degrades to the zero series.
 */
export async function fetchSalesTrend(
  days = 14,
  signal?: AbortSignal
): Promise<SalesTrendPoint[]> {
  const business = await firstBusiness(signal)
  const points = emptySalesTrend(days)
  const byDay = new Map(points.map((point) => [point.dayStart, point]))
  const fromIso = points[0]!.dayStart
  const lastDayStartMs = new Date(points[points.length - 1]!.dayStart).getTime()
  const toIso = new Date(lastDayStartMs + DAY_MS - 1).toISOString()

  let page = 1
  let totalPages = 1
  // The report caps limit at 100/page; walk pages until the window is
  // covered, with a hard stop so a huge ledger can't spin forever
  // (10 pages = 1,000 sales in 14 days, far beyond a single godown).
  while (page <= totalPages && page <= 10) {
    const params = new URLSearchParams({
      from: fromIso,
      to: toIso,
      page: String(page),
      limit: "100",
    })
    const data = await apiGet<{ report: SalesReport }>(`/api/reports/sales?${params}`, {
      signal,
      headers: { "x-business-id": business._id },
    })
    totalPages = Math.max(1, data.report.totalPages ?? 1)
    for (const item of data.report.items ?? []) {
      const at = new Date(item.saleDate).getTime()
      if (Number.isNaN(at)) continue
      const bucket = byDay.get(new Date(dhakaDayStartMs(at)).toISOString())
      if (bucket) {
        bucket.totalPoisha += item.total ?? 0
        bucket.count += 1
      }
    }
    page += 1
  }
  return points
}

/**
 * Format integer poisha as taka with lakh-style grouping (en-IN / bn-BD),
 * matching the landing page's formatNumber. Whole taka show no decimals;
 * a poisha remainder shows exactly two.
 */
export function formatTaka(poisha: number, lang: "en" | "bn" = "en"): string {
  const taka = poisha / 100
  const formatted = taka.toLocaleString(lang === "bn" ? "bn-BD" : "en-IN", {
    minimumFractionDigits: Number.isInteger(taka) ? 0 : 2,
    maximumFractionDigits: 2,
  })
  return `৳${formatted}`
}

/** Plain grouped count (cylinders, customers) in the same style. */
export function formatCount(value: number, lang: "en" | "bn" = "en"): string {
  return value.toLocaleString(lang === "bn" ? "bn-BD" : "en-IN")
}
