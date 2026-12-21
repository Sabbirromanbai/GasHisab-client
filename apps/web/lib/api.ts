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

/** The caller's role inside one business (GET /api/businesses). */
export type BusinessRole = "owner" | "admin" | "staff"

export interface BusinessSummary {
  _id: string
  name: string
  slug?: string
  /** Caller's own role in THIS business — drives the staff dashboard. */
  role?: BusinessRole
  status?: string
  contact?: { email?: string; phone?: string }
  address?: {
    addressLine1?: string
    addressLine2?: string
    city?: string
    region?: string
    postalCode?: string
    country?: string
  }
  createdAt?: string
  updatedAt?: string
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
      // Optional cylinder/accessory split (server is adding these).
      // Absent on older payloads — every reader must treat them as
      // possibly-undefined and fall back to the combined count.
      cylinderCount?: number
      accessoryCount?: number
      cylinderQuantity?: number
      accessoryQuantity?: number
      cylinderTotalPoisha?: number
      accessoryTotalPoisha?: number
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

/**
 * GET with cold-start retry. The free Render backend sleeps when idle;
 * while it wakes (~20-60s) requests fail with 502/503/504 or a network
 * error. A single-shot fetch turned that into a dead dashboard with a
 * red toast per manual retry click. GETs are safe to repeat, so retry
 * transient failures with growing delays (~40s of patience total)
 * before giving up. Real errors (401/403/404/…) fail immediately.
 */
const TRANSIENT_STATUSES = new Set([408, 425, 429, 500, 502, 503, 504])
const RETRY_DELAYS_MS = [2000, 4000, 7000, 10000, 15000]

function sleepAbortable(ms: number, signal?: AbortSignal | null): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"))
      return
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      clearTimeout(timer)
      reject(new DOMException("Aborted", "AbortError"))
    }
    signal?.addEventListener("abort", onAbort, { once: true })
  })
}

async function apiGet<T>(path: string, init?: RequestInit): Promise<T> {
  let lastError: unknown = null
  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
    try {
      const response = await fetch(`${API_BASE}${path}`, {
        ...init,
        method: "GET",
        credentials: "include",
        headers: { accept: "application/json", ...(init?.headers ?? {}) },
        cache: "no-store",
      })
      if (response.ok) {
        return (await response.json()) as T
      }
      lastError = new Error(`GasHisab API request failed (${response.status}) for ${path}`)
      if (!TRANSIENT_STATUSES.has(response.status)) throw lastError
    } catch (error) {
      // Caller aborts and non-transient HTTP errors are final.
      if ((error as { name?: string })?.name === "AbortError") throw error
      if (error === lastError) throw error
      lastError = error // network error while the backend wakes — retry
    }
    const delay = RETRY_DELAYS_MS[attempt]
    if (delay === undefined) break
    // Nudge the backend awake while waiting (fire-and-forget).
    if (typeof window !== "undefined") {
      fetch("/api/health", { credentials: "include" }).catch(() => {})
    }
    await sleepAbortable(delay, init?.signal)
  }
  throw lastError instanceof Error ? lastError : new Error(`GasHisab API request failed for ${path}`)
}

/** Businesses the signed-in user actively belongs to. */
export async function fetchBusinesses(signal?: AbortSignal): Promise<BusinessSummary[]> {
  const data = await apiGet<{ businesses: BusinessSummary[] }>("/api/businesses", { signal })
  return Array.isArray(data.businesses) ? data.businesses : []
}

/** Create the caller's business (owner membership) — used after sign-up.
 * One free trial per user: `trialGranted` is true only for the user's
 * first business; later businesses start unpaid until payment. */
