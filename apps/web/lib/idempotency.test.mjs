// Regression test for payment idempotency keys (audit §3.11 / Phase 2B):
// a retry after an uncertain failure must reuse the same key so the
// server replays instead of double-recording the payment, while an
// edited amount/target or a payment after success is a new operation
// and must mint a fresh key.
//
// No test framework is installed in this repo; this uses Node's
// built-in runner and type stripping, so it needs no new dependency:
//   node --test lib/idempotency.test.mjs
import assert from "node:assert/strict"
import { test } from "node:test"

import {
  clearPersistedIdempotencyAttempt,
  idempotencyKeyForAttempt,
  persistedIdempotencyAttempt,
} from "./api.ts"

/** Minimal sessionStorage stand-in; share `backing` to fake a reload. */
const fakeStorage = (backing = new Map()) => ({
  backing,
  getItem: (key) => backing.get(key) ?? null,
  setItem: (key, value) => backing.set(key, value),
  removeItem: (key) => backing.delete(key),
})

const fingerprint = (target, amountPoisha, method) =>
  JSON.stringify([target, amountPoisha, method])

test("retry after uncertain failure reuses the same key", () => {
  // Form holds the attempt in a ref; failure keeps it, retry resubmits
  // the identical payload.
  let attempt = idempotencyKeyForAttempt(null, fingerprint("sale-1", 50000, "cash"), "salepay")
  const firstKey = attempt.key
  // ...request fails (response lost, server may have committed)...
  attempt = idempotencyKeyForAttempt(attempt, fingerprint("sale-1", 50000, "cash"), "salepay")
  assert.equal(attempt.key, firstKey)
})

test("editing amount, method or target mints a new key", () => {
  const base = idempotencyKeyForAttempt(null, fingerprint("sale-1", 50000, "cash"), "salepay")
  const editedAmount = idempotencyKeyForAttempt(base, fingerprint("sale-1", 40000, "cash"), "salepay")
  const editedMethod = idempotencyKeyForAttempt(base, fingerprint("sale-1", 50000, "bkash"), "salepay")
  const editedTarget = idempotencyKeyForAttempt(base, fingerprint("sale-2", 50000, "cash"), "salepay")
  assert.notEqual(editedAmount.key, base.key)
  assert.notEqual(editedMethod.key, base.key)
  assert.notEqual(editedTarget.key, base.key)
})

test("after success the ref is cleared, so an identical next payment is new", () => {
  let attempt = idempotencyKeyForAttempt(null, fingerprint("sale-1", 50000, "cash"), "salepay")
  const firstKey = attempt.key
  attempt = null // success path in every payment form
  attempt = idempotencyKeyForAttempt(attempt, fingerprint("sale-1", 50000, "cash"), "salepay")
  assert.notEqual(attempt.key, firstKey)
})

test("keys keep their flow prefix", () => {
  const attempt = idempotencyKeyForAttempt(null, fingerprint("trip-1", 0, "cash"), "van-close")
  assert.ok(attempt.key.startsWith("van-close-"))
})

// --- Persisted pending attempts (chained create+pay flows) ---
// The create form closes after a paid-now payment failure, so the
// attempt must outlive the form: the list/account retry surface
// recomputes the same fingerprint and must get the same key, even
// after a page reload. (Unique target ids per test: the module also
// keeps an in-memory copy for blocked-storage sessions.)

test("persisted: list retry after the create form closed reuses the key", () => {
  const storage = fakeStorage()
  // Sale create form, paid-now payment fails (maybe committed).
  const chained = persistedIdempotencyAttempt(fingerprint("sale-chain", 50000, "cash"), "salepay", storage)
  // Form unmounted; dealer retries from the sales list row.
  const retry = persistedIdempotencyAttempt(fingerprint("sale-chain", 50000, "cash"), "salepay", storage)
  assert.equal(retry.key, chained.key)
})

test("persisted: key survives a page reload via sessionStorage", () => {
  const backing = new Map()
  const before = persistedIdempotencyAttempt(fingerprint("sale-reload", 70000, "bkash"), "salepay", fakeStorage(backing))
  // The key really landed in storage (not only in module memory)...
  assert.ok([...backing.values()].some((value) => value.includes(before.key)))
  // ...so a fresh page session reading the same storage reuses it.
  const after = persistedIdempotencyAttempt(fingerprint("sale-reload", 70000, "bkash"), "salepay", fakeStorage(backing))
  assert.equal(after.key, before.key)
})

