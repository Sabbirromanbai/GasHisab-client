"use client"

import * as React from "react"
import { ChevronRight, Plus, ReceiptText } from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"
import {
  createExpense,
  createExpenseCategory,
  fetchExpenseCategories,
  fetchExpenses,
  formatTaka,
  newIdempotencyKey,
  PAYMENT_METHODS,
  takaToPoisha,
  voidExpense,
  type Expense,
  type PaymentMethod,
} from "@/lib/api"
import { useToast } from "@/components/toast"
import { useDashboardLanguage } from "./language"
import {
  BTN_PRIMARY,
  CARD_SHADOW,
  EmptyState,
  ErrorState,
  Field,
  INPUT_CLASS,
  PageHeader,
  SELECT_CLASS,
  Sheet,
  SkeletonRows,
  StatusBadge,
  currentMonthValue,
  formatDate,
  todayInputValue,
  useApiData,
} from "./ui-bits"

/**
 * Expenses (Step 8) — dealer costs in their own stream, never mixed
 * with supplier money. List filters by month / category / status via
 * GET /api/expenses (response carries totalAmountPoisha for the exact
 * filter). Corrections are voids only — the backend has no delete,
 * and a voided row leaves every total but stays in history.
 */
/**
 * Stale-UI guard for saves. useApiData's reload() is fire-and-forget
 * and its `loading` is only true before the FIRST data lands, so after
 * a save the success toast used to appear over the old (or empty) list
 * for seconds. This tracks a post-save refetch: `refreshing` hides the
 * empty state behind skeletons, and reloadAndWait() resolves when the
 * fresh data (or an error) lands so forms toast only after the list
 * is current. TODO(ui-bits): fold this into useApiData itself
 * (`refreshing` + `reload(): Promise<void>`) so customers/sales/refill
 * get the same behaviour without copying this hook.
 */
function useRefreshingReload(data: unknown, error: boolean, reload: () => void) {
  const [refreshing, setRefreshing] = React.useState(false)
  const waitersRef = React.useRef<Array<() => void>>([])

  React.useEffect(() => {
    setRefreshing(false)
    const waiters = waitersRef.current
    waitersRef.current = []
    waiters.forEach((resolve) => resolve())
  }, [data, error])

  const reloadAndWait = React.useCallback(() => {
    setRefreshing(true)
    reload()
    return new Promise<void>((resolve) => {
      waitersRef.current.push(resolve)
      // Never hang a form if the refetch fails without changing
      // data/error — the list then shows its error/partial state.
      window.setTimeout(resolve, 10000)
    })
  }, [reload])

  const beginRefresh = React.useCallback(() => setRefreshing(true), [])
  return { refreshing, reloadAndWait, beginRefresh }
}


/**
 * Bangla-first display names for the common expense categories.
 * Categories are dealer-created rows, so this only relabels known
 * English names for display — the saved value/name never changes,
 * and an unknown (or already-Bangla) name shows exactly as saved.
 */
const CATEGORY_BANGLA: Record<string, string> = {
  rent: "ভাড়া",
  "shop rent": "দোকান ভাড়া",
  "godown rent": "গোডাউন ভাড়া",
  transport: "পরিবহন",
  transportation: "পরিবহন",
  fuel: "জ্বালানি",
  salary: "বেতন",
  salaries: "বেতন",
  wages: "মজুরি",
  electricity: "বিদ্যুৎ",
  "electric bill": "বিদ্যুৎ বিল",
  gas: "গ্যাস",
  water: "পানি",
  maintenance: "মেরামত",
  repair: "মেরামত",
  repairs: "মেরামত",
  food: "খাবার",
  loading: "লোডিং",
  unloading: "আনলোডিং",
  "loading unloading": "লোডিং-আনলোডিং",
  labour: "শ্রমিক",
  labor: "শ্রমিক",
  mobile: "মোবাইল",
  internet: "ইন্টারনেট",
  office: "অফিস",
  stationery: "স্টেশনারি",
  tax: "কর",
  license: "লাইসেন্স",
  licence: "লাইসেন্স",
  marketing: "মার্কেটিং",
  advertisement: "বিজ্ঞাপন",
  tea: "চা-নাস্তা",
  misc: "অন্যান্য",
  miscellaneous: "অন্যান্য",
  other: "অন্যান্য",
  others: "অন্যান্য",
}

function categoryLabel(name: string): string {
  const bangla = CATEGORY_BANGLA[name.trim().toLowerCase()]
  return bangla ? `${bangla} / ${name.trim()}` : name
}

