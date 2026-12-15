"use client"

import * as React from "react"
import { Plus, Truck } from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"
import {
  cancelVanTrip,
  closeVanTrip,
  fetchCurrentStockAll,
  fetchProducts,
  fetchStaff,
  fetchVanTrips,
  formatCount,
  formatTaka,
  idempotencyKeyForAttempt,
  startVanTrip,
  takaToPoisha,
  type Product,
  type StaffMember,
  type IdempotencyAttempt,
  type VanExpenseKind,
  type VanTrip,
} from "@/lib/api"
import { useToast } from "@/components/toast"
import { useBusinessRole } from "./business-role"
import { useDashboardLanguage } from "./language"
import {
  BTN_GHOST,
  BTN_PRIMARY,
  CARD_SHADOW,
  EmptyState,
  ErrorState,
  Field,
  INPUT_CLASS,
  PageHeader,
  Pagination,
  SELECT_CLASS,
  Sheet,
  SkeletonRows,
  formatDate,
  productLabel,
  useApiData,
} from "./ui-bits"

const BIG_INPUT =
  "flex h-14 w-full rounded-xl border border-input bg-background px-4 text-xl font-bold tabular-nums shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"

const num = (value: string) => {
  const n = Number(value)
  return Number.isSafeInteger(n) && n >= 0 ? n : 0
}

/**
 * ভ্যান হিসাব — van load / delivery trip. Load full cylinders (godown
 * stock deducts), close on return with ভরা ফেরত + খালি ফেরত + নগদ +
 * বাকি + খরচ; the preview shows বিক্রি, খালি মিলেছে/কম, জমা দেওয়ার
 * টাকা live. খরচ goes to main Expenses ONLY if the dealer taps হ্যাঁ.
 * Staff see and act on their own trips only (server-enforced).
 */