test("persisted: editing amount, method or target mints a new key", () => {
  const storage = fakeStorage()
  const base = persistedIdempotencyAttempt(fingerprint("pur-edit", 50000, "cash"), "purpay", storage)
  const editedAmount = persistedIdempotencyAttempt(fingerprint("pur-edit", 40000, "cash"), "purpay", storage)
  const editedMethod = persistedIdempotencyAttempt(fingerprint("pur-edit", 50000, "bkash"), "purpay", storage)
  const editedTarget = persistedIdempotencyAttempt(fingerprint("pur-edit-2", 50000, "cash"), "purpay", storage)
  assert.notEqual(editedAmount.key, base.key)
  assert.notEqual(editedMethod.key, base.key)
  assert.notEqual(editedTarget.key, base.key)
  // Editing back to the original payload is the original attempt.
  const backAgain = persistedIdempotencyAttempt(fingerprint("pur-edit", 50000, "cash"), "purpay", storage)
  assert.equal(backAgain.key, base.key)
})

test("persisted: success clears the attempt, identical next payment is new", () => {
  const storage = fakeStorage()
  const first = persistedIdempotencyAttempt(fingerprint("sale-clear", 30000, "cash"), "salepay", storage)
  clearPersistedIdempotencyAttempt("salepay", first.fingerprint, first.key, storage)
  const next = persistedIdempotencyAttempt(fingerprint("sale-clear", 30000, "cash"), "salepay", storage)
  assert.notEqual(next.key, first.key)
})

test("persisted: clearing with a stale key does not drop the live attempt", () => {
  const storage = fakeStorage()
  const live = persistedIdempotencyAttempt(fingerprint("sale-stale", 30000, "cash"), "salepay", storage)
  clearPersistedIdempotencyAttempt("salepay", live.fingerprint, "salepay-not-the-live-key", storage)
  const retry = persistedIdempotencyAttempt(fingerprint("sale-stale", 30000, "cash"), "salepay", storage)
  assert.equal(retry.key, live.key)
})

test("persisted: same fingerprint under different flows does not collide", () => {
  const storage = fakeStorage()
  const sale = persistedIdempotencyAttempt(fingerprint("shared-id", 10000, "cash"), "salepay", storage)
  const purchase = persistedIdempotencyAttempt(fingerprint("shared-id", 10000, "cash"), "purpay", storage)
  assert.notEqual(sale.key, purchase.key)
  assert.ok(sale.key.startsWith("salepay-"))
  assert.ok(purchase.key.startsWith("purpay-"))
})

test("persisted: opening-stock quantity edit mints a new key (stock form)", () => {
  const storage = fakeStorage()
  const opening = (full, empty) => JSON.stringify(["prod-open", full, empty, 0, 0])
  const first = persistedIdempotencyAttempt(opening(10, 5), "opening", storage)
  // Unchanged retry (e.g. Stock page after Products-page failure).
  assert.equal(persistedIdempotencyAttempt(opening(10, 5), "opening", storage).key, first.key)
  // Edited quantity must apply, not silently replay the first one.
  assert.notEqual(persistedIdempotencyAttempt(opening(12, 5), "opening", storage).key, first.key)
})

test("persisted: stock-adjustment edit mints a new key", () => {
  const storage = fakeStorage()
  const adjust = (delta) => JSON.stringify(["prod-adj", "empty", delta, "count fix"])
  const first = persistedIdempotencyAttempt(adjust(3), "adjust", storage)
  assert.equal(persistedIdempotencyAttempt(adjust(3), "adjust", storage).key, first.key)
  assert.notEqual(persistedIdempotencyAttempt(adjust(4), "adjust", storage).key, first.key)
  assert.notEqual(persistedIdempotencyAttempt(adjust(-3), "adjust", storage).key, first.key)
})

test("persisted: refill receipt pay-now matches the account-form retry", () => {
  const storage = fakeStorage()
  // Both surfaces fingerprint supplier + batch + amount + method only
  // (receipt id / timing / note differ by construction).
  const refill = (amount) => JSON.stringify(["supplier-1", "batch-1", amount, "cash"])
  const chained = persistedIdempotencyAttempt(refill(90000), "refillpay", storage)
  assert.equal(persistedIdempotencyAttempt(refill(90000), "refillpay", storage).key, chained.key)
  assert.notEqual(persistedIdempotencyAttempt(refill(80000), "refillpay", storage).key, chained.key)
})

test("persisted: corrupt or blocked storage never throws", () => {
  const corrupt = fakeStorage(new Map([["gashisab:pending-idempotency-attempts:v1", "{not json"]]))
  const attempt = persistedIdempotencyAttempt(fingerprint("sale-corrupt", 1000, "cash"), "salepay", corrupt)
  assert.ok(attempt.key.startsWith("salepay-"))

  const blocked = {
    getItem: () => { throw new Error("blocked") },
    setItem: () => { throw new Error("blocked") },
    removeItem: () => { throw new Error("blocked") },
  }
  const first = persistedIdempotencyAttempt(fingerprint("sale-blocked", 1000, "cash"), "salepay", blocked)
  // In-memory fallback still covers the same-session retry.
  const retry = persistedIdempotencyAttempt(fingerprint("sale-blocked", 1000, "cash"), "salepay", blocked)
  assert.equal(retry.key, first.key)
  clearPersistedIdempotencyAttempt("salepay", first.fingerprint, first.key, blocked)
})