export function ExpensesPage() {
  const { lang, t } = useDashboardLanguage()
  const [month, setMonth] = React.useState(currentMonthValue())
  const [categoryId, setCategoryId] = React.useState("")
  const [status, setStatus] = React.useState<"posted" | "voided" | "all">("posted")
  const [formOpen, setFormOpen] = React.useState(false)
  const [voiding, setVoiding] = React.useState<Expense | null>(null)
  const [selected, setSelected] = React.useState<Expense | null>(null)

  const categories = useApiData((signal) => fetchExpenseCategories(signal), [])
  const categoriesRefresh = useRefreshingReload(categories.data, categories.error, categories.reload)
  const { data, error, loading, reload } = useApiData(
    (signal) =>
      fetchExpenses({
        month,
        categoryId: categoryId || undefined,
        status: status === "all" ? undefined : status,
        signal,
      }),
    [month, categoryId, status]
  )
  const { refreshing, reloadAndWait, beginRefresh } = useRefreshingReload(data, error, reload)

  // Filter changes refetch too — mark refreshing so the previous
  // month's list/total is not read as the new month's while it loads.
  const firstFilterRef = React.useRef(true)
  React.useEffect(() => {
    if (firstFilterRef.current) {
      firstFilterRef.current = false
      return
    }
    beginRefresh()
  }, [month, categoryId, status, beginRefresh])

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.pages.expenses.heading}
        sub={t.pages.expenses.sub}
        action={
          <button type="button" onClick={() => setFormOpen(true)} className={BTN_PRIMARY}>
            <Plus className="size-4" aria-hidden="true" />
            {t.pages.expenses.addButton}
          </button>
        }
      />

      <div className="ghd-rise flex flex-wrap items-end gap-3">
        <Field label={t.pages.expenses.monthLabel}>
          <input
            type="month"
            className={INPUT_CLASS}
            value={month}
            onChange={(event) => setMonth(event.target.value)}
          />
        </Field>
        <Field label={t.pages.expenses.categoryLabel}>
          <select className={SELECT_CLASS} value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
            <option value="">{t.pages.expenses.statusFilter.all}</option>
            {(categories.data ?? []).map((category) => (
              <option key={category._id} value={category._id}>
                {categoryLabel(category.name)}
              </option>
            ))}
          </select>
        </Field>
        <div className="flex gap-1.5" role="group" aria-label={t.common.status}>
          {(["posted", "voided", "all"] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={status === option}
              onClick={() => setStatus(option)}
              className={cn(
                "rounded-full px-3.5 py-2 text-[13px] font-bold transition-colors",
                status === option
                  ? "bg-[#175c3a] text-white dark:bg-green-700"
                  : "border border-border bg-card text-muted-foreground hover:bg-accent"
              )}
            >
              {t.pages.expenses.statusFilter[option]}
            </button>
          ))}
        </div>
        {data && (
          <p className="ml-auto text-sm tabular-nums" aria-busy={refreshing}>
            {t.pages.expenses.totalForPeriod}:{" "}
            {refreshing ? (
              <span className="text-muted-foreground">{t.common.loading}</span>
            ) : (
              <strong className="text-lg font-black">{formatTaka(data.totalAmountPoisha, lang)}</strong>
            )}
          </p>
        )}
      </div>

      {(loading || (refreshing && data?.expenses.length === 0)) && <SkeletonRows />}
      {error && <ErrorState onRetry={reload} />}
      {refreshing && data && data.expenses.length > 0 && (
        <p className="text-sm text-muted-foreground" aria-busy="true">
          {t.common.loading}
        </p>
      )}
      {data && !refreshing && data.expenses.length === 0 && (
        <EmptyState
          icon={ReceiptText}
          title={t.pages.expenses.emptyTitle}
          body={t.pages.expenses.emptyBody}
          action={
            <button type="button" onClick={() => setFormOpen(true)} className={BTN_PRIMARY}>
              <Plus className="size-4" aria-hidden="true" />
              {t.pages.expenses.addButton}
            </button>
          }
        />
      )}

      {data && data.expenses.length > 0 && (
        <ul className="space-y-2.5" role="list">
          {data.expenses.map((expense, i) => (
            <li
              key={expense._id}
              onClick={() => setSelected(expense)}
              title={t.pages.expenses.detailsHint}
              className={cn(
                "ghd-rise flex cursor-pointer items-center gap-3.5 rounded-2xl border border-border/70 bg-card px-4 py-3.5 transition-colors hover:bg-accent/60 active:bg-accent",
                CARD_SHADOW
              )}
              style={{ animationDelay: `${Math.min(i, 8) * 50}ms` }}
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">
                  {categoryLabel(expense.category)}
                  <span className="ml-2 font-medium text-muted-foreground">
                    {expense.expenseNumber} · {formatDate(expense.expenseDate, lang)}
                  </span>
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {t.common.methods[expense.method]}
                  {expense.note ? ` · ${expense.note}` : ""}
                  {expense.status === "voided" && expense.voidReason ? ` · ${expense.voidReason}` : ""}
                </p>
              </div>
              <span className="shrink-0 text-base font-black tabular-nums">
                {formatTaka(expense.amountPoisha, lang)}
              </span>
              <StatusBadge status={expense.status} />
              {expense.status === "posted" && (
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation()
                    setVoiding(expense)
                  }}
                  className="shrink-0 text-sm font-bold text-[#b3271e] hover:underline dark:text-red-300"
                >
                  {t.pages.expenses.voidButton}
                </button>
              )}
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </li>
          ))}
        </ul>
      )}

      <Sheet open={formOpen} title={t.pages.expenses.formTitle} onClose={() => setFormOpen(false)}>
        <ExpenseForm
          categories={categories.data ?? []}
          onCategoryAdded={() => categoriesRefresh.reloadAndWait()}
          onDone={async () => {
            await reloadAndWait()
            setFormOpen(false)
          }}
        />
      </Sheet>

      <Sheet open={selected !== null} title={t.pages.expenses.detailsTitle} onClose={() => setSelected(null)}>
        {selected && (
          <ExpenseDetail
            expense={selected}
            onVoid={() => {
              setSelected(null)
              setVoiding(selected)
            }}
          />
        )}
      </Sheet>

      <Sheet open={voiding !== null} title={t.pages.expenses.voidTitle} onClose={() => setVoiding(null)}>
        {voiding && (
          <VoidForm
            expense={voiding}
            onDone={async () => {
              await reloadAndWait()
              setVoiding(null)
            }}
          />
        )}
      </Sheet>
    </div>
  )
}