export async function createBusiness(input: {
  name: string
  contact?: { phone?: string; email?: string }
}): Promise<{ trialGranted: boolean }> {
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
  const data = (await response.json().catch(() => null)) as { trialGranted?: unknown } | null
  return { trialGranted: data?.trialGranted === true }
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
 * matching the landing page's formatNumber. Money NEVER shows decimals
 * in the UI — a poisha remainder rounds to the nearest taka for display
 * (the stored poisha value itself is untouched; editable inputs still
 * use poishaToTakaInput, which keeps the exact remainder).
 */
export function formatTaka(poisha: number, lang: "en" | "bn" = "en"): string {
  const taka = Math.round((poisha ?? 0) / 100)
  const formatted = taka.toLocaleString(lang === "bn" ? "bn-BD" : "en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })
  return `৳${formatted}`
}

/** Plain grouped count (cylinders, customers) in the same style. */
export function formatCount(value: number, lang: "en" | "bn" = "en"): string {
  // Defensive: a missing quantity from the API reads as 0, never crashes.
  return (value ?? 0).toLocaleString(lang === "bn" ? "bn-BD" : "en-IN")
}

// =====================================================================
// Module APIs (Customers, Sales, Purchases, Suppliers, Stock, Refill,
// Reports, Expenses) — every call rides the same tenant flow as the
// dashboard: session cookie via the same-origin proxy + X-Business-Id
// of the caller's first active business. Shapes mirror the backend
// routes/services in GasHisab-server/src exactly; money is integer
// poisha end-to-end.
// =====================================================================

/** An API failure with the backend's own message, when it sent one. */
export class ApiError extends Error {
  status: number
  code?: string
  constructor(status: number, message: string, code?: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

let businessPromise: Promise<BusinessSummary> | null = null

/** The tenant for module calls — resolved once per page load. */
function tenantBusiness(): Promise<BusinessSummary> {
  if (!businessPromise) {
    businessPromise = firstBusiness().catch((error) => {
      businessPromise = null
      throw error
    })
  }
  return businessPromise
}

async function tenantRequest<T>(
  method: "GET" | "POST" | "PATCH" | "DELETE",
  path: string,
  body?: unknown,
  signal?: AbortSignal
): Promise<T> {
  const business = await tenantBusiness()
  const response = await fetch(`${API_BASE}${path}`, {
    method,
    credentials: "include",
    headers: {
      accept: "application/json",
      "x-business-id": business._id,
      ...(body !== undefined ? { "content-type": "application/json" } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal,
  })
  const data = (await response.json().catch(() => null)) as
    | (Record<string, unknown> & { error?: string; message?: string; code?: string })
    | null
  if (!response.ok) {
    // Subscription lock: the backend has frozen this business's module
    // routes (expired / admin-cancelled). Wherever the dealer is, the
    // only useful screen is Billing — send them there once.
    if (
      data?.code === "SUBSCRIPTION_INACTIVE" &&
      // Staff never see Billing — sending a salesman there would only
      // bounce him off the staff route guard. The error itself still
      // surfaces on his page; renewing is the owner's job.
      business.role !== "staff" &&
      typeof window !== "undefined" &&
      window.location.pathname.startsWith("/dashboard") &&
      window.location.pathname !== "/dashboard/billing"
    ) {
      window.location.assign("/dashboard/billing")
    }
    throw new ApiError(
      response.status,
      data?.error || data?.message || `GasHisab API request failed (${response.status}) for ${path}`,
      data?.code
    )
  }
  return data as T
}

/** Unique idempotency key for one logical write (safe to retry with). */
export function newIdempotencyKey(prefix: string): string {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  return `${prefix}-${random}`
}

/**
 * One logical payment attempt and the idempotency key minted for it.
 * Hold it in a ref across submits of the same form: a retry after an
 * uncertain failure (network drop / lost response — the server may
 * already have committed) MUST reuse the same key so the server
 * replays instead of recording a second payment. `fingerprint`
 * identifies the attempt (target + amount + method + any other
 * payload fields); editing any of them is a genuinely new operation
 * and mints a fresh key. Clear the ref on success so the next
 * payment — even an identical one — is a new operation.
 */
export interface IdempotencyAttempt {
  fingerprint: string
  key: string
}

export function idempotencyKeyForAttempt(
  current: IdempotencyAttempt | null,
  fingerprint: string,
  prefix: string
): IdempotencyAttempt {
  return current?.fingerprint === fingerprint
    ? current
    : { fingerprint, key: newIdempotencyKey(prefix) }
}

/**
 * Persisted pending attempts — for chained create+pay flows.
 *
 * A ref-held attempt dies with its form: when the create succeeds but
 * the paid-now payment fails (possibly committed server-side with the
 * response lost), the form closes and the dealer retries from a list /
 * account form, which would mint a NEW key and double-record the
 * payment. So these attempts live in sessionStorage, keyed by
 * `prefix + fingerprint`: the retry surface recomputes the same
 * fingerprint (same target + material payload fields) and reuses the
 * same key, even after a page reload. Editing a material field
 * changes the fingerprint and mints a fresh key; success clears the
 * entry so the next identical payment is a new operation.
 *
 * Fingerprints must therefore contain ONLY the material fields both
 * surfaces share (target, amount/quantity, method/bucket). Fields
 * that differ by construction between the chained origin and the
 * retry surface (receipt id, payment timing, note text) stay out:
 * reusing the key replays the original record, which is the truth.
 *
 * sessionStorage (not localStorage) scopes entries to the tab
 * session — they survive reloads but not a closed tab, and hold no
 * amounts or customer data beyond the fingerprint the form itself
 * computed. When storage is unavailable/blocked, an in-memory copy
 * still covers form-unmount retries within the page session.
 */
export interface IdempotencyStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

const PENDING_ATTEMPTS_STORAGE_KEY = "gashisab:pending-idempotency-attempts:v1"
/** Oldest entries are evicted past this many pending attempts. */
const MAX_PENDING_ATTEMPTS = 100

type PendingAttempts = Record<string, { key: string; at: number }>

const memoryPendingAttempts: PendingAttempts = {}

function defaultIdempotencyStorage(): IdempotencyStorage | null {
  try {
    return typeof window !== "undefined" ? window.sessionStorage : null
  } catch {
    return null
  }
}

function readPendingAttempts(storage: IdempotencyStorage | null): PendingAttempts {
  let stored: PendingAttempts = {}
  try {
    const raw = storage?.getItem(PENDING_ATTEMPTS_STORAGE_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : null
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      for (const [id, entry] of Object.entries(parsed)) {
        const candidate = entry as { key?: unknown; at?: unknown } | null
        if (candidate && typeof candidate.key === "string" && candidate.key !== "") {
          stored[id] = {
            key: candidate.key,
            at: typeof candidate.at === "number" ? candidate.at : 0,
          }
        }
      }
    }
  } catch {
    stored = {}
  }
  // In-memory entries are at least as fresh as stored ones (they are
  // written on every mutation, storage only when it accepts writes).
  return { ...stored, ...memoryPendingAttempts }
}

function writePendingAttempts(
  storage: IdempotencyStorage | null,
  pending: PendingAttempts
): void {
  for (const id of Object.keys(memoryPendingAttempts)) delete memoryPendingAttempts[id]
  Object.assign(memoryPendingAttempts, pending)
  try {
    if (Object.keys(pending).length === 0) {
      storage?.removeItem(PENDING_ATTEMPTS_STORAGE_KEY)
    } else {
      storage?.setItem(PENDING_ATTEMPTS_STORAGE_KEY, JSON.stringify(pending))
    }
  } catch {
    // Blocked/full storage: the in-memory copy above still applies.
  }
}

const pendingAttemptId = (prefix: string, fingerprint: string) => `${prefix}\n${fingerprint}`

/**
 * The pending attempt for this fingerprint, minting + persisting a
 * key on first use. Call BEFORE the request so the key survives a
 * lost response, a closed form and a page reload.
 */
export function persistedIdempotencyAttempt(
  fingerprint: string,
  prefix: string,
  storage: IdempotencyStorage | null = defaultIdempotencyStorage()
): IdempotencyAttempt {
  const pending = readPendingAttempts(storage)
  const id = pendingAttemptId(prefix, fingerprint)
  const existing = pending[id]
  if (existing) return { fingerprint, key: existing.key }
  const attempt = { fingerprint, key: newIdempotencyKey(prefix) }
  pending[id] = { key: attempt.key, at: Date.now() }
  const ids = Object.keys(pending)
  if (ids.length > MAX_PENDING_ATTEMPTS) {
    ids
      .sort((a, b) => pending[a]!.at - pending[b]!.at)
      .slice(0, ids.length - MAX_PENDING_ATTEMPTS)
      .forEach((staleId) => delete pending[staleId])
  }
  writePendingAttempts(storage, pending)
  return attempt
}

/**
 * Drop a pending attempt after the server confirms success. Pass the
 * attempt's key so a newer attempt for the same fingerprint (minted
 * after an edit) is never cleared by an older request finishing late.
 */
export function clearPersistedIdempotencyAttempt(
  prefix: string,
  fingerprint: string,
  key?: string,
  storage: IdempotencyStorage | null = defaultIdempotencyStorage()
): void {
  const pending = readPendingAttempts(storage)
  const id = pendingAttemptId(prefix, fingerprint)
  if (!pending[id] || (key !== undefined && pending[id].key !== key)) return
  delete pending[id]
  writePendingAttempts(storage, pending)
}

/**
 * Convert a dealer-typed taka string ("1450", "1450.50") to integer
 * poisha with pure integer math — never floats. Returns null when the
 * text is not a valid non-negative amount.
 */
export function takaToPoisha(value: string): number | null {
  const cleaned = value.replace(/[,\s]/g, "").trim()
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null
  const [takaPart, poishaPart = ""] = cleaned.split(".")
  const poisha = Number(takaPart) * 100 + Number(poishaPart.padEnd(2, "0"))
  return Number.isSafeInteger(poisha) ? poisha : null
}

/** Poisha → editable taka string for prefilling a money input. */
export function poishaToTakaInput(poisha: number): string {
  const taka = Math.trunc(poisha / 100)
  const rest = Math.abs(poisha % 100)
  return rest === 0 ? String(taka) : `${taka}.${String(rest).padStart(2, "0")}`
}

export type PaymentMethod = "cash" | "bkash" | "nagad" | "bank" | "other"
export const PAYMENT_METHODS: PaymentMethod[] = ["cash", "bkash", "nagad", "bank", "other"]

// ---------- catalog ----------

export interface Product {
  _id: string
  /** Legacy cylinder identity — absent on accessories. */
  brand?: string
  cylinderSizeKg?: number
  purchasePrice: number
  sellingPrice: number
  status: string
  kind: string
  sku?: string
  nameEn?: string
  nameBn?: string
  brandId?: string
  cylinderSizeId?: string
}

/** All products of the business (catalog list is unpaginated). */
export async function fetchProducts(signal?: AbortSignal): Promise<Product[]> {
  const data = await tenantRequest<{ products: Product[] }>("GET", "/api/catalog/products", undefined, signal)
  return Array.isArray(data.products) ? data.products : []
}

/**
 * Catalog reference entries (brands / cylinder sizes) are hybrid: the
 * tenant list returns platform-shared entries (`scope: "shared"`,
 * businessId null) PLUS this business's own custom entries. Writes are
 * tenant-only — the backend forces scope "business" on POST /brands and
 * POST /cylinder-sizes; shared writes need a platform admin.
 */
export interface CatalogBrand {
  _id: string
  scope: "shared" | "business"
  businessId?: string | null
  code: string
  nameEn: string
  nameBn?: string
  logoUrl?: string
  status: string
}

export interface CylinderSize {
  _id: string
  scope: "shared" | "business"
  businessId?: string | null
  code: string
  capacityGrams: number
  tareWeightGrams?: number
  segment?: string
  labelEn: string
  labelBn?: string
  sortOrder?: number
  status: string
}

/** Shared + own brands visible to this business. */
export async function fetchBrands(signal?: AbortSignal): Promise<CatalogBrand[]> {
  const data = await tenantRequest<{ brands: CatalogBrand[] }>("GET", "/api/catalog/brands", undefined, signal)
  return Array.isArray(data.brands) ? data.brands : []
}

/** Shared + own cylinder sizes visible to this business. */
export async function fetchCylinderSizes(signal?: AbortSignal): Promise<CylinderSize[]> {
  const data = await tenantRequest<{ cylinderSizes: CylinderSize[] }>(
    "GET",
    "/api/catalog/cylinder-sizes",
    undefined,
    signal
  )
  return Array.isArray(data.cylinderSizes) ? data.cylinderSizes : []
}

/** Create a business-owned brand. `code` is the stable lowercase key. */
export async function createBrand(input: {
  code: string
  nameEn: string
  nameBn?: string
}): Promise<CatalogBrand> {
  const data = await tenantRequest<{ brand: CatalogBrand }>("POST", "/api/catalog/brands", input)
  return data.brand
}

/** Create a business-owned cylinder size. Capacity is whole grams. */
export async function createCylinderSize(input: {
  code: string
  capacityGrams: number
  labelEn: string
  labelBn?: string
  segment?: string
}): Promise<CylinderSize> {
  const data = await tenantRequest<{ cylinderSize: CylinderSize }>(
    "POST",
    "/api/catalog/cylinder-sizes",
    input
  )
  return data.cylinderSize
}

/**
 * Create a product. The backend schema still requires the legacy pair
 * (`brand` string + `cylinderSizeKg`) alongside the v2 references
 * (`brandId` + `cylinderSizeId`), and prices are integer poisha.
 */
export async function createProduct(input: {
  kind?: string
  brandId?: string
  cylinderSizeId?: string
  brand?: string
  cylinderSizeKg?: number
  purchasePrice: number
  sellingPrice: number
  sku?: string
  nameEn?: string
  nameBn?: string
  status?: string
}): Promise<Product> {
  const data = await tenantRequest<{ product: Product }>("POST", "/api/catalog/products", input)
  return data.product
}

/**
 * Update a product (PATCH /api/catalog/products/:id — the backend keeps
 * every field that is not sent). Prices are integer poisha, same as
 * create. Sending `status: "inactive"` is the catalog's removal path:
 * sales, purchases and refill all pick active products only, so an
 * inactive product drops out of every flow while its history stays.
 */
export async function updateProduct(
  productId: string,
  input: {
    purchasePrice?: number
    sellingPrice?: number
    sku?: string
    nameEn?: string
    nameBn?: string
    status?: string
  }
): Promise<Product> {
  const data = await tenantRequest<{ product: Product }>(
    "PATCH",
    `/api/catalog/products/${productId}`,
    input
  )
  return data.product
}

// ---------- customers ----------

export interface CustomerLocation {
  lat?: number
  lng?: number
  mapsUrl?: string
}

export interface Customer {
  _id: string
  name: string
  phone?: string
  mobile?: string
  address?: string
  notes?: string
  location?: CustomerLocation
  /** আগের বাকি — due carried over from before GasHisab (poisha). */
  openingDuePoisha?: number
  openingDueRemainingPoisha?: number
  outstandingDuePoisha?: number
  status: string
  createdAt: string
}

/** The one Maps link for a customer pin — pasted link wins, else coordinates. */
export function customerMapsUrl(customer: Customer): string | null {
  const loc = customer.location
  if (!loc) return null
  if (loc.mapsUrl) return loc.mapsUrl
  if (typeof loc.lat === "number" && typeof loc.lng === "number") {
    return `https://www.google.com/maps/search/?api=1&query=${loc.lat},${loc.lng}`
  }
  return null
}

export interface CustomerDue {
  customerId: string
  salesCount: number
  salesWithDue: number
  totalSoldPoisha: number
  totalPaidPoisha: number
  outstandingDuePoisha: number
  openingDuePoisha?: number
  openingDuePaidPoisha?: number
  openingDueRemainingPoisha?: number
}

export interface Paged<T> {
  page: number
  limit: number
  total: number
  totalPages: number
}

export async function fetchCustomers(params?: {
  search?: string
  page?: number
  limit?: number
  signal?: AbortSignal
}): Promise<Paged<Customer> & { customers: Customer[] }> {
  const query = new URLSearchParams()
  if (params?.search) query.set("search", params.search)
  query.set("page", String(params?.page ?? 1))
  query.set("limit", String(params?.limit ?? 50))
  return tenantRequest("GET", `/api/customers?${query}`, undefined, params?.signal)
}

export async function createCustomer(input: {
  name: string
  mobile?: string
  address?: string
  notes?: string
  location?: CustomerLocation | null
  /** আগের বাকি in integer poisha (optional). */
  openingDuePoisha?: number
}): Promise<Customer> {
  const data = await tenantRequest<{ customer: Customer }>("POST", "/api/customers", input)
  return data.customer
}

export async function updateCustomer(
  customerId: string,
  input: {
    name: string
    mobile?: string
    address?: string
    notes?: string
    location?: CustomerLocation | null
  }
): Promise<Customer> {
  const data = await tenantRequest<{ customer: Customer }>("PATCH", `/api/customers/${customerId}`, input)
  return data.customer
}

/** Collect আগের বাকি (opening due) payment for a customer. */
export async function recordOpeningDuePayment(
  customerId: string,
  input: { amountPoisha: number; method: PaymentMethod; idempotencyKey: string }
): Promise<void> {
  await tenantRequest("POST", `/api/customers/${customerId}/opening-due/payments`, input)
}

export async function deactivateCustomer(customerId: string): Promise<Customer> {
  const data = await tenantRequest<{ customer: Customer }>(
    "POST",
    `/api/customers/${customerId}/deactivate`,
    {}
  )
  return data.customer
}

export async function fetchCustomerDue(customerId: string, signal?: AbortSignal): Promise<CustomerDue> {
  return tenantRequest<CustomerDue>("GET", `/api/customers/${customerId}/due`, undefined, signal)
}

/**
 * Dues for a whole page of customers in ONE request
 * (GET /api/customers/due/batch?ids=a,b,c → { dues }). Empty input
 * short-circuits without a request. Callers map by `customerId`;
 * a customer missing from the response is "unknown", never zero.
 */
export async function fetchCustomerDuesBatch(
  customerIds: string[],
  signal?: AbortSignal
): Promise<CustomerDue[]> {
  const ids = [...new Set(customerIds.filter(Boolean))]
  if (ids.length === 0) return []
  const data = await tenantRequest<{ dues: CustomerDue[] }>(
    "GET",
    `/api/customers/due/batch?ids=${encodeURIComponent(ids.join(","))}`,
    undefined,
    signal
  )
  return Array.isArray(data.dues) ? data.dues : []
}

export interface CustodyBreakdownEntry {
  brand: string
  cylinderSizeKg: number
  count: number
}

export interface CustomerCustody {
  customerId: string
  totalOut: number
  breakdown: CustodyBreakdownEntry[]
  oldestOutDate: string | null
}

export interface BottlesOutRow {
  customerId: string
  name: string
  phone: string | null
  status: string
  totalOut: number
  breakdown: CustodyBreakdownEntry[]
  oldestOutDate: string | null
}

export async function fetchCustomerCustody(
  customerId: string,
  signal?: AbortSignal
): Promise<CustomerCustody> {
  return tenantRequest<CustomerCustody>(
    "GET",
    `/api/customers/${customerId}/custody`,
    undefined,
    signal
  )
}

export async function fetchBottlesOut(
  signal?: AbortSignal
): Promise<{ customers: BottlesOutRow[]; totalBottlesOut: number }> {
  return tenantRequest("GET", "/api/customers/custody/bottles-out", undefined, signal)
}

export async function fetchCustomerSales(
  customerId: string,
  signal?: AbortSignal
): Promise<Paged<Sale> & { sales: Sale[] }> {
  return tenantRequest("GET", `/api/customers/${customerId}/sales?limit=50`, undefined, signal)
}

export async function fetchCustomerPayments(
  customerId: string,
  signal?: AbortSignal
): Promise<Paged<SalePayment> & { payments: SalePayment[] }> {
  return tenantRequest("GET", `/api/customers/${customerId}/payments?limit=50`, undefined, signal)
}

// ---------- sales ----------

/** Which stock bucket a sale line draws from: brand-new cylinders or refilled (exchange) stock. */
export type SaleLineSource = "new" | "refill"

export interface SaleItem {
  _id?: string
  productId: string
  kind: string
  /** Cylinder snapshot — absent on accessory lines (they carry `name`). */
  brand?: string
  cylinderSizeKg?: number
  name?: string
  quantity: number
  source?: SaleLineSource
  returnedEmptyQty?: number
  unitPrice: number
  lineTotal: number
}

export interface Sale {
  _id: string
  customerId?: string | null
  customerName?: string | null
  customerPhone?: string | null
  invoiceNumber: string
  saleDate: string
  items: SaleItem[]
  subtotal: number
  discount: number
  total: number
  paidAmount: number
  dueAmount: number
  status: "unpaid" | "partially_paid" | "paid" | "cancelled"
  note?: string
  /** Who made this sale (owner or staff name) — absent on older rows. */
  soldByName?: string | null
  createdAt: string
}

export interface SalePayment {
  _id: string
  saleId?: string
  customerId?: string
  amount: number
  method: PaymentMethod
  paidAt?: string
  reference?: string
  note?: string
  /** Who collected this payment (owner or staff name) — absent on older rows. */
  receivedByName?: string | null
  createdAt: string
}

export async function fetchSales(params?: {
  customerId?: string
  status?: string
  signal?: AbortSignal
}): Promise<Sale[]> {
  const query = new URLSearchParams()
  if (params?.customerId) query.set("customerId", params.customerId)
  if (params?.status) query.set("status", params.status)
  const suffix = query.toString() ? `?${query}` : ""
  const data = await tenantRequest<{ sales: Sale[] }>("GET", `/api/sales${suffix}`, undefined, params?.signal)
  return Array.isArray(data.sales) ? data.sales : []
}

export async function fetchSalePayments(saleId: string, signal?: AbortSignal): Promise<SalePayment[]> {
  const data = await tenantRequest<{ payments: SalePayment[] }>(
    "GET",
    `/api/sales/${saleId}/payments`,
    undefined,
    signal
  )
  return Array.isArray(data.payments) ? data.payments : []
}

export interface SaleItemInput {
  productId: string
  quantity: number
  unitSellingPricePoisha: number
  /** Stock bucket for this line; the backend defaults to "new". */
  source?: SaleLineSource
  returnedEmptyQty?: number
}

export async function createSale(input: {
  customerId?: string
  /** Omit it — the server auto-generates the invoice number. */
  invoiceNumber?: string
  saleDate?: string
  items: SaleItemInput[]
  note?: string
  idempotencyKey: string
}): Promise<Sale> {
  const data = await tenantRequest<{ sale: Sale }>("POST", "/api/sales", input)
  return data.sale
}

export async function recordSalePayment(
  saleId: string,
  input: { amountPoisha: number; method: PaymentMethod; idempotencyKey: string; note?: string }
): Promise<SalePayment> {
  const data = await tenantRequest<{ payment: SalePayment }>("POST", `/api/sales/${saleId}/payments`, input)
  return data.payment
}

// ---------- suppliers & purchases ----------

/**
 * One refill brand authorization on a supplier. `brand` is the legacy
 * brand-code string (lowercased by the backend); `brandId` optionally
 * references a shared-or-own catalog Brand. The refill service accepts
 * a line when EITHER matches the product, so the UI sends both.
 */
export interface SupplierBrandAuthorization {
  brand: string
  brandId?: string
  status: string
}

export interface Supplier {
  _id: string
  name: string
  mobile?: string
  contact?: { phone?: string; email?: string }
  address?: string
  notes?: string
  brandAuthorizations: SupplierBrandAuthorization[]
  status: string
  createdAt: string
}

export interface SupplierBalance {
  supplierId: string
  purchase: { obligationsPoisha: number; paidPoisha: number; outstandingDuePoisha: number }
  refill: { paidPoisha: number; paymentCount: number }
  totalSupplierPaymentsPoisha: number
  combined: false
}

export async function fetchSuppliers(params?: {
  search?: string
  page?: number
  limit?: number
  signal?: AbortSignal
}): Promise<Paged<Supplier> & { suppliers: Supplier[] }> {
  const query = new URLSearchParams({
    page: String(params?.page ?? 1),
    limit: String(params?.limit ?? 100),
  })
  if (params?.search) query.set("search", params.search)
  return tenantRequest("GET", `/api/suppliers?${query}`, undefined, params?.signal)
}

/**
 * Every supplier, page by page (100/page, sequential) — for dropdowns
 * and name lookups that must not silently stop at the first 100.
 * Bounded: past MAX_ALL_PAGES it throws instead of truncating, so the
 * caller shows its partial/error state rather than a short list that
 * looks complete.
 */
const MAX_ALL_PAGES = 100

export async function fetchAllSuppliers(signal?: AbortSignal): Promise<Supplier[]> {
  const first = await fetchSuppliers({ page: 1, limit: 100, signal })
  const suppliers = [...(first.suppliers ?? [])]
  const totalPages = first.totalPages ?? 1
  if (totalPages > MAX_ALL_PAGES) {
    throw new Error(`Too many supplier pages (${totalPages}) to load completely.`)
  }
  for (let page = 2; page <= totalPages; page += 1) {
    const next = await fetchSuppliers({ page, limit: 100, signal })
    suppliers.push(...(next.suppliers ?? []))
  }
  return suppliers
}

export interface SupplierInput {
  name: string
  mobile?: string
  email?: string
  address?: string
  notes?: string
  brandAuthorizations?: { brand: string; brandId?: string; status?: "active" | "inactive" }[]
}

export async function createSupplier(input: SupplierInput): Promise<Supplier> {
  const data = await tenantRequest<{ supplier: Supplier }>("POST", "/api/suppliers", input)
  return data.supplier
}

/** Partial supplier update (PATCH /api/suppliers/:id) — only the given fields change. */
export async function updateSupplier(
  supplierId: string,
  input: Partial<SupplierInput> & { status?: string }
): Promise<Supplier> {
  const data = await tenantRequest<{ supplier: Supplier }>(
    "PATCH",
    `/api/suppliers/${supplierId}`,
    input
  )
  return data.supplier
}

export async function fetchSupplierBalance(supplierId: string, signal?: AbortSignal): Promise<SupplierBalance> {
  const data = await tenantRequest<{ balance: SupplierBalance }>(
    "GET",
    `/api/suppliers/${supplierId}/balance`,
    undefined,
    signal
  )
  return data.balance
}

/**
 * Balances for a whole page of suppliers in ONE request
 * (GET /api/suppliers/balance/batch?ids=a,b,c → { balances }).
 * Empty input short-circuits; map by `supplierId` — a missing
 * supplier is "unknown", never zero.
 */
export async function fetchSupplierBalancesBatch(
  supplierIds: string[],
  signal?: AbortSignal
): Promise<SupplierBalance[]> {
  const ids = [...new Set(supplierIds.filter(Boolean))]
  if (ids.length === 0) return []
  const data = await tenantRequest<{ balances: SupplierBalance[] }>(
    "GET",
    `/api/suppliers/balance/batch?ids=${encodeURIComponent(ids.join(","))}`,
    undefined,
    signal
  )
  return Array.isArray(data.balances) ? data.balances : []
}

export interface PurchaseItem {
  _id?: string
  productId: string
  kind: string
  quantity: number
  unitCostPoisha: number
  sellingPricePoisha: number
  lineTotalPoisha: number
}

export interface Purchase {
  _id: string
  supplierId: string
  purchaseNumber?: string
  purchasedAt: string
  items: PurchaseItem[]
  totalAmountPoisha: number
  totalSellingPoisha: number
  paymentStatus: "unpaid" | "partially_paid" | "paid"
  amountPaidPoisha: number
  amountDuePoisha: number
  status: string
  note?: string
  createdAt: string
}

export interface SupplierPayment {
  _id: string
  supplierId?: string
  batchId?: string
  receiptId?: string
  amountPoisha: number
  method: PaymentMethod
  sourceType?: string
  timing?: RefillPaymentTiming
  paidAt?: string
  reference?: string
  note?: string
  createdAt: string
}

export async function fetchPurchases(params?: { supplierId?: string; signal?: AbortSignal }): Promise<Purchase[]> {
  const query = new URLSearchParams()
  if (params?.supplierId) query.set("supplierId", params.supplierId)
  const suffix = query.toString() ? `?${query}` : ""
  const data = await tenantRequest<{ purchases: Purchase[] }>("GET", `/api/purchases${suffix}`, undefined, params?.signal)
  return Array.isArray(data.purchases) ? data.purchases : []
}

export async function fetchPurchasePayments(purchaseId: string, signal?: AbortSignal): Promise<SupplierPayment[]> {
  const data = await tenantRequest<{ payments: SupplierPayment[] }>(
    "GET",
    `/api/purchases/${purchaseId}/payments`,
    undefined,
    signal
  )
  return Array.isArray(data.payments) ? data.payments : []
}

export async function createPurchase(input: {
  supplierId: string
  purchaseNumber?: string
  purchasedAt?: string
  items: { productId: string; quantity: number; unitCostPoisha: number; sellingPricePoisha: number }[]
  note?: string
  idempotencyKey: string
}): Promise<Purchase> {
  const data = await tenantRequest<{ purchase: Purchase }>("POST", "/api/purchases", input)
  return data.purchase
}

export async function recordPurchasePayment(
  purchaseId: string,
  input: { amountPoisha: number; method: PaymentMethod; idempotencyKey: string; note?: string }
): Promise<SupplierPayment> {
  const data = await tenantRequest<{ payment: SupplierPayment }>(
    "POST",
    `/api/purchases/${purchaseId}/payments`,
    input
  )
  return data.payment
}

// ---------- reports (Step 9) ----------

export interface ReportData<TItem, TTotals> extends Paged<TItem> {
  type: string
  from: string | null
  to: string | null
  items: TItem[]
  totals: TTotals
}

export async function fetchReport<TItem, TTotals>(params: {
  type: string
  from?: string
  to?: string
  page?: number
  limit?: number
  signal?: AbortSignal
}): Promise<ReportData<TItem, TTotals>> {
  const query = new URLSearchParams()
  if (params.from) query.set("from", params.from)
  if (params.to) query.set("to", params.to)
  query.set("page", String(params.page ?? 1))
  query.set("limit", String(params.limit ?? 50))
  const data = await tenantRequest<{ report: ReportData<TItem, TTotals> }>(
    "GET",
    `/api/reports/${params.type}?${query}`,
    undefined,
    params.signal
  )
  return data.report
}

export interface MonthlyReportDay {
  date: string
  day: number
  salesCount: number
  cylinderQty: number
  emptyReturnedQty: number
  salesAmountPoisha: number
  collectedPoisha: number
  expensePoisha: number
}

export interface MonthlyReport {
  month: string
  days: MonthlyReportDay[]
  brands: MonthlyBrand[]
  totals: {
    salesCount: number
    salesAmountPoisha: number
    paidOnSalesPoisha: number
    newDuePoisha: number
    cylinderQty: number
    fullRefillQty: number
    newCylinderQty: number
    emptyReturnedQty: number
    accessoryQty: number
    collectedPoisha: number
    expensePoisha: number
    estimatedProfitPoisha: number
  }
}

/** পুরো মাসের complete hisab (owner/admin). month = YYYY-MM. */
export async function fetchMonthlyReport(
  month: string,
  signal?: AbortSignal
): Promise<MonthlyReport> {
  const data = await tenantRequest<{ monthly: MonthlyReport }>(
    "GET",
    `/api/reports/monthly?month=${encodeURIComponent(month)}`,
    undefined,
    signal
  )
  return data.monthly
}

/**
 * Every current-stock row, page by page (100/page, sequential) — the
 * report endpoint is paginated, so a single limit=100/200 read used to
 * silently drop products past that count (wrong availability hints,
 * missing low-stock warnings). Bounded like fetchAllSuppliers: past
 * the cap it throws rather than returning a short list as if complete.
 * `totals` come from the first page (they cover the whole report).
 */
export async function fetchCurrentStockAll(signal?: AbortSignal): Promise<{
  rows: StockRow[]
  totals: StockTotals
  total: number
}> {
  const first = await fetchReport<StockRow, StockTotals>({
    type: "current-stock",
    page: 1,
    limit: 100,
    signal,
  })
  const rows = [...(first.items ?? [])]
  const totalPages = first.totalPages ?? 1
  if (totalPages > MAX_ALL_PAGES) {
    throw new Error(`Too many stock pages (${totalPages}) to load completely.`)
  }
  for (let page = 2; page <= totalPages; page += 1) {
    const next = await fetchReport<StockRow, StockTotals>({
      type: "current-stock",
      page,
      limit: 100,
      signal,
    })
    rows.push(...(next.items ?? []))
  }
  return { rows, totals: first.totals, total: first.total ?? rows.length }
}

export interface StockRow {
  _id: string
  productId: string
  fullQty: number
  emptyQty: number
  damagedQty: number
  rejectedQty: number
  newQty: number
  accessoryQty?: number
}

export interface StockTotals {
  fullQty: number
  emptyQty: number
  damagedQty: number
  rejectedQty: number
  newQty: number
  accessoryQty?: number
}

export interface LowStockItem {
  productId: string
  brand: string
  cylinderSizeKg: number
  /** Full cylinders that can be sold right now (brand-new + refilled full). */
  sellable: number
}

/** At or below this many sellable full cylinders, a product is "running low". */
export const LOW_STOCK_THRESHOLD = 5

/**
 * Products whose sellable full stock (new + refilled full) is at or
 * below LOW_STOCK_THRESHOLD, emptiest first. Reads the same
 * current-stock report + product list the Stock page uses; throws on
 * failure so callers can degrade silently.
 */
export async function fetchLowStock(signal?: AbortSignal): Promise<LowStockItem[]> {
  const [stock, products] = await Promise.all([
    fetchCurrentStockAll(signal),
    fetchProducts(signal),
  ])
  const byId = new Map(products.map((product) => [product._id, product]))
  return stock.rows
    .filter((row) => byId.get(row.productId)?.kind !== "accessory")
    .map((row) => {
      const product = byId.get(row.productId)
      return {
        productId: row.productId,
        brand: product?.brand ?? "—",
        cylinderSizeKg: product?.cylinderSizeKg ?? 0,
        sellable: row.newQty + row.fullQty,
      }
    })
    .filter((item) => item.sellable <= LOW_STOCK_THRESHOLD)
    .sort((a, b) => a.sellable - b.sellable)
}

export interface StockMovementRow {
  _id: string
  productId: string
  movementType: string
  quantity: number
  stockBucket: "full" | "empty" | "damaged" | "rejected" | "new" | "accessory"
  direction: "in" | "out"
  sourceType?: string
  reference?: string
  note?: string
  reason?: string
  createdAt: string
  createdByName?: string | null
  balanceBefore?: number
  balanceAfter?: number
  brand?: string | null
  cylinderSizeKg?: number | null
  productName?: string
}

/** One-time opening stock for a product whose refill buckets are empty. */
export async function recordOpeningStock(input: {
  productId: string
  quantities: { full: number; empty: number; damaged: number; rejected: number }
  idempotencyKey: string
  note?: string
}): Promise<{ stock: StockRow | null; idempotentReplay?: boolean }> {
  return tenantRequest("POST", "/api/inventory/opening-stock", input)
}

/** Buckets a manual adjustment may touch — "new" is purchase-only by design. */
export type StockAdjustmentBucket = "full" | "empty" | "damaged" | "rejected" | "accessory"

/**
 * Manual stock correction for ONE refill bucket: `delta` is a signed
 * non-zero integer (+ adds, − removes) and a written `reason` is
 * required — the backend records it as an auditable stock movement.
 */
export async function recordStockAdjustment(input: {
  productId: string
  bucket: StockAdjustmentBucket
  delta: number
  reason: string
  idempotencyKey: string
}): Promise<{ stock: StockRow | null; idempotentReplay?: boolean }> {
  return tenantRequest("POST", "/api/inventory/adjustments", input)
}

// ---------- refill ----------

export interface RefillRate {
  _id: string
  supplierId: string
  productId: string
  brand: string
  cylinderSizeKg: number
  unitRatePoisha: number
  effectiveFrom: string
  createdAt: string
}

export interface RefillBatchItem {
  _id: string
  productId: string
  brand: string
  cylinderSizeKg: number
  dispatchedQty: number
  receivedQty: number
  rateId: string
  unitRatePoisha: number
}

export interface RefillBatch {
  _id: string
  supplierId: string
  dispatchNumber: string
  brand: string
  dispatchedAt: string
  items: RefillBatchItem[]
  status: "dispatched" | "partially_received" | "received"
  createdAt: string
}

export interface RefillReceiptItem {
  _id?: string
  batchItemId: string
  productId: string
  brand: string
  cylinderSizeKg: number
  fullQty: number
  rejectedQty: number
  damagedQty: number
  unitRatePoisha: number
  chargePoisha: number
}

export interface RefillReceipt {
  _id: string
  supplierId: string
  batchId: string
  receivedAt: string
  items: RefillReceiptItem[]
  note?: string
  createdAt: string
}

export interface RefillAccountSummary {
  refillChargesPoisha: number
  replacementChargesPoisha: number
  paymentsPoisha: number
  balancePoisha: number
  totalChargesPoisha: number
  batchPaymentsPoisha: number
  advancePaymentsPoisha: number
  advanceAppliedPoisha: number
  advanceBalancePoisha: number
  duePoisha: number
}

/** A batch as the list endpoint returns it: snapshots + supplier name + totals. */
export interface RefillBatchListItem extends RefillBatch {
  supplierName: string | null
  totals: { dispatchedQty: number; receivedQty: number; remainingQty: number }
}

export type RefillIssueCondition = "rejected" | "damaged"
export type RefillIssueAction = "replace" | "return" | "hold"

export interface RefillIssueResolution {
  _id: string
  supplierId: string
  batchId: string
  receiptId: string
  receiptItemId: string
  supersedesResolutionId?: string
  productId: string
  condition: RefillIssueCondition
  quantity: number
  action: RefillIssueAction
  replacementChargePoisha?: number
  createdAt: string
}

export interface RefillReplacementReceipt {
  _id: string
  supplierId: string
  batchId: string
  resolutionId: string
  productId: string
  condition: RefillIssueCondition
  quantity: number
  chargePoisha: number
  receivedAt: string
  note?: string
  createdAt: string
}

/** Batch detail: the batch plus its full audit trail. */
export interface RefillBatchDetail extends RefillBatchListItem {
  receipts: RefillReceipt[]
  issues: RefillIssueResolution[]
  replacementReceipts: RefillReplacementReceipt[]
  payments: SupplierPayment[]
}

export async function fetchRefillRates(params?: {
  supplierId?: string
  productId?: string
  page?: number
  limit?: number
  signal?: AbortSignal
}): Promise<Paged<RefillRate> & { rates: RefillRate[] }> {
  const query = new URLSearchParams()
  if (params?.supplierId) query.set("supplierId", params.supplierId)
  if (params?.productId) query.set("productId", params.productId)
  query.set("page", String(params?.page ?? 1))
  query.set("limit", String(params?.limit ?? 100))
  return tenantRequest("GET", `/api/refill-rates?${query}`, undefined, params?.signal)
}

export async function fetchRefillBatches(params?: {
  supplierId?: string
  status?: string
  page?: number
  limit?: number
  signal?: AbortSignal
}): Promise<Paged<RefillBatchListItem> & { batches: RefillBatchListItem[] }> {
  const query = new URLSearchParams()
  if (params?.supplierId) query.set("supplierId", params.supplierId)
  if (params?.status) query.set("status", params.status)
  query.set("page", String(params?.page ?? 1))
  query.set("limit", String(params?.limit ?? 50))
  return tenantRequest("GET", `/api/refill-batches?${query}`, undefined, params?.signal)
}

export async function fetchRefillBatch(
  batchId: string,
  signal?: AbortSignal
): Promise<RefillBatchDetail> {
  const data = await tenantRequest<{ batch: RefillBatchDetail }>(
    "GET",
    `/api/refill-batches/${batchId}`,
    undefined,
    signal
  )
  return data.batch
}

export async function resolveRefillIssue(
  receiptId: string,
  input: {
    receiptItemId: string
    condition: RefillIssueCondition
    quantity: number
    action: RefillIssueAction
    supersedesResolutionId?: string
    replacementChargePoisha?: number
    idempotencyKey: string
  }
): Promise<RefillIssueResolution> {
  const data = await tenantRequest<{ resolution: RefillIssueResolution }>(
    "POST",
    `/api/refills/receipts/${receiptId}/issues`,
    input
  )
  return data.resolution
}

export async function recordReplacementReceipt(
  resolutionId: string,
  input: {
    idempotencyKey: string
    quantity: number
    chargePoisha?: number
    receivedAt?: string
    note?: string
  }
): Promise<RefillReplacementReceipt> {
  const data = await tenantRequest<{ replacementReceipt: RefillReplacementReceipt }>(
    "POST",
    `/api/refills/issues/${resolutionId}/replacement-receipts`,
    input
  )
  return data.replacementReceipt
}

export async function createRefillRate(input: {
  supplierId: string
  productId: string
  unitRatePoisha: number
  effectiveFrom?: string
}): Promise<RefillRate> {
  const data = await tenantRequest<{ rate: RefillRate }>("POST", "/api/refill-rates", input)
  return data.rate
}

export async function dispatchRefillBatch(input: {
  supplierId: string
  dispatchNumber: string
  items: { productId: string; quantity: number }[]
  dispatchedAt?: string
}): Promise<RefillBatch> {
  const data = await tenantRequest<{ batch: RefillBatch }>("POST", "/api/refill-batches", input)
  return data.batch
}

export async function recordRefillReceipt(
  batchId: string,
  input: {
    idempotencyKey: string
    items: { batchItemId: string; fullQty: number; rejectedQty: number; damagedQty: number }[]
    receivedAt?: string
    note?: string
  }
): Promise<RefillReceipt> {
  const data = await tenantRequest<{ receipt: RefillReceipt }>(
    "POST",
    `/api/refill-batches/${batchId}/receipts`,
    input
  )
  return data.receipt
}

export type RefillPaymentTiming = "dispatch" | "receiving" | "later"

export async function recordRefillPayment(input: {
  supplierId: string
  batchId?: string
  receiptId?: string
  amountPoisha: number
  method: PaymentMethod
  timing: RefillPaymentTiming
  idempotencyKey: string
  note?: string
}): Promise<SupplierPayment> {
  const data = await tenantRequest<{ payment: SupplierPayment }>("POST", "/api/refills/payments", input)
  return data.payment
}

export async function fetchRefillAccount(supplierId: string, signal?: AbortSignal): Promise<RefillAccountSummary> {
  const data = await tenantRequest<{ summary: RefillAccountSummary }>(
    "GET",
    `/api/refills/suppliers/${supplierId}/account`,
    undefined,
    signal
  )
  return data.summary
}

// ---------- expenses (Step 8) ----------

export interface Expense {
  _id: string
  expenseNumber: string
  categoryId: string
  category: string
  amountPoisha: number
  expenseDate: string
  method: PaymentMethod
  reference?: string
  note?: string
  status: "posted" | "voided"
  voidReason?: string
  createdAt: string
}

export interface ExpenseCategory {
  _id: string
  name: string
  isDefault: boolean
  status: string
}

export async function fetchExpenses(params?: {
  month?: string
  categoryId?: string
  status?: string
  page?: number
  signal?: AbortSignal
}): Promise<Paged<Expense> & { expenses: Expense[]; totalAmountPoisha: number }> {
  const query = new URLSearchParams()
  if (params?.month) query.set("month", params.month)
  if (params?.categoryId) query.set("categoryId", params.categoryId)
  if (params?.status) query.set("status", params.status)
  query.set("page", String(params?.page ?? 1))
  query.set("limit", "100")
  return tenantRequest("GET", `/api/expenses?${query}`, undefined, params?.signal)
}

export async function createExpense(input: {
  categoryId: string
  amountPoisha: number
  expenseDate?: string
  method: PaymentMethod
  note?: string
  reference?: string
  idempotencyKey: string
}): Promise<Expense> {
  const data = await tenantRequest<{ expense: Expense }>("POST", "/api/expenses", input)
  return data.expense
}

export async function voidExpense(expenseId: string, reason?: string): Promise<Expense> {
  const data = await tenantRequest<{ expense: Expense }>("POST", `/api/expenses/${expenseId}/void`, {
    reason,
  })
  return data.expense
}

export async function fetchExpenseCategories(signal?: AbortSignal): Promise<ExpenseCategory[]> {
  const data = await tenantRequest<{ categories: ExpenseCategory[] }>(
    "GET",
    "/api/expense-categories",
    undefined,
    signal
  )
  return Array.isArray(data.categories) ? data.categories : []
}

export async function createExpenseCategory(name: string): Promise<ExpenseCategory> {
  const data = await tenantRequest<{ category: ExpenseCategory }>("POST", "/api/expense-categories", { name })
  return data.category
}

// ---------- business profile ----------

/** The caller's first business, full profile fields included. */
export async function fetchBusinessProfile(signal?: AbortSignal): Promise<BusinessSummary> {
  return tenantBusiness()
}

export interface BusinessProfileInput {
  name?: string
  contact?: { email?: string; phone?: string }
  address?: {
    addressLine1?: string
    addressLine2?: string
    city?: string
    region?: string
    postalCode?: string
    country?: string
  }
}

/**
 * Owner-only profile update (PATCH /api/businesses/:id). The tenant
 * header tenantRequest sends is the same business id as the path, as
 * the backend requires. The slug is never editable. An empty string
 * for a contact/address field clears it server-side. Non-owners get
 * the backend's 403 as an ApiError. The per-page-load tenant cache is
 * updated in place so other components keep showing truthful values.
 */
export async function updateBusinessProfile(
  input: BusinessProfileInput
): Promise<BusinessSummary> {
  const business = await tenantBusiness()
  const data = await tenantRequest<{ business: BusinessSummary }>(
    "PATCH",
    `/api/businesses/${business._id}`,
    input
  )
  Object.assign(business, data.business)
  return data.business
}

// ---------- subscription & billing ----------

export type SubscriptionStatus = "trial" | "active" | "expired" | "cancelled"

export interface CancelRequest {
  status: "none" | "pending" | "approved" | string
  reason: string | null
  requestedAt: string | null
}

/**
 * The tenant's plan state (GET /api/subscription). New accounts start
 * on a free first month (status "trial", isTrial true); renewals move
 * currentPeriodEnd forward. daysLeft is the backend's own count of
 * whole days remaining in the current period. "expired" and
 * "cancelled" are the LOCKED states: module routes answer 403 and
 * only this billing path stays usable.
 */
export interface Subscription {
  status: SubscriptionStatus
  isTrial: boolean
  currentPeriodEnd: string
  daysLeft: number
  startedAt: string
  cancelledAt: string | null
  cancelRequest: CancelRequest
}

export async function fetchSubscription(signal?: AbortSignal): Promise<Subscription> {
  const data = await tenantRequest<{ subscription: Subscription }>(
    "GET",
    "/api/subscription",
    undefined,
    signal
  )
  return data.subscription
}

export interface CheckoutSession {
  paymentUrl: string
  transactionId: string
  amountPoisha: number
}

/**
 * Start a renewal checkout (POST /api/subscription/checkout). On
 * success the caller navigates the browser to paymentUrl. When the
 * server has no payment gateway configured yet, this throws an
 * ApiError with status 503 and code "PAYMENT_NOT_CONFIGURED" — the
 * billing page turns that into its manual-payment panel.
 */
export async function createCheckout(months: 1 | 6 | 12): Promise<CheckoutSession> {
  return tenantRequest<CheckoutSession>("POST", "/api/subscription/checkout", { months })
}

export interface SubscriptionPayment {
  transactionId?: string
  amountPoisha: number
  months: number
  status: string
  createdAt: string
  completedAt?: string | null
  method: string
  /**
   * Manual-payment claim fields — present when this payment began as a
   * dealer's TrxID claim (POST /api/subscription/claims). claimStatus is
   * "pending" until the platform admin verifies the wallet credit, then
   * "approved" (payment completes, plan extends) or "rejected".
   */
  claimStatus?: "pending" | "approved" | "rejected" | string
  payerName?: string | null
  trxId?: string
  senderNumber?: string
}

export async function fetchSubscriptionPayments(
  signal?: AbortSignal
): Promise<SubscriptionPayment[]> {
  const data = await tenantRequest<{ payments: SubscriptionPayment[] }>(
    "GET",
    "/api/subscription/payments",
    undefined,
    signal
  )
  return Array.isArray(data.payments) ? data.payments : []
}

export type ClaimMethod = "bkash" | "nagad" | "rocket"

/**
 * Submit a manual-payment claim (POST /api/subscription/claims): the
 * dealer has already Send-Money'd the owner and now reports the TrxID.
 * The payment lands as pending; the plan extends only when the admin
 * approves the claim. A TrxID that was already submitted throws an
 * ApiError with status 409 and code "CLAIM_DUPLICATE".
 */
export async function submitPaymentClaim(input: {
  months: 1 | 6 | 12
  method: ClaimMethod
  payerName: string
  trxId: string
  senderNumber: string
}): Promise<SubscriptionPayment> {
  const data = await tenantRequest<{ payment: SubscriptionPayment }>(
    "POST",
    "/api/subscription/claims",
    input
  )
  return data.payment
}

/**
 * Ask the platform admin to cancel this subscription (POST
 * /api/subscription/cancel-request). A dealer can never cancel
 * directly — this only records a pending request with an optional
 * reason; the plan keeps running until an admin approves it.
 */
export async function requestSubscriptionCancellation(reason?: string): Promise<Subscription> {
  const data = await tenantRequest<{ subscription: Subscription }>(
    "POST",
    "/api/subscription/cancel-request",
    reason ? { reason } : {}
  )
  return data.subscription
}

/** Withdraw a pending cancellation request (POST .../cancel-request/withdraw). */
export async function withdrawSubscriptionCancellation(): Promise<Subscription> {
  const data = await tenantRequest<{ subscription: Subscription }>(
    "POST",
    "/api/subscription/cancel-request/withdraw",
    {}
  )
  return data.subscription
}

// ---------- automation center (alerts & auto reports) ----------

export type AutomationNotificationType =
  | "low_stock"
  | "due_reminder"
  | "daily_report"
  | "monthly_report"

export type AutomationLevel = "info" | "warning" | "urgent"

export interface AutomationComparison {
  previousMonth?: string
  saleTotalPoisha?: number
  estimatedProfitPoisha?: number
  /** Percent change vs the previous month; null when there is no base. */
  saleChangePct: number | null
  profitChangePct: number | null
}

/**
 * Rule payload of an automation notification. Every field is optional —
 * each rule fills only its own: due reminders carry the customer + the
 * ready-to-open WhatsApp link, low stock carries the product + counts,
 * and the daily / monthly reports carry their summary flat (money is
 * integer poisha, as everywhere in this client).
 */
export interface AutomationNotificationData {
  // due reminder
  customerId?: string
  customerName?: string
  phone?: string | null
  waLink?: string | null
  duePoisha?: number
  ageDays?: number
  // low stock
  productId?: string
  productName?: string
  kind?: string
  accessoryQty?: number
  brand?: string | null
  cylinderSizeKg?: number | null
  fullQty?: number
  newQty?: number
  totalQty?: number
  threshold?: number
  // report summaries (daily keyed by `date`, monthly by `month`)
  date?: string
  month?: string
  salesCount?: number
  saleTotalPoisha?: number
  cashCollectedPoisha?: number
  newDuePoisha?: number
  expenseTotalPoisha?: number
  estimatedProfitPoisha?: number
  totalQuantitySold?: number
  cylinderQuantitySold?: number
  accessoryQuantitySold?: number
  comparison?: AutomationComparison
}

export interface AutomationNotification {
  _id: string
  type: AutomationNotificationType
  level: AutomationLevel
  title: string
  body: string
  data: AutomationNotificationData
  isRead: boolean
  createdAt: string
  updatedAt?: string
}

/**
 * Alerts for the caller's business, newest first
 * (GET /api/automation/notifications). `unreadCount` drives the topbar
 * bell badge; the list itself drives the Automation Center page.
 */
export async function fetchNotifications(params?: {
  page?: number
  limit?: number
  signal?: AbortSignal
}): Promise<
  Paged<AutomationNotification> & {
    notifications: AutomationNotification[]
    unreadCount: number
  }
> {
  const query = new URLSearchParams()
  query.set("page", String(params?.page ?? 1))
  query.set("limit", String(params?.limit ?? 50))
  return tenantRequest(
    "GET",
    `/api/automation/notifications?${query}`,
    undefined,
    params?.signal
  )
}

/** Mark one alert read (PATCH /api/automation/notifications/:id/read). */
export async function markNotificationRead(
  notificationId: string
): Promise<AutomationNotification> {
  const data = await tenantRequest<{ notification: AutomationNotification }>(
    "PATCH",
    `/api/automation/notifications/${notificationId}/read`,
    {}
  )
  return data.notification
}

/** Mark ALL alerts read — bell opened / alerts page checked, badge clears. */
export async function markAllNotificationsRead(): Promise<{ markedRead: number; unreadCount: number }> {
  return tenantRequest("PATCH", "/api/automation/notifications/read-all", {})
}

export interface AutomationRunCounts {
  lowStock: number
  dueReminders: number
  dailyReport: number
  monthlyReport: number
  total: number
}

/**
 * Run every automation rule for the caller's business right now
 * (POST /api/automation/run-now) — the Automation Center's "Check now"
 * button. Returns how many NEW notifications each rule created.
 */
export async function runAutomationsNow(): Promise<AutomationRunCounts> {
  const data = await tenantRequest<{ counts: AutomationRunCounts }>(
    "POST",
    "/api/automation/run-now",
    {}
  )
  return data.counts
}

// =====================================================================
// Platform admin APIs — a different world from the tenant calls above:
// the caller is the GasHisab platform owner (backend platformRole
// "super_admin"), NOT a business member. Requests ride the same
// same-origin proxy + session cookie, but deliberately WITHOUT any
// X-Business-Id header — admin endpoints resolve the platform role
// from the session alone and answer 403 for everyone else.
// =====================================================================

async function adminRequest<T>(
  method: "GET" | "POST" | "DELETE",
  path: string,
  body?: unknown,
  signal?: AbortSignal
): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    method,
    credentials: "include",
    headers: {
      accept: "application/json",
      ...(body !== undefined ? { "content-type": "application/json" } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal,
  })
  const data = (await response.json().catch(() => null)) as
    | (Record<string, unknown> & { error?: string; message?: string; code?: string })
    | null
  if (!response.ok) {
    throw new ApiError(
      response.status,
      data?.error || data?.message || `GasHisab API request failed (${response.status}) for ${path}`,
      data?.code
    )
  }
  return data as T
}

/**
 * One-shot admin probe for UI visibility (sidebar): "admin" only on a
 * confirmed 200 from the overview endpoint, "denied" on 401/403, and
 * "unknown" for anything else (backend unreachable, endpoint not
 * deployed yet) so callers can avoid caching a transient failure as a
 * permanent "not an admin".
 */
export async function checkAdminAccess(
  signal?: AbortSignal
): Promise<"admin" | "denied" | "unknown"> {
  try {
    await adminRequest("GET", "/api/admin/overview", undefined, signal)
    return "admin"
  } catch (error) {
    if (error instanceof ApiError && (error.status === 403 || error.status === 401)) {
      return "denied"
    }
    return "unknown"
  }
}

export interface AdminOverviewStats {
  totalBusinesses: number
  realBusinesses?: number
  demoBusinesses?: number
  totalUsers: number
  trialsActive: number
  paidActive: number
  expired: number
  paymentsThisMonthPoisha: number
  paymentsTotalPoisha?: number
  signupsLast30Days: number
}

export interface AdminRecentBusiness {
  businessId: string
  name: string
  ownerName: string
  ownerEmail: string
  ownerPhone?: string | null
  isDemo?: boolean
  createdAt: string
  subscriptionStatus: SubscriptionStatus | string
  isTrial?: boolean
  daysLeft?: number
  currentPeriodEnd: string | null
}

export interface AdminOverview {
  stats: AdminOverviewStats
  recentBusinesses: AdminRecentBusiness[]
  demoBusinesses?: AdminRecentBusiness[]
}

/** Platform totals + newest businesses (GET /api/admin/overview). */
export async function fetchAdminOverview(signal?: AbortSignal): Promise<AdminOverview> {
  return adminRequest<AdminOverview>("GET", "/api/admin/overview", undefined, signal)
}

export interface AdminSubscriptionInfo {
  status: SubscriptionStatus
  isTrial: boolean
  currentPeriodEnd: string
  daysLeft: number
  startedAt?: string
  cancelledAt?: string | null
  cancelRequest?: CancelRequest
}

export interface AdminBusinessListItem {
  businessId: string
  name: string
  businessStatus?: string
  deletedAt?: string | null
  ownerName: string
  ownerEmail: string
  ownerPhone?: string
  isDemo?: boolean
  createdAt: string
  subscription: AdminSubscriptionInfo
}

/** Every business on the platform, searchable + filterable by plan state.
 * Soft-deleted dealers are hidden unless `deleted: true` lists only them. */
export async function fetchAdminBusinesses(params?: {
  q?: string
  status?: string
  deleted?: boolean
  kind?: "real" | "demo"
  signal?: AbortSignal
}): Promise<AdminBusinessListItem[]> {
  const query = new URLSearchParams()
  if (params?.q) query.set("q", params.q)
  if (params?.status) query.set("status", params.status)
  if (params?.deleted) query.set("deleted", "only")
  if (params?.kind) query.set("kind", params.kind)
  const suffix = query.toString() ? `?${query}` : ""
  const data = await adminRequest<{ businesses: AdminBusinessListItem[] }>(
    "GET",
    `/api/admin/businesses${suffix}`,
    undefined,
    params?.signal
  )
  return Array.isArray(data.businesses) ? data.businesses : []
}

export interface AdminPaymentRecord {
  _id?: string
  paymentId?: string
  amountPoisha: number
  months: number
  status: string
  method: string
  createdAt: string
  /** Claim fields — present when the payment began as a TrxID claim. */
  payerName?: string | null
  trxId?: string
  senderNumber?: string
  claimStatus?: string
  note?: string
}

export interface AdminDealerActivity {
  salesCount: number
  salesTotalPoisha: number
  salesPaidPoisha: number
  salesDuePoisha: number
  salesThisMonthCount: number
  salesThisMonthPoisha: number
  stock: { fullQty: number; emptyQty: number; damagedQty: number; newQty: number }
  staffCount: number
  customerCount: number
  lastActiveAt: string | null
  online?: boolean
  lastLoginAt?: string | null
  entriesToday?: number
  activeDays7?: number
  regular?: boolean
  last7Days?: {
    dateKey: string
    present: boolean
    entries: number
    firstSeenAt: string | null
    lastSeenAt: string | null
  }[]
}

export interface AdminLivePresence {
  userId: string
  name: string | null
  email: string | null
  isDemo: boolean
  online: boolean
  firstSeenAt: string
  lastSeenAt: string
  lastSection: string | null
  sections: string[]
  businesses: { businessId: string; name: string | null }[]
}

export interface AdminLiveFeedItem {
  type: "sale" | "stock" | "purchase" | "expense" | "customer" | "login"
  at: string
  businessId: string | null
  businessName: string | null
  userName: string | null
}

export interface AdminLive {
  onlineNow: AdminLivePresence[]
  activeToday: AdminLivePresence[]
  feed: AdminLiveFeedItem[]
  generatedAt: string
}

export async function fetchAdminLive(signal?: AbortSignal): Promise<AdminLive> {
  return adminRequest<AdminLive>("GET", "/api/admin/live", undefined, signal)
}

export interface AdminBusinessDetail {
  isDemo?: boolean
  activity?: AdminDealerActivity
  business: {
    businessId?: string
    _id?: string
    name: string
    slug?: string
    status?: string
    deletedAt?: string | null
    createdAt?: string
    contact?: { email?: string; phone?: string }
    address?: {
      addressLine1?: string
      addressLine2?: string
      city?: string
      region?: string
      postalCode?: string
      country?: string
    }
  }
  owner: { name?: string; email?: string; phone?: string }
  subscription: AdminSubscriptionInfo | null
  payments: AdminPaymentRecord[]
}

/** One business in full: profile, owner, subscription, payments. */
export async function fetchAdminBusiness(
  businessId: string,
  signal?: AbortSignal
): Promise<AdminBusinessDetail> {
  return adminRequest<AdminBusinessDetail>(
    "GET",
    `/api/admin/businesses/${businessId}`,
    undefined,
    signal
  )
}

export interface AdminClaim {
  paymentId: string
  businessId: string
  businessName: string
  ownerName: string
  ownerEmail: string
  ownerPhone?: string
  amountPoisha: number
  months: number
  method: string
  payerName: string | null
  trxId: string
  senderNumber: string
  createdAt: string
  claimStatus?: string
  note?: string
}

/** TrxID claims by state: "pending" (the work queue) or history states. */
export async function fetchAdminClaims(
  status: "pending" | "approved" | "rejected",
  signal?: AbortSignal
): Promise<AdminClaim[]> {
  const data = await adminRequest<{ claims: AdminClaim[] }>(
    "GET",
    `/api/admin/claims?status=${status}`,
    undefined,
    signal
  )
  return Array.isArray(data.claims) ? data.claims : []
}

/** Approve a claim — the backend completes the payment + extends the plan. */
export async function approveClaim(paymentId: string): Promise<void> {
  await adminRequest("POST", `/api/admin/claims/${paymentId}/approve`, {})
}

/** Reject a claim, with an optional note the dealer can be told. */
export async function rejectClaim(paymentId: string, note?: string): Promise<void> {
  await adminRequest("POST", `/api/admin/claims/${paymentId}/reject`, note ? { note } : {})
}

/**
 * Manually extend a dealer's subscription (POST
 * /api/admin/subscriptions/:businessId/extend) — for cash / offline
 * payments that never became a claim.
 */
export async function adminExtendSubscription(
  businessId: string,
  months: 1 | 6 | 12,
  note?: string
): Promise<void> {
  await adminRequest("POST", `/api/admin/subscriptions/${businessId}/extend`, {
    months,
    ...(note ? { note } : {}),
  })
}

/**
 * Cancel a dealer's subscription immediately (POST
 * /api/admin/dealers/:id/subscription/cancel). History is kept; a
 * manual extend revives the dealer afterwards.
 */
export async function adminCancelSubscription(businessId: string): Promise<void> {
  await adminRequest("POST", `/api/admin/dealers/${businessId}/subscription/cancel`, {})
}

/** Approve a dealer's pending cancellation request — cancels now. */
export async function adminApproveCancelRequest(businessId: string): Promise<void> {
  await adminRequest(
    "POST",
    `/api/admin/dealers/${businessId}/subscription/cancel-request/approve`,
    {}
  )
}

/** Dismiss a dealer's pending cancellation request — cancels nothing. */
export async function adminDismissCancelRequest(businessId: string): Promise<void> {
  await adminRequest(
    "POST",
    `/api/admin/dealers/${businessId}/subscription/cancel-request/dismiss`,
    {}
  )
}

export interface AdminDealerState {
  businessId: string
  name: string
  status: string
  deletedAt: string | null
}

/** Soft-delete a dealer: access dies at once, data is kept, restorable. */
export async function adminDeleteDealer(businessId: string): Promise<AdminDealerState> {
  const data = await adminRequest<{ business: AdminDealerState }>(
    "POST",
    `/api/admin/dealers/${businessId}/delete`,
    {}
  )
  return data.business
}

/** Restore a soft-deleted dealer — access works again. */
export async function adminRestoreDealer(businessId: string): Promise<AdminDealerState> {
  const data = await adminRequest<{ business: AdminDealerState }>(
    "POST",
    `/api/admin/dealers/${businessId}/restore`,
    {}
  )
  return data.business
}

/**
 * Permanently erase a dealer (DELETE /api/admin/dealers/:id/permanent)
 * — only an already soft-deleted one; removes every trace.
 */
export async function adminPermanentDeleteDealer(
  businessId: string
): Promise<{ deleted: boolean; removedDocuments: number; removedUsers: number }> {
  return adminRequest("DELETE", `/api/admin/dealers/${businessId}/permanent`)
}

// ---------- staff (salesman) accounts ----------

/**
 * Staff accounts: the owner creates a login for his salesman, who then
 * gets a small dashboard (today's hisab, sales, customers, stock).
 * Every call rides the same tenant flow as the modules above — session
 * cookie + X-Business-Id of the caller's first active business — and
 * the backend enforces owner-only on the management routes. Money is
 * integer poisha, as everywhere in this client.
 */
export interface StaffMember {
  userId: string
  name: string
  email: string
  phone?: string | null
  /** "active" can log in; "suspended" is turned off by the owner. */
  status: string
  createdAt: string
  todaySalesCount: number
  todaySalesAmountPoisha: number
  todayCollectedPoisha: number
}

/** One recent thing a staff member did — a sale or a due collection. */
export interface StaffActivityItem {
  type: "sale" | "collection"
  staffName: string
  amountPoisha: number
  customerName?: string | null
  invoiceNumber?: string | null
  createdAt: string
}

/** The signed-in staff member's own numbers for today. */
export interface MyTodaySummary {
  salesCount: number
  salesAmountPoisha: number
  collectedPoisha: number
}

/**
 * The staff endpoints answer with a bare list/object in the contract;
 * older module endpoints wrap theirs ({ sales: [...] }). Accept both
 * shapes so a wrapper added server-side never breaks this screen.
 */
function unwrapList<T>(data: unknown, keys: string[]): T[] {
  if (Array.isArray(data)) return data as T[]
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>
    for (const key of keys) {
      if (Array.isArray(record[key])) return record[key] as T[]
    }
  }
  return []
}

function unwrapObject<T>(data: unknown, keys: string[]): T {
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>
    for (const key of keys) {
      const value = record[key]
      if (value && typeof value === "object") return value as T
    }
  }
  return data as T
}

/** All staff of the business with each one's today numbers (owner). */
export async function fetchStaff(signal?: AbortSignal): Promise<StaffMember[]> {
  const data = await tenantRequest<unknown>("GET", "/api/businesses/staff", undefined, signal)
  return unwrapList<StaffMember>(data, ["staff", "members", "items"])
}

/**
 * Create a staff login (owner). A duplicate email comes back as an
 * ApiError (409) — the settings screen turns that into plain words.
 */
export async function createStaff(input: {
  name: string
  email: string
  password: string
  phone?: string
}): Promise<void> {
  await tenantRequest("POST", "/api/businesses/staff", input)
}

/** Turn a staff member on/off (owner) — suspended staff cannot log in. */
export async function setStaffStatus(
  userId: string,
  status: "active" | "suspended"
): Promise<void> {
  await tenantRequest("PATCH", `/api/businesses/members/${userId}`, { status })
}

/** Remove a staff member from the business (owner). Past sales stay. */
export async function removeStaff(userId: string): Promise<void> {
  await tenantRequest("DELETE", `/api/businesses/members/${userId}`)
}

/** Set a fresh password for a staff member (owner). */
export async function resetStaffPassword(userId: string, password: string): Promise<void> {
  await tenantRequest("POST", `/api/businesses/staff/${userId}/reset-password`, { password })
}

/** Recent sales + collections by staff, newest first (owner). */
export async function fetchStaffActivity(
  userId?: string,
  signal?: AbortSignal
): Promise<StaffActivityItem[]> {
  const suffix = userId ? `?userId=${encodeURIComponent(userId)}` : ""
  const data = await tenantRequest<unknown>(
    "GET",
    `/api/businesses/staff/activity${suffix}`,
    undefined,
    signal
  )
  return unwrapList<StaffActivityItem>(data, ["activity", "items"])
}

/** One day of a staff member's monthly hisab. */
export interface StaffMonthlyDay {
  date: string
  day: number
  salesCount: number
  salesAmountPoisha: number
  collectedPoisha: number
  cylinderQty?: number
  emptyReturnedQty?: number
}

export interface MonthlyBrand {
  brand: string
  cylinderQty: number
  fullRefillQty: number
  newCylinderQty: number
  emptyReturnedQty: number
  amountPoisha: number
  sizes: { sizeKg: number | null; cylinderQty: number; amountPoisha: number }[]
}

export interface StaffMonthly {
  userId: string
  month: string
  days: StaffMonthlyDay[]
  brands: MonthlyBrand[]
  totals: {
    salesCount: number
    salesAmountPoisha: number
    collectedPoisha: number
    cylinderQty: number
    fullRefillQty: number
    newCylinderQty: number
    emptyReturnedQty: number
    accessoryQty: number
  }
}

/** Full-month daily hisab for one staff member (owner). month = YYYY-MM. */
export async function fetchStaffMonthly(
  userId: string,
  month: string,
  signal?: AbortSignal
): Promise<StaffMonthly> {
  const data = await tenantRequest<unknown>(
    "GET",
    `/api/businesses/staff/${encodeURIComponent(userId)}/monthly?month=${encodeURIComponent(month)}`,
    undefined,
    signal
  )
  const monthly = unwrapObject<StaffMonthly>(data, ["monthly"])
  return {
    userId: monthly?.userId ?? userId,
    month: monthly?.month ?? month,
    days: Array.isArray(monthly?.days) ? monthly.days : [],
    brands: Array.isArray(monthly?.brands) ? monthly.brands : [],
    totals: Object.assign(
      {
        salesCount: 0,
        salesAmountPoisha: 0,
        collectedPoisha: 0,
        cylinderQty: 0,
        fullRefillQty: 0,
        newCylinderQty: 0,
        emptyReturnedQty: 0,
        accessoryQty: 0,
      },
      monthly?.totals ?? {}
    ),
  }
}

/** My own today numbers — the staff home screen's three figures. */
export async function fetchMyToday(signal?: AbortSignal): Promise<MyTodaySummary> {
  const data = await tenantRequest<unknown>(
    "GET",
    "/api/businesses/staff/me/today",
    undefined,
    signal
  )
  const summary = unwrapObject<
    Partial<MyTodaySummary> & {
      todaySalesCount?: number
      todaySalesAmountPoisha?: number
      todayCollectedPoisha?: number
    }
  >(data, ["today", "summary"])
  return {
    salesCount: summary?.salesCount ?? summary?.todaySalesCount ?? 0,
    salesAmountPoisha:
      summary?.salesAmountPoisha ?? summary?.todaySalesAmountPoisha ?? 0,
    collectedPoisha:
      summary?.collectedPoisha ?? summary?.todayCollectedPoisha ?? 0,
  }
}

// ---------- van load / delivery trip (ভ্যান হিসাব) ----------

export interface VanTripItem {
  _id: string
  productId: string
  productLabel?: string
  loadedQty: number
  returnedFullQty: number
  emptyReturnedQty: number
  soldQty: number
  unitSellingPricePoisha: number
}

export type VanExpenseKind = "transport" | "food" | "other"

export interface VanTripExpense {
  kind: VanExpenseKind
  amountPoisha: number
  note?: string
}

export interface VanTrip {
  _id: string
  staffUserId?: string | null
  driverName: string
  items: VanTripItem[]
  status: "open" | "closed" | "cancelled"
  openedAt: string
  closedAt?: string
  note?: string
  expenses: VanTripExpense[]
  totalExpensePoisha: number
  expensePostedToMain: boolean
  expectedDepositPoisha: number
  cashCollectedPoisha: number
  dueGivenPoisha: number
  expectedAmountPoisha: number
  cashDifferencePoisha: number
  emptyDifferenceQty: number
  summary: {
    totalLoaded: number
    totalReturnedFull: number
    totalEmptyReturned: number
    totalSold: number
  }
  recordedSales?: { count: number; amountPoisha: number }
}

export interface VanTodaySummary {
  trips: number
  open: number
  loaded: number
  sold: number
  emptyBack: number
  cashPoisha: number
  expensePoisha: number
}

export async function fetchVanTrips(
  signal?: AbortSignal
): Promise<{ trips: VanTrip[]; today: VanTodaySummary }> {
  const data = await tenantRequest<{ trips: VanTrip[]; today: VanTodaySummary }>(
    "GET",
    "/api/delivery-trips?limit=50",
    undefined,
    signal
  )
  return { trips: data.trips ?? [], today: data.today }
}

export async function startVanTrip(input: {
  staffUserId?: string
  driverName?: string
  items: { productId: string; loadedQty: number }[]
  /** Stable per logical attempt — the caller owns it (see IdempotencyAttempt). */
  idempotencyKey: string
}): Promise<VanTrip> {
  const data = await tenantRequest<{ trip: VanTrip }>("POST", "/api/delivery-trips", input)
  return data.trip
}

export async function closeVanTrip(
  tripId: string,
  input: {
    items: { productId: string; returnedFullQty: number; emptyReturnedQty: number }[]
    cashCollectedPoisha: number
    dueGivenPoisha: number
    expenses: VanTripExpense[]
    addExpenseToMain: boolean
    /** Stable per logical attempt — the caller owns it (see IdempotencyAttempt). */
    idempotencyKey: string
  }
): Promise<VanTrip> {
  const data = await tenantRequest<{ trip: VanTrip }>(
    "POST",
    `/api/delivery-trips/${tripId}/close`,
    input
  )
  return data.trip
}

export async function cancelVanTrip(tripId: string): Promise<VanTrip> {
  const data = await tenantRequest<{ trip: VanTrip }>(
    "POST",
    `/api/delivery-trips/${tripId}/cancel`,
    {}
  )
  return data.trip
}
