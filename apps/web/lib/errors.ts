import { ApiError } from "./api"
import type { DashboardDictionary } from "@/components/dashboard/i18n"

type ApiErrorStrings = DashboardDictionary["common"]["errors"]

/**
 * Backend error code → the dealer's own-language explanation. Codes not
 * listed here fall back to the server's English message when it reads
 * like a sentence a dealer can act on, and to the generic string
 * otherwise — a raw code or a stack trace never reaches the screen.
 */
const CODE_TO_KEY: Record<string, keyof ApiErrorStrings> = {
  INSUFFICIENT_EMPTY_STOCK: "insufficientEmptyStock",
  INSUFFICIENT_REFILL_CYLINDER: "insufficientRefillCylinder",
  INSUFFICIENT_STOCK: "insufficientStock",
  SUPPLIER_BRAND_NOT_AUTHORIZED: "supplierBrandNotAuthorized",
  REASON_REQUIRED: "reasonRequired",
  INVALID_DELTA: "invalidDelta",
  INVALID_BUCKET: "invalidBucket",
  CLAIM_DUPLICATE: "duplicate",
  DUPLICATE_PRODUCT: "duplicate",
  // The backend's generic Mongo 11000 shape (HTTP 409): a unique index
  // rejected the write — for a dealer that always means "already exists".
  CONFLICT: "duplicate",
  DUPLICATE_MOBILE: "duplicate",
  DUPLICATE_EXPENSE_CATEGORY: "duplicate",
  IDEMPOTENCY_CONFLICT: "duplicate",
  SUBSCRIPTION_INACTIVE: "subscriptionInactive",
  RECEIPT_EXCEEDS_DISPATCH: "receiptExceedsDispatch",
  SINGLE_BRAND_REQUIRED: "singleBrandRequired",
  INVALID_QUANTITY: "invalidQuantity",
  RESOLUTION_EXCEEDS_REMAINING: "exceedsRemaining",
  REPLACEMENT_EXCEEDS_REMAINING: "exceedsRemaining",
}

/**
 * A server message is safe to show when it is one short plain sentence:
 * no newlines, no synthetic "request failed" wrapper from api.ts, no
 * stack-trace or code-shaped content.
 */
function looksUserSafe(message: string): boolean {
  if (!message || message.length > 160) return false
  if (message.includes("\n")) return false
  if (/GasHisab API request failed|stack|TypeError|SyntaxError/i.test(message)) return false
  return true
}

/**
 * Turn a caught error into the message a dealer should see: the mapped
 * localized string for known backend codes, the server's own message
 * when it is user-safe, or `fallback` / the generic string otherwise.
 */
export function apiErrorMessage(
  error: unknown,
  t: DashboardDictionary,
  fallback?: string
): string {
  if (error instanceof ApiError) {
    if (error.code) {
      const key = CODE_TO_KEY[error.code]
      if (key) return t.common.errors[key]
    }
    if (looksUserSafe(error.message)) return error.message
  }
  return fallback ?? t.common.somethingWrong
}