function ExpenseForm({
  categories,
  onCategoryAdded,
  onDone,
}: {
  categories: { _id: string; name: string; status: string }[]
  onCategoryAdded: () => Promise<void>
  onDone: () => Promise<void>
}) {
  const { t } = useDashboardLanguage()
  const toast = useToast()
  const [categoryId, setCategoryId] = React.useState("")
  const [newCategory, setNewCategory] = React.useState("")
  const [amount, setAmount] = React.useState("")
  const [date, setDate] = React.useState(todayInputValue())
  const [method, setMethod] = React.useState<PaymentMethod>("cash")
  const [note, setNote] = React.useState("")
  const [reference, setReference] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const keyRef = React.useRef(newIdempotencyKey("expense"))

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const poisha = takaToPoisha(amount)
    if (poisha === null || poisha <= 0 || (!categoryId && !newCategory.trim())) {
      toast.error(t.common.somethingWrong)
      return
    }
    setBusy(true)
    try {
      let finalCategoryId = categoryId
      if (newCategory.trim()) {
        const created = await createExpenseCategory(newCategory.trim())
        finalCategoryId = created._id
        await onCategoryAdded()
        toast.success(t.pages.expenses.categoryAdded)
      }
      await createExpense({
        categoryId: finalCategoryId,
        amountPoisha: poisha,
        expenseDate: date || undefined,
        method,
        note: note.trim() || undefined,
        reference: reference.trim() || undefined,
        idempotencyKey: keyRef.current,
      })
      await onDone()
      toast.success(t.pages.expenses.savedToast)
    } catch {
      toast.error(t.common.somethingWrong)
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label={t.pages.expenses.categoryLabel}>
        <select className={SELECT_CLASS} value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
          <option value="">—</option>
          {categories
            .filter((c) => c.status === "active")
            .map((category) => (
              <option key={category._id} value={category._id}>
                {categoryLabel(category.name)}
              </option>
            ))}
        </select>
      </Field>
      <Field label={t.pages.expenses.newCategoryLabel}>
        <input className={INPUT_CLASS} value={newCategory} onChange={(event) => setNewCategory(event.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t.pages.expenses.amountLabel}>
          <input className={INPUT_CLASS} inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} />
        </Field>
        <Field label={t.pages.expenses.dateLabel}>
          <input type="date" className={INPUT_CLASS} value={date} onChange={(event) => setDate(event.target.value)} />
        </Field>
      </div>
      <Field label={t.common.method}>
        <select className={SELECT_CLASS} value={method} onChange={(event) => setMethod(event.target.value as PaymentMethod)}>
          {PAYMENT_METHODS.map((m) => (
            <option key={m} value={m}>
              {t.common.methods[m]}
            </option>
          ))}
        </select>
      </Field>
      <Field label={t.pages.expenses.noteLabel}>
        <input className={INPUT_CLASS} value={note} onChange={(event) => setNote(event.target.value)} />
      </Field>
      <Field label={t.pages.expenses.referenceLabel}>
        <input className={INPUT_CLASS} value={reference} onChange={(event) => setReference(event.target.value)} />
      </Field>
      <button type="submit" disabled={busy} className={cn(BTN_PRIMARY, "w-full")}>
        {busy ? t.common.saving : t.common.save}
      </button>
    </form>
  )
}

