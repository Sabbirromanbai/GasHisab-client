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

/**
 * Dashboard for the caller's first active business.
 * Throws on any failure (no backend, no session, no business) — callers show
 * the honest empty state instead of invented numbers.
 */
export async function fetchDashboard(signal?: AbortSignal): Promise<DashboardData> {
  const businesses = await fetchBusinesses(signal)
  const business = businesses[0]
  if (!business?._id) {
    throw new Error("No active business for this account yet.")
  }
  const data = await apiGet<{ dashboard: DashboardData }>("/api/reports/dashboard", {
    signal,
    headers: { "x-business-id": business._id },
  })
  return data.dashboard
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