export function VanPage() {
  const { lang, t } = useDashboardLanguage()
  const { isStaff } = useBusinessRole()
  const toast = useToast()
  const { data, error, loading, reload } = useApiData(
    (signal) => fetchVanTrips(signal),
    []
  )
  const [loadOpen, setLoadOpen] = React.useState(false)
  const [closing, setClosing] = React.useState<VanTrip | null>(null)

  const today = data?.today
  const stats = today
    ? [
        { label: t.van.todayLoaded, value: formatCount(today.loaded, lang) },
        { label: t.van.todaySold, value: formatCount(today.sold, lang) },
        { label: t.van.todayEmptyBack, value: formatCount(today.emptyBack, lang) },
        { label: t.van.todayExpense, value: formatTaka(today.expensePoisha, lang) },
      ]
    : []

  const onCancel = async (trip: VanTrip) => {
    if (!window.confirm(t.van.cancelConfirm)) return
    try {
      await cancelVanTrip(trip._id)
      toast.success(t.van.cancelledToast)
      reload()
    } catch {
      toast.error(t.van.closeFailed)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.van.heading}
        sub={t.van.sub}
        action={
          <button type="button" className={BTN_PRIMARY} onClick={() => setLoadOpen(true)}>
            <Plus className="size-4" aria-hidden="true" />
            {t.van.newLoad}
          </button>
        }
      />

      {loading && <SkeletonRows rows={3} />}
      {error && <ErrorState onRetry={reload} />}

      {data && (
        <>
          <section aria-label={t.van.todayTitle} className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {stats.map((stat) => (
              <div key={stat.label} className={cn("rounded-2xl border border-border/70 bg-card p-4", CARD_SHADOW)}>
                <p className="text-[13px] font-bold text-muted-foreground">{stat.label}</p>
                <p className="mt-1 text-2xl font-black tabular-nums">{stat.value}</p>
              </div>
            ))}
          </section>

          {data.trips.length === 0 ? (
            <EmptyState icon={Truck} title={t.van.emptyTitle} body={t.van.emptyBody} />
          ) : (
            <section className="space-y-3">
              {data.trips.map((trip) => (
                <article key={trip._id} className={cn("rounded-2xl border border-border/70 bg-card p-4", CARD_SHADOW)}>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold">{trip.driverName}</h3>
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ring-inset",
                        trip.status === "open"
                          ? "bg-[#e9a13b]/15 text-[#9a6a14] ring-[#e9a13b]/30 dark:text-amber-300"
                          : trip.status === "closed"
                            ? "bg-[#175c3a]/12 text-[#175c3a] ring-[#175c3a]/20 dark:text-green-300"
                            : "bg-muted text-muted-foreground ring-border"
                      )}
                    >
                      {trip.status === "open" ? t.van.openBadge : trip.status === "closed" ? t.van.closedBadge : t.van.cancelledBadge}
                    </span>
                    <span className="text-xs text-muted-foreground">{formatDate(trip.openedAt, lang)}</span>
                  </div>
                  <p className="mt-1.5 text-sm text-muted-foreground">
                    {trip.items.map((i) => `${i.productLabel ?? ""} × ${formatCount(i.loadedQty, lang)}`).join(" · ")}
                  </p>
                  {trip.status === "closed" && (
                    <div className="mt-2 space-y-1 text-sm font-semibold">
                      <p>{t.van.soldLine(formatCount(trip.summary.totalSold, lang), formatCount(trip.summary.totalEmptyReturned, lang))}</p>
                      <p>{t.van.cashLine(formatTaka(trip.cashCollectedPoisha, lang), formatTaka(trip.totalExpensePoisha, lang))}</p>
                      {trip.emptyDifferenceQty !== 0 && (
                        <p className="text-[#b3271e] dark:text-red-300">
                          {trip.emptyDifferenceQty < 0
                            ? t.van.emptyShort(formatCount(-trip.emptyDifferenceQty, lang))
                            : t.van.emptyExtra(formatCount(trip.emptyDifferenceQty, lang))}
                        </p>
                      )}
                      {trip.cashDifferencePoisha !== 0 && (
                        <p className="text-[#b3271e] dark:text-red-300">
                          {trip.cashDifferencePoisha < 0
                            ? t.van.cashShort(formatTaka(-trip.cashDifferencePoisha, lang))
                            : t.van.cashExtra(formatTaka(trip.cashDifferencePoisha, lang))}
                        </p>
                      )}
                      {trip.expensePostedToMain && (
                        <p className="text-xs text-muted-foreground">{t.van.expensePostedBadge}</p>
                      )}
                    </div>
                  )}
                  {trip.status === "open" && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" className={BTN_PRIMARY} onClick={() => setClosing(trip)}>
                        {t.van.closeButton}
                      </button>
                      <button type="button" className={BTN_GHOST} onClick={() => onCancel(trip)}>
                        {t.van.cancelButton}
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </section>
          )}
        </>
      )}

      <LoadSheet
        open={loadOpen}
        isStaff={isStaff}
        onClose={() => setLoadOpen(false)}
        onDone={() => { setLoadOpen(false); reload() }}
      />
      {closing && (
        <CloseSheet
          trip={closing}
          onClose={() => setClosing(null)}
          onDone={() => { setClosing(null); reload() }}
        />
      )}
    </div>
  )
}

function LoadSheet({ open, isStaff, onClose, onDone }: {
  open: boolean
  isStaff: boolean
  onClose: () => void
  onDone: () => void
}) {
  const { lang, t } = useDashboardLanguage()
  const toast = useToast()
  const [products, setProducts] = React.useState<Product[]>([])
  const [stock, setStock] = React.useState<Map<string, number>>(new Map())
  const [staff, setStaff] = React.useState<StaffMember[]>([])
  const [who, setWho] = React.useState("")
  const [freeName, setFreeName] = React.useState("")
  const [qty, setQty] = React.useState<Record<string, string>>({})
  const [productSearch, setProductSearch] = React.useState("")
  const [productPage, setProductPage] = React.useState(1)
  const [busy, setBusy] = React.useState(false)
  const [formError, setFormError] = React.useState("")
  // Stable load key: retrying after an uncertain failure reuses it
  // (no double load / stock deduction); editing driver/items mints a
  // new one.
  const loadAttemptRef = React.useRef<IdempotencyAttempt | null>(null)

  React.useEffect(() => {
    if (!open) return
    setFormError("")
    fetchProducts().then((all) => setProducts(all.filter((p) => p.kind === "lpg_cylinder" && p.status === "active"))).catch(() => {})
    fetchCurrentStockAll()
      .then((r) => setStock(new Map(r.rows.map((row) => [row.productId, row.fullQty]))))
      .catch(() => {})
    if (!isStaff) fetchStaff().then(setStaff).catch(() => {})
  }, [open, isStaff])

  const productQuery = productSearch.trim().toLowerCase()
  const filteredProducts = productQuery
    ? products.filter(
        (p) =>
          productLabel(p, lang).toLowerCase().includes(productQuery) ||
          (p.brand ?? "").toLowerCase().includes(productQuery)
      )
    : products
  const PRODUCT_PAGE_SIZE = 20
  const productTotalPages = Math.max(1, Math.ceil(filteredProducts.length / PRODUCT_PAGE_SIZE))
  const productPageClamped = Math.min(productPage, productTotalPages)
  const pagedProducts = filteredProducts.slice(
    (productPageClamped - 1) * PRODUCT_PAGE_SIZE,
    productPageClamped * PRODUCT_PAGE_SIZE
  )

  const submit = async () => {
    const items = products
      .map((p) => ({ productId: p._id, loadedQty: num(qty[p._id] ?? "") }))
      .filter((i) => i.loadedQty > 0)
    if (items.length === 0) return setFormError(t.van.needQty)
    if (!isStaff && !who) return setFormError(t.van.needName)
    if (!isStaff && who === "__free" && !freeName.trim()) return setFormError(t.van.needName)
    const whoInput = isStaff
      ? {}
      : who === "__free"
        ? { driverName: freeName.trim() }
        : { staffUserId: who }
    loadAttemptRef.current = idempotencyKeyForAttempt(
      loadAttemptRef.current,
      JSON.stringify([whoInput, items]),
      "van-load"
    )
    setBusy(true)
    try {
      await startVanTrip({
        items,
        ...whoInput,
        idempotencyKey: loadAttemptRef.current.key,
      })
      loadAttemptRef.current = null
      toast.success(t.van.startedToast)
      setQty({})
      onDone()
    } catch {
      setFormError(t.van.startFailed)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open={open} title={t.van.newLoad} onClose={onClose}>
      <div className="space-y-5">
        {!isStaff && (
          <Field label={t.van.whoLabel}>
            <select className={SELECT_CLASS} value={who} onChange={(e) => setWho(e.target.value)}>
              <option value="">—</option>
              {staff.filter((s) => s.status === "active").map((s) => (
                <option key={s.userId} value={s.userId}>{s.name}</option>
              ))}
              <option value="__free">{t.van.freeName}</option>
            </select>
            {who === "__free" && (
              <input
                className={cn(INPUT_CLASS, "mt-2")}
                value={freeName}
                onChange={(e) => setFreeName(e.target.value)}
                placeholder={t.van.freeNamePlaceholder}
              />
            )}
          </Field>
        )}
        <div>
          <p className="mb-2 text-[13px] font-semibold">{t.van.pickProduct}</p>
          <input
            className={cn(INPUT_CLASS, "mb-2")}
            value={productSearch}
            onChange={(e) => {
              setProductSearch(e.target.value)
              setProductPage(1)
            }}
            placeholder={t.common.searchProductPlaceholder}
            aria-label={t.common.searchProductPlaceholder}
          />
          <div className="space-y-2">
            {pagedProducts.map((p) => (
              <div key={p._id} className="flex items-center gap-3 rounded-xl border border-border/70 bg-card p-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{productLabel(p, lang)}</p>
                  <p className="text-xs text-muted-foreground">{t.van.inGodown(formatCount(stock.get(p._id) ?? 0, lang))}</p>
                </div>
                <input
                  inputMode="numeric"
                  className="h-12 w-24 rounded-xl border border-input bg-background px-3 text-center text-lg font-bold tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  value={qty[p._id] ?? ""}
                  onChange={(e) => setQty((q) => ({ ...q, [p._id]: e.target.value.replace(/[^\d]/g, "") }))}
                  placeholder="0"
                  aria-label={productLabel(p, lang)}
                />
              </div>
            ))}
          </div>
          <Pagination
            page={productPageClamped}
            totalPages={productTotalPages}
            total={filteredProducts.length}
            showing={pagedProducts.length}
            onPage={setProductPage}
          />
        </div>
        {formError && <p className="text-sm font-semibold text-[#b3271e] dark:text-red-300">{formError}</p>}
        <button type="button" className={cn(BTN_PRIMARY, "h-12 w-full text-base")} disabled={busy} onClick={submit}>
          {busy ? t.van.starting : t.van.startButton}
        </button>
      </div>
    </Sheet>
  )
}

function CloseSheet({ trip, onClose, onDone }: {
  trip: VanTrip
  onClose: () => void
  onDone: () => void
}) {
  const { lang, t } = useDashboardLanguage()
  const toast = useToast()
  const [returned, setReturned] = React.useState<Record<string, { full: string; empty: string }>>({})
  const [cash, setCash] = React.useState("")
  const [due, setDue] = React.useState("")
  const [expense, setExpense] = React.useState<Record<VanExpenseKind, string>>({ transport: "", food: "", other: "" })
  const [expenseNote, setExpenseNote] = React.useState("")
  // Dealer choice: খরচ main Expenses-এ যাবে কি না. Default না.
  const [addToMain, setAddToMain] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const [formError, setFormError] = React.useState("")
  // Stable close key: retrying after an uncertain failure reuses it
  // (no double cash/expense posting); editing any figure mints a new
  // one.
  const closeAttemptRef = React.useRef<IdempotencyAttempt | null>(null)

  const lines = trip.items.map((item) => {
    const full = num(returned[item.productId]?.full ?? "")
    const empty = num(returned[item.productId]?.empty ?? "")
    return { item, full, empty, sold: item.loadedQty - full }
  })
  const totalSold = lines.reduce((s, l) => s + l.sold, 0)
  const totalEmpty = lines.reduce((s, l) => s + l.empty, 0)
  const emptyDiff = totalEmpty - totalSold
  const expectedAmount = lines.reduce((s, l) => s + l.sold * l.item.unitSellingPricePoisha, 0)
  const cashPoisha = takaToPoisha(cash || "0") ?? 0
  const duePoisha = takaToPoisha(due || "0") ?? 0
  const expenseLines = (Object.keys(expense) as VanExpenseKind[])
    .map((kind) => ({ kind, amountPoisha: takaToPoisha(expense[kind] || "0") ?? 0 }))
    .filter((l) => l.amountPoisha > 0)
  const totalExpense = expenseLines.reduce((s, l) => s + l.amountPoisha, 0)
  const expectedDeposit = expectedAmount - duePoisha - totalExpense
  const cashDiff = cashPoisha - expectedDeposit

  const submit = async () => {
    const closeInput = {
      items: lines.map((l) => ({ productId: l.item.productId, returnedFullQty: l.full, emptyReturnedQty: l.empty })),
      cashCollectedPoisha: cashPoisha,
      dueGivenPoisha: duePoisha,
      expenses: expenseLines.map((l) =>
        l.kind === "other" && expenseNote.trim() ? { ...l, note: expenseNote.trim() } : l
      ),
      addExpenseToMain: addToMain,
    }
    closeAttemptRef.current = idempotencyKeyForAttempt(
      closeAttemptRef.current,
      JSON.stringify([trip._id, closeInput]),
      "van-close"
    )
    setBusy(true)
    setFormError("")
    try {
      await closeVanTrip(trip._id, {
        ...closeInput,
        idempotencyKey: closeAttemptRef.current.key,
      })
      closeAttemptRef.current = null
      toast.success(t.van.closedToast)
      onDone()
    } catch {
      setFormError(t.van.closeFailed)
    } finally {
      setBusy(false)
    }
  }

  const expenseFields: { kind: VanExpenseKind; label: string }[] = [
    { kind: "transport", label: t.van.expenseTransport },
    { kind: "food", label: t.van.expenseFood },
    { kind: "other", label: t.van.expenseOther },
  ]

  return (
    <Sheet open title={t.van.closeTitle(trip.driverName)} onClose={onClose}>
      <div className="space-y-5">
        {lines.map(({ item }) => (
          <div key={item._id} className="rounded-xl border border-border/70 bg-card p-3">
            <p className="font-bold">{item.productLabel}</p>
            <p className="text-xs text-muted-foreground">{t.van.loadedLine(formatCount(item.loadedQty, lang))}</p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <Field label={t.van.returnedFullLabel}>
                <input
                  inputMode="numeric" className={BIG_INPUT} placeholder="0"
                  value={returned[item.productId]?.full ?? ""}
                  onChange={(e) => setReturned((r) => ({ ...r, [item.productId]: { full: e.target.value.replace(/[^\d]/g, ""), empty: r[item.productId]?.empty ?? "" } }))}
                />
              </Field>
              <Field label={t.van.emptyReturnedLabel}>
                <input
                  inputMode="numeric" className={BIG_INPUT} placeholder="0"
                  value={returned[item.productId]?.empty ?? ""}
                  onChange={(e) => setReturned((r) => ({ ...r, [item.productId]: { full: r[item.productId]?.full ?? "", empty: e.target.value.replace(/[^\d]/g, "") } }))}
                />
              </Field>
            </div>
          </div>
        ))}

        <div className="grid grid-cols-2 gap-3">
          <Field label={t.van.cashLabel}>
            <input inputMode="decimal" className={BIG_INPUT} placeholder="0" value={cash} onChange={(e) => setCash(e.target.value)} />
          </Field>
          <Field label={t.van.dueLabel}>
            <input inputMode="decimal" className={BIG_INPUT} placeholder="0" value={due} onChange={(e) => setDue(e.target.value)} />
          </Field>
        </div>

        <div>
          <p className="mb-2 text-[13px] font-semibold">{t.van.expenseTitle}</p>
          <div className="space-y-3">
            {expenseFields.map(({ kind, label }) => (
              <Field key={kind} label={label}>
                <input
                  inputMode="decimal" className={BIG_INPUT} placeholder="0"
                  value={expense[kind]}
                  onChange={(e) => setExpense((x) => ({ ...x, [kind]: e.target.value }))}
                />
              </Field>
            ))}
            <input
              className={INPUT_CLASS} placeholder={t.van.expenseNotePlaceholder}
              value={expenseNote} onChange={(e) => setExpenseNote(e.target.value)}
            />
          </div>
          {totalExpense > 0 && (
            <div className="mt-3 rounded-xl border border-[#e9a13b]/40 bg-[#e9a13b]/10 p-3">
              <p className="text-sm font-bold">{t.van.expenseAsk}</p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  type="button" aria-pressed={addToMain}
                  className={cn("h-11 rounded-xl text-sm font-bold ring-1 ring-inset transition-colors",
                    addToMain ? "bg-[#175c3a] text-white ring-[#175c3a]" : "bg-card ring-border hover:bg-accent")}
                  onClick={() => setAddToMain(true)}
                >
                  {t.van.expenseYes}
                </button>
                <button
                  type="button" aria-pressed={!addToMain}
                  className={cn("h-11 rounded-xl text-sm font-bold ring-1 ring-inset transition-colors",
                    !addToMain ? "bg-[#175c3a] text-white ring-[#175c3a]" : "bg-card ring-border hover:bg-accent")}
                  onClick={() => setAddToMain(false)}
                >
                  {t.van.expenseNo}
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-border/70 bg-card p-4" aria-label={t.van.previewTitle}>
          <p className="text-[13px] font-bold text-muted-foreground">{t.van.previewTitle}</p>
          <div className="mt-2 space-y-1.5 text-base font-bold">
            <p>{t.van.previewSold(formatCount(totalSold, lang))}</p>
            <p className={emptyDiff === 0 ? "text-[#175c3a] dark:text-green-300" : "text-[#b3271e] dark:text-red-300"}>
              {emptyDiff === 0 ? t.van.emptyOk : emptyDiff < 0 ? t.van.emptyShort(formatCount(-emptyDiff, lang)) : t.van.emptyExtra(formatCount(emptyDiff, lang))}
            </p>
            <p>{t.van.expectedDeposit(formatTaka(expectedDeposit, lang))}</p>
            <p className={cashDiff === 0 ? "text-[#175c3a] dark:text-green-300" : "text-[#b3271e] dark:text-red-300"}>
              {cashDiff === 0 ? t.van.cashOk : cashDiff < 0 ? t.van.cashShort(formatTaka(-cashDiff, lang)) : t.van.cashExtra(formatTaka(cashDiff, lang))}
            </p>
          </div>
        </div>

        {formError && <p className="text-sm font-semibold text-[#b3271e] dark:text-red-300">{formError}</p>}
        <button type="button" className={cn(BTN_PRIMARY, "h-12 w-full text-base")} disabled={busy} onClick={submit}>
          {busy ? t.van.saving : t.van.saveClose}
        </button>
      </div>
    </Sheet>
  )
}
