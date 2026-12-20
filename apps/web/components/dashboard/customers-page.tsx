"use client"

import * as React from "react"
import { Check, LoaderCircle, MapPin, MessageCircle, Navigation, Phone, Plus, Search, Send, UserRound, X } from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"
import {
  ApiError,
  createCustomer,
  customerMapsUrl,
  deactivateCustomer,
  fetchBottlesOut,
  fetchCustomerCustody,
  fetchCustomerDue,
  fetchCustomerDuesBatch,
  fetchCustomerPayments,
  fetchCustomerSales,
  fetchCustomers,
  formatCount,
  formatTaka,
  clearPersistedIdempotencyAttempt,
  idempotencyKeyForAttempt,
  persistedIdempotencyAttempt,
  recordOpeningDuePayment,
  recordSalePayment,
  takaToPoisha,
  updateCustomer,
  type BottlesOutRow,
  type Customer,
  type CustomerCustody,
  type CustomerDue,
  type CustomerLocation,
  type IdempotencyAttempt,
  type PaymentMethod,
  type Sale,
} from "@/lib/api"
import { useToast } from "@/components/toast"
import { useDashboardLanguage } from "./language"
import { useBusinessRole } from "./business-role"
import {
  BTN_GHOST,
  BTN_PRIMARY,
  CARD_SHADOW,
  DueBadge,
  EmptyState,
  ErrorState,
  Field,
  INPUT_CLASS,
  PageHeader,
  Pagination,
  PartialNotice,
  PaymentForm,
  Sheet,
  SkeletonRows,
  saleItemLabel,
  StatusBadge,
  formatDate,
  useApiData,
} from "./ui-bits"

/**
 * Customers — server-paginated list (50/page) + search, page dues in
 * ONE batch request (GET /api/customers/due/batch),
 * add/edit/deactivate, and a detail view with the customer's sales,
 * payments and per-sale due collection (POST /api/sales/:id/payments —
 * payments live on sales in this backend; there is no free-floating
 * customer payment, so collection always targets a real sale).
 */
/** BD numbers are usually stored as 01XXXXXXXXX; wa.me / tel: want the
 * international form. Returns null when there is no usable number. */
function intlPhone(raw?: string | null): string | null {
  if (!raw) return null
  const digits = raw.replace(/\D/g, "")
  if (!digits) return null
  if (digits.startsWith("880")) return digits
  if (digits.startsWith("0")) return `880${digits.slice(1)}`
  return digits
}

/** "1 sale", never "1 sales" — Bangla count in Bangla UI. */
function salesCountLabel(count: number, lang: string): string {
  if (lang === "bn") return `${formatCount(count, "bn")}টি বিক্রি`
  return count === 1 ? "1 sale" : `${formatCount(count, "en")} sales`
}

/** "1 bottle out", never "1 bottles out". */
function bottlesOutLabel(count: number, lang: string): string {
  if (lang === "bn") return `${formatCount(count, "bn")}টা বোতল বাইরে`
  return count === 1 ? "1 bottle out" : `${formatCount(count, "en")} bottles out`
}

/**
 * One-tap due reminder: call, WhatsApp (with a polite pre-written
 * message), or SMS. Renders nothing without a phone number. Used on the
 * customer row and in the detail view.
 */
function ReminderButtons({
  phone,
  duePoisha,
  size = "row",
}: {
  phone?: string | null
  duePoisha: number
  size?: "row" | "detail"
}) {
  const { lang, t } = useDashboardLanguage()
  const intl = intlPhone(phone)
  if (!intl || duePoisha <= 0) return null
  const message = t.pages.customers.reminderMessage(formatTaka(duePoisha, lang))
  const linkClass =
    size === "detail"
      ? "inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-bold shadow-sm transition-transform hover:-translate-y-0.5"
      : "flex h-10 w-10 items-center justify-center rounded-full shadow-sm transition-transform hover:-translate-y-0.5"
  return (
    <>
      <a
        href={`tel:+${intl}`}
        aria-label={t.pages.customers.remindCall}
        title={t.pages.customers.remindCall}
        className={cn(linkClass, "bg-[#175c3a] text-white")}
      >
        <Phone className="size-4" aria-hidden="true" />
        {size === "detail" && t.pages.customers.remindCall}
      </a>
      <a
        href={`https://wa.me/${intl}?text=${encodeURIComponent(message)}`}
        target="_blank"
        rel="noreferrer"
        aria-label={t.pages.customers.remindWhatsApp}
        title={t.pages.customers.remindWhatsApp}
        className={cn(linkClass, "bg-[#25d366] text-[#0b3d20]")}
      >
        <MessageCircle className="size-4" aria-hidden="true" />
        {size === "detail" && t.pages.customers.remindWhatsApp}
      </a>
      {size === "detail" && (
        <a
          href={`sms:+${intl}?&body=${encodeURIComponent(message)}`}
          aria-label={t.pages.customers.remindSms}
          title={t.pages.customers.remindSms}
          className={cn(linkClass, "border border-border bg-card text-foreground")}
        >
          <Send className="size-4" aria-hidden="true" />
          {t.pages.customers.remindSms}
        </a>
      )}
    </>
  )
}