function VoidForm({ expense, onDone }: { expense: Expense; onDone: () => Promise<void> }) {
  const { lang, t } = useDashboardLanguage()
  const toast = useToast()
  const [reason, setReason] = React.useState("")
  const [busy, setBusy] = React.useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    try {
      await voidExpense(expense._id, reason.trim() || undefined)
      await onDone()
      toast.success(t.pages.expenses.voidedToast)
    } catch {
      toast.error(t.common.somethingWrong)
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="rounded-2xl bg-muted/50 px-4 py-3 text-sm leading-relaxed text-muted-foreground dark:bg-white/[0.04]">
        <strong className="text-foreground">
          {categoryLabel(expense.category)} · {formatTaka(expense.amountPoisha, lang)}
        </strong>{" "}
        — {t.pages.expenses.voidBody}
      </p>
      <Field label={t.pages.expenses.voidReasonLabel}>
        <input className={INPUT_CLASS} value={reason} onChange={(event) => setReason(event.target.value)} autoFocus />
      </Field>
      <button
        type="submit"
        disabled={busy}
        className="inline-flex h-11 w-full items-center justify-center rounded-full bg-[#b3271e] px-5 text-sm font-semibold text-white transition-opacity disabled:opacity-60"
      >
        {busy ? t.common.saving : t.pages.expenses.voidButton}
      </button>
    </form>
  )
}

/** Date + time in Dhaka time — the list only shows the day, the detail shows when it was recorded. */
function formatDateTime(iso: string | undefined, lang: "en" | "bn"): string {
  if (!iso) return "—"
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return "—"
  return new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Dhaka",
  }).format(date)
}

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5">
      <dt className="shrink-0 text-sm text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right text-sm font-semibold break-words">{children}</dd>
    </div>
  )
}

/**
 * Full expense detail, opened by tapping a list row. Everything shown
 * comes from the list payload itself (GET /api/expenses carries the
 * full record), so the sheet opens instantly with no extra fetch.
 * The list payload has no "recorded by" or updated-at field — those
 * simply aren't shown.
 */
function ExpenseDetail({ expense, onVoid }: { expense: Expense; onVoid: () => void }) {
  const { lang, t } = useDashboardLanguage()
  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-base font-bold">{categoryLabel(expense.category)}</p>
          <p className="text-xs text-muted-foreground">
            {t.pages.expenses.numberLabel}: {expense.expenseNumber}
          </p>
        </div>
        <StatusBadge status={expense.status} />
      </div>

      <p className="mt-4 text-3xl font-black tabular-nums">{formatTaka(expense.amountPoisha, lang)}</p>

      <dl className="mt-4 divide-y divide-border/60 border-y border-border/60">
        <DetailRow label={t.pages.expenses.categoryLabel}>{categoryLabel(expense.category)}</DetailRow>
        <DetailRow label={t.pages.expenses.dateLabel}>{formatDate(expense.expenseDate, lang)}</DetailRow>
        <DetailRow label={t.common.method}>{t.common.methods[expense.method]}</DetailRow>
        {expense.reference && <DetailRow label={t.pages.expenses.referenceLabel}>{expense.reference}</DetailRow>}
        {expense.note && (
          <DetailRow label={t.pages.expenses.noteLabel}>
            <span className="whitespace-pre-wrap">{expense.note}</span>
          </DetailRow>
        )}
        <DetailRow label={t.common.status}>{t.pages.expenses.statusFilter[expense.status]}</DetailRow>
        {expense.status === "voided" && expense.voidReason && (
          <DetailRow label={t.pages.expenses.voidReasonLabel}>{expense.voidReason}</DetailRow>
        )}
        <DetailRow label={t.pages.expenses.recordedLabel}>{formatDateTime(expense.createdAt, lang)}</DetailRow>
      </dl>

      {expense.status === "posted" && (
        <button
          type="button"
          onClick={onVoid}
          className="mt-5 inline-flex h-11 w-full items-center justify-center rounded-full bg-[#b3271e] px-5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
        >
          {t.pages.expenses.voidButton}
        </button>
      )}
    </div>
  )
}