/**
 * One-tap delivery pin: opens the customer's saved location in Google
 * Maps. Renders nothing when no location is saved. Same pill language
 * as the reminder buttons so the row reads as one family of actions.
 */
function MapsButton({ customer, size = "row" }: { customer: Customer; size?: "row" | "detail" }) {
  const { t } = useDashboardLanguage()
  const url = customerMapsUrl(customer)
  if (!url) return null
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      aria-label={t.pages.customers.openInMaps}
      title={t.pages.customers.openInMaps}
      onClick={(event) => event.stopPropagation()}
      className={cn(
        "inline-flex items-center gap-2 rounded-full font-bold shadow-sm transition-all duration-300 hover:-translate-y-0.5",
        size === "detail"
          ? "h-11 bg-[#175c3a] px-4 text-sm text-white shadow-[0_10px_24px_-10px_rgb(23_92_58/0.65)] hover:bg-[#12492e] dark:bg-green-700 dark:hover:bg-green-600"
          : "h-10 w-10 justify-center border border-[#175c3a]/25 bg-[#175c3a]/[0.07] text-[#175c3a] hover:bg-[#175c3a]/[0.13] dark:border-green-300/25 dark:bg-green-300/10 dark:text-green-300"
      )}
    >
      <Navigation className="size-4" aria-hidden="true" />
      {size === "detail" && t.pages.customers.openInMaps}
    </a>
  )
}

/**
 * Customer statement over WhatsApp: the money side (sold / paid / due)
 * and the bottle side (how many cylinders are still with the customer) in
 * one short message — a statement that shows only money is half a
 * statement. Renders nothing without a phone number.
 */
function StatementButton({
  customer,
  due,
  custody,
}: {
  customer: Customer
  due: CustomerDue
  custody: CustomerCustody | null
}) {
  const { lang, t } = useDashboardLanguage()
  const intl = intlPhone(customer.mobile || customer.phone)
  if (!intl) return null
  const lines = [
    t.pages.customers.statementHeading,
    `${t.pages.customers.totalSold}: ${formatTaka(due.totalSoldPoisha, lang)}`,
    `${t.pages.customers.totalPaid}: ${formatTaka(due.totalPaidPoisha, lang)}`,
    `${t.pages.customers.outstanding}: ${formatTaka(due.outstandingDuePoisha, lang)}`,
  ]
  if (custody && custody.totalOut > 0) {
    lines.push(t.pages.customers.statementBottles(formatCount(custody.totalOut, lang)))
    for (const entry of custody.breakdown) {
      lines.push(`• ${entry.brand} ${entry.cylinderSizeKg}kg ×${formatCount(entry.count, lang)}`)
    }
  }
  return (
    <a
      href={`https://wa.me/${intl}?text=${encodeURIComponent(lines.join("\n"))}`}
      target="_blank"
      rel="noreferrer"
      className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-bold shadow-sm transition-transform hover:-translate-y-0.5"
    >
      <Send className="size-4" aria-hidden="true" />
      {t.pages.customers.sendStatement}
    </a>
  )
}

export function CustomersPage() {
  const { lang, t } = useDashboardLanguage()
  const toast = useToast()
  const [searchInput, setSearchInput] = React.useState("")
  const [search, setSearch] = React.useState("")
  const [page, setPage] = React.useState(1)
  const [selectedId, setSelectedId] = React.useState<string | null>(null)
  const detailRef = React.useRef<HTMLDivElement>(null)

  // The detail view renders BELOW the whole customer list — on a long
  // list a tap near the top looked like nothing happened. Bring the
  // detail to the dealer when it opens (same rhythm as the stock
  // page's inline adjust form; reduced-motion jumps instantly).
  // Closing never scrolls.
  React.useEffect(() => {
    if (!selectedId) return
    const timer = window.setTimeout(() => {
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      detailRef.current?.scrollIntoView({
        behavior: reduceMotion ? "auto" : "smooth",
        block: "start",
      })
    }, 80)
    return () => window.clearTimeout(timer)
  }, [selectedId])
  const [sheet, setSheet] = React.useState<{ mode: "add" } | { mode: "edit"; customer: Customer } | null>(null)
  const [dues, setDues] = React.useState<Record<string, CustomerDue | null>>({})

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = searchInput.trim()
      if (next !== search) {
        setRefreshing(true)
        setDues({})
        setPage(1)
        setSearch(next)
      }
    }, 300)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput])

  const [refreshing, setRefreshing] = React.useState(false)
  const { data, error, loading, reload: reloadRaw } = useApiData(
    (signal) => fetchCustomers({ search: search || undefined, page, limit: 50, signal }),
    [search, page]
  )
  // useApiData keeps the previous list while refetching, so right after
  // a save the dealer saw the old (or empty) list for seconds and
  // thought the save was lost. Track the refetch: show loading instead
  // of the empty state, and clear stale dues so old বাকি never shows.
  React.useEffect(() => {
    if (data || error) setRefreshing(false)
  }, [data, error])
  React.useEffect(() => {
    if (data && data.totalPages >= 1 && page > data.totalPages) setPage(data.totalPages)
  }, [data, page])
  const reload = React.useCallback(() => {
    setRefreshing(true)
    setDues({})
    reloadRaw()
  }, [reloadRaw])

  // Dues for the listed page — ONE batch request for the whole page
  // (was one request per customer). A customer missing from the batch
  // response, or a failed batch, degrades to "unknown" (null) rather
  // than breaking the list or showing a made-up zero.
  const customers = data?.customers
  React.useEffect(() => {
    if (!customers || customers.length === 0) return
    const controller = new AbortController()
    fetchCustomerDuesBatch(
      customers.map((c) => c._id),
      controller.signal
    )
      .then((batch) => {
        if (controller.signal.aborted) return
        const byId = new Map(batch.map((due) => [due.customerId, due] as const))
        const next: Record<string, CustomerDue | null> = {}
        for (const c of customers) next[c._id] = byId.get(c._id) ?? null
        setDues(next)
      })
      .catch(() => {
        if (controller.signal.aborted) return
        const next: Record<string, CustomerDue | null> = {}
        for (const c of customers) next[c._id] = null
        setDues(next)
      })
    return () => controller.abort()
  }, [customers])

  // Cylinder custody: which customers still hold the shop's bottles.
  // Refetched whenever the customer list reloads; failure just hides the
  // section (the list itself must never break over it).
  const [bottlesOut, setBottlesOut] = React.useState<BottlesOutRow[]>([])
  React.useEffect(() => {
    if (!data) return
    const controller = new AbortController()
    fetchBottlesOut(controller.signal)
      .then((result) => setBottlesOut(result.customers))
      .catch(() => setBottlesOut([]))
    return () => controller.abort()
  }, [data])

  const selected = customers?.find((c) => c._id === selectedId) ?? null

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.pages.customers.heading}
        sub={t.pages.customers.sub}
        action={
          <button type="button" onClick={() => setSheet({ mode: "add" })} className={BTN_PRIMARY}>
            <Plus className="size-4" aria-hidden="true" />
            {t.pages.customers.addButton}
          </button>
        }
      />

      <div className="ghd-rise relative" style={{ animationDelay: "60ms" }}>
        <Search
          className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <input
          className={cn(INPUT_CLASS, "pl-10")}
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder={t.pages.customers.searchPlaceholder}
          aria-label={t.common.search}
        />
      </div>

      {(loading || refreshing) && <SkeletonRows rows={2} />}
      {error && <ErrorState onRetry={reload} />}
      {data && data.customers.length === 0 && !refreshing && (
        <EmptyState
          icon={UserRound}
          title={search ? t.pages.customers.noResults : t.pages.customers.emptyTitle}
          body={search ? "" : t.pages.customers.emptyBody}
          action={
            !search ? (
              <button type="button" onClick={() => setSheet({ mode: "add" })} className={BTN_PRIMARY}>
                <Plus className="size-4" aria-hidden="true" />
                {t.pages.customers.addButton}
              </button>
            ) : undefined
          }
        />
      )}

      {bottlesOut.length > 0 && (
        <section
          className={cn("ghd-rise rounded-3xl border border-amber-600/30 bg-amber-50 p-5 dark:bg-amber-950/20", CARD_SHADOW)}
          aria-label={t.pages.customers.bottlesOutTitle}
        >
          <h2 className="text-base font-black tracking-tight">{t.pages.customers.bottlesOutTitle}</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">{t.pages.customers.bottlesOutSub}</p>
          <ul className="mt-3 space-y-2" role="list">
            {bottlesOut.map((row) => (
              <li key={row.customerId}>
                <button
                  type="button"
                  onClick={() => setSelectedId(row.customerId)}
                  className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border border-amber-600/20 bg-card px-4 py-3 text-left transition-all hover:-translate-y-0.5"
                >
                  <span className="min-w-0 flex-1 truncate text-sm font-bold">{row.name}</span>
                  <span className="text-sm font-black text-amber-700 tabular-nums dark:text-amber-300">
                    {bottlesOutLabel(row.totalOut, lang)}
                  </span>
                  <span className="w-full truncate text-xs text-muted-foreground">
                    {row.breakdown
                      .map((entry) => `${entry.brand} ${entry.cylinderSizeKg}kg ×${formatCount(entry.count, lang)}`)
                      .join(" · ")}
                    {row.oldestOutDate
                      ? ` · ${t.pages.customers.bottlesOutSince(formatDate(row.oldestOutDate, lang))}`
                      : ""}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {data && data.customers.length > 0 && (
        <ul className={cn("space-y-3", refreshing && "pointer-events-none opacity-60")} role="list" aria-busy={refreshing}>
          {data.customers.map((customer, i) => {
            const due = dues[customer._id]
            const isSelected = customer._id === selectedId
            const custody = bottlesOut.find((row) => row.customerId === customer._id)
            return (
              <li
                key={customer._id}
                className="ghd-rise"
                style={{ animationDelay: `${Math.min(i, 8) * 60}ms` }}
              >
                <div
                  className={cn(
                    "flex items-stretch gap-2 rounded-2xl border bg-card p-4 transition-all duration-300 sm:p-5",
                    CARD_SHADOW,
                    isSelected ? "border-[#175c3a]/50 ring-1 ring-[#175c3a]/30" : "border-border/70"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedId(isSelected ? null : customer._id)}
                    aria-expanded={isSelected}
                    className="min-w-0 flex-1 text-left"
                  >
                    <span className="flex items-start justify-between gap-3">
                      <span className="min-w-0">
                        <span className="block truncate text-[15px] font-bold">{customer.name}</span>
                        <span className="mt-0.5 block truncate text-sm text-muted-foreground">
                          {customer.mobile || customer.phone || "—"}
                          {customer.address ? ` · ${customer.address}` : ""}
                        </span>
                        {due && (
                          <span className="mt-1 block text-xs text-muted-foreground">
                            {salesCountLabel(due.salesCount, lang)}
                          </span>
                        )}
                        {custody && custody.totalOut > 0 && (
                          <span className="mt-1 block text-xs font-semibold text-amber-700 dark:text-amber-300">
                            {bottlesOutLabel(custody.totalOut, lang)}
                          </span>
                        )}
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-1.5">
                        {due ? (
                          <DueBadge poisha={due.outstandingDuePoisha} />
                        ) : customer._id in dues ? (
                          <span className="inline-flex shrink-0 items-center rounded-full bg-muted px-2.5 py-1 text-[11px] font-bold text-muted-foreground ring-1 ring-inset ring-border">
                            {t.common.dueUnknown}
                          </span>
                        ) : (
                          <span className="ghd-shimmer h-6 w-16 rounded-full bg-muted/70" aria-hidden="true" />
                        )}
                        {customer.status !== "active" && <StatusBadge status={customer.status} />}
                      </span>
                    </span>
                  </button>
                  {(customerMapsUrl(customer) || (due && due.outstandingDuePoisha > 0)) && (
                    <span className="flex shrink-0 flex-col justify-center gap-2">
                      <MapsButton customer={customer} />
                      {due && due.outstandingDuePoisha > 0 && (
                        <ReminderButtons
                          phone={customer.mobile || customer.phone}
                          duePoisha={due.outstandingDuePoisha}
                        />
                      )}
                    </span>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {data && data.total > 0 && (
        <Pagination
          page={data.page ?? page}
          totalPages={data.totalPages}
          total={data.total}
          showing={data.customers.length}
          disabled={refreshing}
          onPage={(next) => {
            setRefreshing(true)
            setDues({})
            setSelectedId(null)
            setPage(next)
          }}
        />
      )}

      {selected && (
        <div ref={detailRef} className="ghd-scroll-anchor">
          <CustomerDetail
            key={selected._id}
            customer={selected}
            onClose={() => setSelectedId(null)}
            onEdit={() => setSheet({ mode: "edit", customer: selected })}
            onChanged={reload}
            onDeactivated={() => {
              setSelectedId(null)
              reload()
            }}
          />
        </div>
      )}

      <Sheet
        open={sheet !== null}
        title={
          sheet?.mode === "edit" ? t.pages.customers.editTitle : t.pages.customers.formTitle
        }
        onClose={() => setSheet(null)}
      >
        {sheet && (
          <CustomerForm
            initial={sheet.mode === "edit" ? sheet.customer : null}
            onDone={() => {
              setSheet(null)
              reload()
            }}
          />
        )}
      </Sheet>
    </div>
  )
}

function CustomerForm({
  initial,
  onDone,
}: {
  initial: Customer | null
  onDone: () => void
}) {
  const { t } = useDashboardLanguage()
  const { isStaff } = useBusinessRole()
  const toast = useToast()
  const [name, setName] = React.useState(initial?.name ?? "")
  const [phone, setPhone] = React.useState(initial?.mobile ?? initial?.phone ?? "")
  const [address, setAddress] = React.useState(initial?.address ?? "")
  const [notes, setNotes] = React.useState(initial?.notes ?? "")
  const [location, setLocation] = React.useState<CustomerLocation | null>(initial?.location ?? null)
  const [mapsLink, setMapsLink] = React.useState(initial?.location?.mapsUrl ?? "")
  const [openingDueTaka, setOpeningDueTaka] = React.useState("")
  const [locating, setLocating] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const [nameError, setNameError] = React.useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!name.trim()) {
      setNameError(true)
      return
    }
    const openingDuePoisha =
      !initial && openingDueTaka.trim() !== "" ? takaToPoisha(openingDueTaka) : 0
    if (openingDuePoisha === null || openingDuePoisha < 0) {
      toast.error("আগের বাকির টাকাটা ঠিক করে লিখুন। (Check the opening due amount.)")
      return
    }
    setBusy(true)
    try {
      const pastedLink = mapsLink.trim()
      const payload = {
        name: name.trim(),
        mobile: phone.trim() || undefined,
        address: address.trim() || undefined,
        notes: notes.trim() || undefined,
        // A pasted Maps link wins; else the captured pin; else clear.
        location: pastedLink
          ? { ...(location?.lat !== undefined ? { lat: location.lat, lng: location.lng } : {}), mapsUrl: pastedLink }
          : location,
      }
      if (initial) {
        await updateCustomer(initial._id, payload)
        toast.success(t.pages.customers.updatedToast)
      } else if (openingDuePoisha > 0) {
        // আগের বাকি (opening due): api.ts createCustomer has no such
        // field yet, so send openingDuePoisha (integer poisha, same
        // naming as outstandingDuePoisha) as an extension and verify
        // the server kept it. If it rejects or ignores the field,
        // still create the customer but warn plainly — never let the
        // dealer believe a due was saved when it was not.
        // COORDINATOR: add openingDuePoisha to api.ts createCustomer
        // input + Customer type once the server accepts it.
        type CreateInput = Parameters<typeof createCustomer>[0] & {
          openingDuePoisha?: number
        }
        let savedDue = false
        try {
          const created = (await createCustomer({
            ...payload,
            openingDuePoisha,
          } as CreateInput)) as Awaited<ReturnType<typeof createCustomer>> & {
            openingDuePoisha?: number
          }
          savedDue = created.openingDuePoisha === openingDuePoisha
        } catch (error) {
          // Only a validation rejection (400/422) proves the customer
          // was NOT created, so only then is a retry without the due
          // safe — any other failure might have saved it already.
          if (error instanceof ApiError && (error.status === 400 || error.status === 422)) {
            await createCustomer(payload)
          } else {
            throw error
          }
        }
        if (savedDue) {
          toast.success(t.pages.customers.addedToast)
        } else {
          toast.error(
            "কাস্টমার যোগ হয়েছে, কিন্তু আগের বাকি সেভ হয়নি — বাকিটা আলাদা করে লিখে রাখুন। (Customer added, opening due not saved yet.)"
          )
        }
      } else {
        await createCustomer(payload)
        toast.success(t.pages.customers.addedToast)
      }
      onDone()
    } catch {
      toast.error(t.common.somethingWrong)
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label={t.pages.customers.nameLabel}>
        <input
          className={INPUT_CLASS}
          value={name}
          onChange={(event) => setName(event.target.value)}
          aria-invalid={nameError}
          autoFocus
        />
        {nameError && (
          <span className="mt-1 block text-xs font-semibold text-[#b3271e] dark:text-red-300">
            {t.common.required}
          </span>
        )}
      </Field>
      <Field label={t.pages.customers.phoneLabel}>
        <input className={INPUT_CLASS} value={phone} onChange={(event) => setPhone(event.target.value)} inputMode="tel" />
      </Field>
      <Field label={t.pages.customers.addressLabel}>
        <input className={INPUT_CLASS} value={address} onChange={(event) => setAddress(event.target.value)} />
      </Field>
      {/* আগের বাকি is the owner's old ledger — staff add the customer
          only; the owner records any opening due himself. */}
      {!initial && !isStaff && (
        <Field
          label="আগের বাকি (Opening due, optional)"
          hint="আগে থেকে এই কাস্টমারের বাকি থাকলে টাকাটা লিখুন — না থাকলে খালি রাখুন।"
        >
          <input
            className={INPUT_CLASS}
            value={openingDueTaka}
            onChange={(event) => setOpeningDueTaka(event.target.value)}
            inputMode="decimal"
            placeholder="0"
          />
        </Field>
      )}
      <div className="rounded-2xl border border-[#175c3a]/20 bg-gradient-to-br from-[#175c3a]/[0.06] via-transparent to-[#e9a13b]/[0.08] p-4 dark:border-green-300/20">
        <p className="flex items-center gap-2 text-[13px] font-bold text-foreground/90">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#175c3a] text-white shadow-[0_8px_18px_-8px_rgb(23_92_58/0.8)] dark:bg-green-700">
            <MapPin className="size-3.5" aria-hidden="true" />
          </span>
          {t.pages.customers.locationLabel}
        </p>
        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
          {t.pages.customers.locationHint}
        </p>
        {location?.lat !== undefined && (
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#175c3a] px-3 py-1.5 text-xs font-bold text-white shadow-sm dark:bg-green-700">
            <Check className="size-3.5" aria-hidden="true" />
            {t.pages.customers.locationSaved}
            <button
              type="button"
              aria-label={t.pages.customers.locationClear}
              title={t.pages.customers.locationClear}
              onClick={() => setLocation(null)}
              className="ml-1 flex h-5 w-5 items-center justify-center rounded-full bg-white/20 transition-colors hover:bg-white/35"
            >
              <X className="size-3" aria-hidden="true" />
            </button>
          </p>
        )}
        <button
          type="button"
          disabled={locating}
          onClick={() => {
            if (!navigator.geolocation) {
              toast.error(t.pages.customers.locationFailed)
              return
            }
            setLocating(true)
            navigator.geolocation.getCurrentPosition(
              (position) => {
                setLocation({
                  lat: position.coords.latitude,
                  lng: position.coords.longitude,
                  ...(mapsLink.trim() ? { mapsUrl: mapsLink.trim() } : {}),
                })
                setLocating(false)
              },
              () => {
                setLocating(false)
                toast.error(t.pages.customers.locationFailed)
              },
              { enableHighAccuracy: true, timeout: 15000 }
            )
          }}
          className="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-[#175c3a]/30 bg-card px-4 text-sm font-bold text-[#175c3a] shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#175c3a]/[0.06] disabled:pointer-events-none disabled:opacity-60 dark:border-green-300/30 dark:text-green-300 dark:hover:bg-green-300/10"
        >
          {locating ? (
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Navigation className="size-4" aria-hidden="true" />
          )}
          {locating ? t.pages.customers.locationCapturing : t.pages.customers.locationCapture}
        </button>
        <input
          className={cn(INPUT_CLASS, "mt-2.5 bg-card")}
          value={mapsLink}
          onChange={(event) => setMapsLink(event.target.value)}
          placeholder={t.pages.customers.locationPastePlaceholder}
          inputMode="url"
          aria-label={t.pages.customers.locationPastePlaceholder}
        />
      </div>
      <Field label={t.pages.customers.noteLabel}>
        <textarea
          className={cn(INPUT_CLASS, "h-auto py-2.5")}
          rows={3}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />
      </Field>
      <button type="submit" disabled={busy} className={cn(BTN_PRIMARY, "w-full")}>
        {busy ? t.common.saving : t.common.save}
      </button>
    </form>
  )
}

function CustomerDetail({
  customer,
  onClose,
  onEdit,
  onChanged,
  onDeactivated,
}: {
  customer: Customer
  onClose: () => void
  onEdit: () => void
  onChanged: () => void
  onDeactivated: () => void
}) {
  const { lang, t } = useDashboardLanguage()
  const { isStaff } = useBusinessRole()
  const toast = useToast()
  const [confirmingDeactivate, setConfirmingDeactivate] = React.useState(false)
  const [busy, setBusy] = React.useState(false)

  const [refreshing, setRefreshing] = React.useState(false)
  const { data, error, loading, reload: reloadRaw } = useApiData(
    async (signal) => {
      // Partial-load resilience: due / sales / payments degrade
      // independently — one failure shows the rest under a notice
      // instead of replacing the whole detail with an error card.
      const [dueResult, salesResult, paymentsResult, custodyResult] = await Promise.allSettled([
        fetchCustomerDue(customer._id, signal),
        fetchCustomerSales(customer._id, signal),
        fetchCustomerPayments(customer._id, signal),
        fetchCustomerCustody(customer._id, signal),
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
                customerId: customer._id,
                salesCount: 0,
                salesWithDue: 0,
                totalSoldPoisha: 0,
                totalPaidPoisha: 0,
                outstandingDuePoisha: 0,
              },
        sales: salesResult.status === "fulfilled" ? salesResult.value.sales : [],
        payments: paymentsResult.status === "fulfilled" ? paymentsResult.value.payments : [],
        custody: (custodyResult.status === "fulfilled" ? custodyResult.value : null) as
          | CustomerCustody
          | null,
        partial:
          dueResult.status === "rejected" ||
          salesResult.status === "rejected" ||
          paymentsResult.status === "rejected",
      }
    },
    [customer._id]
  )

  // Same stale-UI guard as the list: after collecting বাকি, show
  // loading until fresh figures land instead of the old due.
  React.useEffect(() => {
    if (data || error) setRefreshing(false)
  }, [data, error])
  const reload = React.useCallback(() => {
    setRefreshing(true)
    reloadRaw()
  }, [reloadRaw])

  const deactivate = async () => {
    setBusy(true)
    try {
      await deactivateCustomer(customer._id)
      toast.success(t.pages.customers.deactivatedToast)
      onDeactivated()
    } catch {
      toast.error(t.common.somethingWrong)
      setBusy(false)
    }
  }

  return (
    <section
      className={cn("ghd-rise rounded-3xl border border-border/70 bg-card p-5 sm:p-6", CARD_SHADOW)}
      aria-label={customer.name}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-xl font-black tracking-tight [font-family:var(--font-display)]">
            {customer.name}
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {customer.mobile || customer.phone || "—"}
            {customer.address ? ` · ${customer.address}` : ""}
          </p>
          {customer.notes && <p className="mt-1 text-sm text-muted-foreground">{customer.notes}</p>}
          {customerMapsUrl(customer) && (
            <div className="mt-3">
              <MapsButton customer={customer} size="detail" />
            </div>
          )}
        </div>
        <div className="flex shrink-0 gap-2">
          {!isStaff && (
            <button type="button" onClick={onEdit} className={BTN_GHOST}>
              {t.common.edit}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow-sm transition-colors hover:bg-accent hover:text-foreground"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {(loading || refreshing) && (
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
          <dl className="mt-5 grid grid-cols-3 gap-3">
            {[
              { label: t.pages.customers.totalSold, value: data.due.totalSoldPoisha },
              { label: t.pages.customers.totalPaid, value: data.due.totalPaidPoisha },
              { label: "বাকি পাওনা (Due)", value: data.due.outstandingDuePoisha },
            ].map((stat) => (
              <div key={stat.label} className="rounded-2xl bg-muted/50 px-3.5 py-3 dark:bg-white/[0.04]">
                <dt className="text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
                  {stat.label}
                </dt>
                <dd className="mt-1 truncate text-base font-black tabular-nums sm:text-lg">
                  {formatTaka(stat.value, lang)}
                </dd>
              </div>
            ))}
          </dl>

          {data.custody && data.custody.totalOut > 0 && (
            <div className="mt-4 rounded-2xl border border-amber-600/30 bg-amber-50 px-4 py-3 dark:bg-amber-950/20">
              <p className="text-sm font-black text-amber-800 dark:text-amber-200">
                {t.pages.customers.bottlesOut}:{" "}
                {bottlesOutLabel(data.custody.totalOut, lang)}
              </p>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {data.custody.breakdown
                  .map(
                    (entry) =>
                      `${entry.brand} ${entry.cylinderSizeKg}kg ×${formatCount(entry.count, lang)}`
                  )
                  .join(" · ")}
                {data.custody.oldestOutDate
                  ? ` · ${t.pages.customers.bottlesOutSince(formatDate(data.custody.oldestOutDate, lang))}`
                  : ""}
              </p>
            </div>
          )}

          {data.due.outstandingDuePoisha > 0 && (
            <div className="mt-4">
              <p className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
                {t.pages.customers.remindTitle}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <ReminderButtons
                  phone={customer.mobile || customer.phone}
                  duePoisha={data.due.outstandingDuePoisha}
                  size="detail"
                />
                <StatementButton customer={customer} due={data.due} custody={data.custody} />
              </div>
            </div>
          )}

          {(data.due.openingDueRemainingPoisha ?? 0) > 0 && (
            <OpeningDueCollect
              customerId={customer._id}
              remainingPoisha={data.due.openingDueRemainingPoisha ?? 0}
              onPaid={() => {
                reload()
                onChanged()
              }}
            />
          )}

          <h3 className="mt-6 text-sm font-bold tracking-wide">{t.pages.customers.detailSales}</h3>
          {data.sales.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">{t.pages.customers.noSales}</p>
          ) : (
            <ul className="mt-3 space-y-2.5" role="list">
              {data.sales.map((sale) => (
                <CustomerSaleRow
                  key={sale._id}
                  sale={sale}
                  onPaid={() => {
                    reload()
                    onChanged()
                  }}
                />
              ))}
            </ul>
          )}

          <h3 className="mt-6 text-sm font-bold tracking-wide">{t.pages.customers.detailPayments}</h3>
          {data.payments.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">{t.pages.customers.noPayments}</p>
          ) : (
            <ul className="mt-3 divide-y divide-border/70" role="list">
              {data.payments.map((payment) => (
                <li key={payment._id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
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

          {!isStaff && customer.status === "active" && (
            <div className="mt-7 border-t border-dashed border-border pt-4">
              {confirmingDeactivate ? (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <p className="flex-1 text-sm text-muted-foreground">
                    {t.pages.customers.deactivateConfirm}
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={deactivate}
                      className="inline-flex h-10 items-center rounded-full bg-[#b3271e] px-4 text-sm font-semibold text-white transition-opacity disabled:opacity-60"
                    >
                      {t.pages.customers.deactivate}
                    </button>
                    <button type="button" onClick={() => setConfirmingDeactivate(false)} className={BTN_GHOST}>
                      {t.common.cancel}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmingDeactivate(true)}
                  className="text-sm font-semibold text-[#b3271e] hover:underline dark:text-red-300"
                >
                  {t.pages.customers.deactivate}
                </button>
              )}
            </div>
          )}
        </>
      )}
    </section>
  )
}


function OpeningDueCollect({
  customerId,
  remainingPoisha,
  onPaid,
}: {
  customerId: string
  remainingPoisha: number
  onPaid: () => void
}) {
  const { lang, t } = useDashboardLanguage()
  const toast = useToast()
  const [collecting, setCollecting] = React.useState(false)
  // Stable payment key: retrying after an uncertain failure reuses it
  // (no double payment); editing amount/method mints a new one.
  const paymentAttemptRef = React.useRef<IdempotencyAttempt | null>(null)
  const submit = async (amountPoisha: number, method: PaymentMethod) => {
    paymentAttemptRef.current = idempotencyKeyForAttempt(
      paymentAttemptRef.current,
      JSON.stringify([customerId, amountPoisha, method]),
      "openingdue"
    )
    try {
      await recordOpeningDuePayment(customerId, {
        amountPoisha,
        method,
        idempotencyKey: paymentAttemptRef.current.key,
      })
      paymentAttemptRef.current = null
      toast.success(t.pages.customers.paymentRecorded)
      setCollecting(false)
      onPaid()
    } catch {
      toast.error(t.common.somethingWrong)
    }
  }
  return (
    <div className="mt-4 rounded-2xl border border-border/60 px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-bold">
          আগের বাকি (Opening due):{" "}
          <strong className="tabular-nums">{formatTaka(remainingPoisha, lang)}</strong>
        </p>
        {!collecting && (
          <button
            type="button"
            onClick={() => setCollecting(true)}
            className="text-sm font-bold text-[#175c3a] hover:underline dark:text-green-300"
          >
            {t.pages.customers.payForSale}
          </button>
        )}
      </div>
      {collecting && (
        <div className="mt-3 border-t border-dashed border-border pt-3">
          <PaymentForm
            maxPoisha={remainingPoisha}
            onSubmit={submit}
            submitLabel={t.common.recordPayment}
          />
          <button
            type="button"
            onClick={() => setCollecting(false)}
            className="mt-2 text-sm font-semibold text-muted-foreground hover:underline"
          >
            {t.common.cancel}
          </button>
        </div>
      )}
    </div>
  )
}

function CustomerSaleRow({ sale, onPaid }: { sale: Sale; onPaid: () => void }) {
  const { lang, t } = useDashboardLanguage()
  const toast = useToast()
  const [collecting, setCollecting] = React.useState(false)
  // Persisted payment key (same fingerprint as the sales list and
  // the create form's paid-now payment): an uncertain-failure retry
  // reuses it instead of double-recording.
  const itemSummary = sale.items
    .map((item) => `${saleItemLabel(item)} ×${formatCount(item.quantity, lang)}`)
    .join(", ")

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
      toast.success(t.pages.customers.paymentRecorded)
      setCollecting(false)
      onPaid()
    } catch {
      toast.error(t.common.somethingWrong)
    }
  }

  return (
    <li className="rounded-2xl border border-border/60 px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-bold">
          {t.pages.customers.invoice} {sale.invoiceNumber}
          <span className="ml-2 font-medium text-muted-foreground">{formatDate(sale.saleDate, lang)}</span>
        </p>
        <StatusBadge status={sale.status} />
      </div>
      <p className="mt-1 truncate text-sm text-muted-foreground">{itemSummary}</p>
      {sale.soldByName && (
        <p className="mt-0.5 text-[13px] font-semibold text-muted-foreground">
          {t.staff.soldBy(sale.soldByName)}
        </p>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm tabular-nums">
        <span>
          {t.common.total}: <strong>{formatTaka(sale.total, lang)}</strong>
        </span>
        <span>
          {t.common.paid}: <strong>{formatTaka(sale.paidAmount, lang)}</strong>
        </span>
        <span>
          বাকি (Due): <strong>{formatTaka(sale.dueAmount, lang)}</strong>
        </span>
        {sale.dueAmount > 0 && !collecting && (
          <button
            type="button"
            onClick={() => setCollecting(true)}
            className="ml-auto text-sm font-bold text-[#175c3a] hover:underline dark:text-green-300"
          >
            {t.pages.customers.payForSale}
          </button>
        )}
      </div>
      {collecting && sale.dueAmount > 0 && (
        <div className="mt-3 border-t border-dashed border-border pt-3">
          <PaymentForm
            maxPoisha={sale.dueAmount}
            onSubmit={submitPayment}
            submitLabel={t.common.recordPayment}
          />
          <button
            type="button"
            onClick={() => setCollecting(false)}
            className="mt-2 text-sm font-semibold text-muted-foreground hover:underline"
          >
            {t.common.cancel}
          </button>
        </div>
      )}
    </li>
  )
}
