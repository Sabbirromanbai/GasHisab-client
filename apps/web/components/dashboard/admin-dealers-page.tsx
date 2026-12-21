"use client"

import * as React from "react"
import Link from "next/link"
import { Ban, CalendarPlus, ChevronRight, FlaskConical, RotateCcw, Search, Store, Trash2 } from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"
import {
  adminCancelSubscription,
  adminExtendSubscription,
  adminPermanentDeleteDealer,
  adminRestoreDealer,
  fetchAdminBusinesses,
  formatCount,
  type AdminBusinessListItem,
} from "@/lib/api"
import { useToast } from "@/components/toast"
import { useDashboardLanguage } from "./language"
import { PlanChip, PremiumCrown } from "./premium-badge"
import {
  ConfirmDialog,
  NotAuthorizedState,
  SubscriptionChip,
  useAdminData,
} from "./admin-bits"
import {
  CARD_SHADOW,
  EmptyState,
  ErrorState,
  INPUT_CLASS,
  PageHeader,
  SELECT_CLASS,
  SkeletonRows,
  formatDate,
} from "./ui-bits"

/**
 * /admin/dealers — every business on the platform, searchable by name,
 * owner, email or phone and filterable by subscription state. A row
 * opens the dealer detail screen where the plan is managed by hand.
 */
type DealersView = "real" | "demo" | "deleted"

export function AdminDealersPage() {
  const { lang, t } = useDashboardLanguage()
  const toast = useToast()
  const [view, setView] = React.useState<DealersView>("real")
  const [search, setSearch] = React.useState("")
  const [query, setQuery] = React.useState("")
  const [status, setStatus] = React.useState("")
  const [restoringId, setRestoringId] = React.useState<string | null>(null)
  const [eraseTarget, setEraseTarget] = React.useState<AdminBusinessListItem | null>(null)
  const [erasing, setErasing] = React.useState(false)

  // Debounce the typed search into the query the API sees.
  React.useEffect(() => {
    const timer = window.setTimeout(() => setQuery(search.trim()), 350)
    return () => window.clearTimeout(timer)
  }, [search])

  const { data, error, loading, reload } = useAdminData<AdminBusinessListItem[]>(
    (signal) =>
      view === "deleted"
        ? fetchAdminBusinesses({ q: query || undefined, deleted: true, signal })
        : fetchAdminBusinesses({ q: query || undefined, status: status || undefined, kind: view, signal }),
    [query, status, view]
  )

  if (error === "forbidden") return <NotAuthorizedState />

  const filtering = query !== "" || status !== ""

  const restore = async (dealer: AdminBusinessListItem) => {
    setRestoringId(dealer.businessId)
    try {
      await adminRestoreDealer(dealer.businessId)
      toast.success(t.admin.dealers.restoredToast)
      reload()
    } catch {
      toast.error(t.admin.dealers.restoreFailed)
    } finally {
      setRestoringId(null)
    }
  }

  const erase = async () => {
    if (!eraseTarget) return
    setErasing(true)
    try {
      await adminPermanentDeleteDealer(eraseTarget.businessId)
      toast.success(t.admin.dealers.erasedToast)
      setEraseTarget(null)
      reload()
    } catch {
      toast.error(t.admin.dealers.eraseFailed)
    } finally {
      setErasing(false)
    }
  }

  const [busyId, setBusyId] = React.useState<string | null>(null)
  const [blockTarget, setBlockTarget] = React.useState<AdminBusinessListItem | null>(null)

  const extend = async (dealer: AdminBusinessListItem) => {
    setBusyId(dealer.businessId)
    try {
      await adminExtendSubscription(dealer.businessId, 1)
      toast.success(t.admin.dealers.extendedToast)
      reload()
    } catch {
      toast.error(t.admin.dealers.extendFailed)
    } finally {
      setBusyId(null)
    }
  }

  const block = async () => {
    if (!blockTarget) return
    setBusyId(blockTarget.businessId)
    try {
      await adminCancelSubscription(blockTarget.businessId)
      toast.success(t.admin.dealers.blockedToast)
      setBlockTarget(null)
      reload()
    } catch {
      toast.error(t.admin.dealers.blockFailed)
    } finally {
      setBusyId(null)
    }
  }

  const tabs: { key: DealersView; label: string }[] = [
    { key: "real", label: t.admin.dealers.realTab },
    { key: "demo", label: t.admin.dealers.demoTab },
    { key: "deleted", label: t.admin.dealers.deletedTab },
  ]

  return (
    <div className="space-y-6">
      <PageHeader title={t.admin.dealers.heading} sub={t.admin.dealers.sub} />

      <div
        className="ghd-rise inline-flex rounded-full border border-border bg-card p-1"
        role="tablist"
        aria-label={t.admin.dealers.heading}
      >
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={view === tab.key}
            onClick={() => setView(tab.key)}
            className={cn(
              "inline-flex h-9 items-center gap-2 rounded-full px-4 text-sm font-bold transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              view === tab.key
                ? "bg-[#175c3a] text-white shadow-[0_8px_20px_-8px_rgb(23_92_58/0.7)] dark:bg-green-700"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="ghd-rise flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            className={cn(INPUT_CLASS, "pl-10")}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t.admin.dealers.searchPlaceholder}
            aria-label={t.common.search}
          />
        </div>
        {view !== "deleted" && (
          <div className="sm:w-52">
            <select
              className={SELECT_CLASS}
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              aria-label={t.common.status}
            >
              <option value="">{t.admin.dealers.statusAll}</option>
              <option value="trial">{t.billing.statusTrial}</option>
              <option value="active">{t.billing.statusActive}</option>
              <option value="expired">{t.billing.statusExpired}</option>
              <option value="cancelled">{t.billing.statusCancelled}</option>
            </select>
          </div>
        )}
      </div>

      {loading && <SkeletonRows rows={4} />}
      {error === "failed" && <ErrorState onRetry={reload} />}

      {data && data.length === 0 && (
        <EmptyState
          icon={view === "deleted" ? Trash2 : Store}
          title={
            filtering
              ? t.admin.dealers.noResults
              : view === "deleted"
                ? t.admin.dealers.deletedEmptyTitle
                : t.admin.dealers.emptyTitle
          }
          body={filtering ? "" : view === "deleted" ? t.admin.dealers.deletedEmptyBody : t.admin.dealers.emptyBody}
        />
      )}

      {data && data.length > 0 && view === "deleted" && (
        <ul
          className={cn(
            "ghd-rise divide-y divide-border overflow-hidden rounded-3xl border border-border/70 bg-card",
            CARD_SHADOW
          )}
        >
          {data.map((dealer) => (
            <li key={dealer.businessId} className="px-5 py-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex shrink-0 rounded-xl bg-[#b3271e]/[0.07] p-2 text-[#b3271e] ring-1 ring-inset ring-[#b3271e]/10 dark:bg-red-400/10 dark:text-red-300 dark:ring-red-400/10">
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{dealer.name}</p>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    {dealer.ownerName}
                    {dealer.ownerPhone ? ` · ${dealer.ownerPhone}` : ""}
                    {` · ${dealer.ownerEmail}`}
                  </p>
                  {dealer.deletedAt && (
                    <p className="mt-0.5 text-xs font-semibold text-[#b3271e] dark:text-red-300">
                      {t.admin.dealers.deletedOnLabel} · {formatDate(dealer.deletedAt, lang)}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={restoringId === dealer.businessId}
                    onClick={() => restore(dealer)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-[13px] font-bold shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:bg-accent hover:shadow-md focus-visible:outline-2 focus-visible:outline-ring active:translate-y-0 disabled:opacity-60"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    {restoringId === dealer.businessId ? t.admin.dealers.restoring : t.admin.dealers.restoreButton}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEraseTarget(dealer)}
                    className="inline-flex h-9 items-center rounded-full bg-[#b3271e] px-3.5 text-[13px] font-bold text-white shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#961d16] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:translate-y-0 dark:bg-red-700 dark:hover:bg-red-600"
                  >
                    {t.admin.dealers.permanentButton}
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {data && data.length > 0 && view !== "deleted" && (
        <ul
          className={cn(
            "ghd-rise divide-y divide-border overflow-hidden rounded-3xl border border-border/70 bg-card",
            CARD_SHADOW
          )}
        >
          {data.map((dealer) => (
            <li key={dealer.businessId}>
              <Link
                href={`/admin/dealers/${dealer.businessId}`}
                className="flex items-center gap-3 px-5 py-4 transition-colors duration-200 hover:bg-accent/40 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
              >
                <span className="inline-flex shrink-0 rounded-xl bg-[#175c3a]/[0.07] p-2 text-[#175c3a] ring-1 ring-inset ring-[#175c3a]/10 dark:bg-green-400/10 dark:text-green-400 dark:ring-green-400/10">
                  <Store className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-1.5 text-sm font-bold">
                    <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-black tracking-wider text-white", dealer.isDemo ? "bg-sky-500" : "bg-emerald-600")}>
                      {dealer.isDemo ? t.admin.overview.demoBadge : t.admin.overview.realBadge}
                    </span>
                    {dealer.subscription?.status === "active" && (
                      <PremiumCrown className="h-4 w-4 shrink-0" />
                    )}
                    <span className="truncate">{dealer.name}</span>
                  </p>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    {dealer.ownerName}
                    {dealer.ownerPhone ? ` · ${dealer.ownerPhone}` : ""}
                    {` · ${dealer.ownerEmail}`}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {formatDate(dealer.createdAt, lang)}
                    {dealer.subscription
                      ? ` · ${t.admin.dealers.validUntilLabel} ${formatDate(dealer.subscription.currentPeriodEnd, lang)}`
                      : ""}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  {dealer.subscription ? (
                    <>
                      <span className="flex items-center gap-1.5">
                        <SubscriptionChip
                          status={dealer.subscription.status}
                          isTrial={dealer.subscription.isTrial}
                        />
                        {dealer.subscription.status === "active" && (
                          <PlanChip status={dealer.subscription.status} />
                        )}
                      </span>
                      <span className="text-[11px] font-semibold text-muted-foreground">
                        {dealer.subscription.status === "expired"
                          ? t.billing.statusExpired
                          : dealer.subscription.status === "cancelled"
                            ? t.billing.statusCancelled
                            : t.admin.dealers.daysLeft(
                                formatCount(Math.max(0, dealer.subscription.daysLeft), lang),
                                dealer.subscription.daysLeft === 1
                              )}
                      </span>
                    </>
                  ) : (
                    <span className="text-[11px] font-semibold text-muted-foreground">
                      {t.admin.dealers.noSubscription}
                    </span>
                  )}
                </div>
                <span className="flex shrink-0 flex-col gap-1.5 sm:flex-row">
                  <button
                    type="button"
                    disabled={busyId === dealer.businessId}
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); extend(dealer) }}
                    className="inline-flex h-8 items-center gap-1 rounded-full bg-gradient-to-r from-emerald-600 to-teal-500 px-3 text-[11px] font-black text-white shadow transition hover:-translate-y-0.5 disabled:opacity-60"
                  >
                    <CalendarPlus className="h-3.5 w-3.5" /> {t.admin.dealers.extendButton}
                  </button>
                  <button
                    type="button"
                    disabled={busyId === dealer.businessId}
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); setBlockTarget(dealer) }}
                    className="inline-flex h-8 items-center gap-1 rounded-full bg-gradient-to-r from-rose-600 to-red-500 px-3 text-[11px] font-black text-white shadow transition hover:-translate-y-0.5 disabled:opacity-60"
                  >
                    <Ban className="h-3.5 w-3.5" /> {t.admin.dealers.blockButton}
                  </button>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={blockTarget !== null}
        title={t.admin.dealers.blockConfirmTitle}
        body={blockTarget ? t.admin.dealers.blockConfirmBody(blockTarget.name) : undefined}
        confirmLabel={t.admin.dealers.blockButton}
        danger
        busy={busyId !== null}
        onConfirm={block}
        onCancel={() => setBlockTarget(null)}
      />
      <ConfirmDialog
        open={eraseTarget !== null}
        title={t.admin.dealers.permanentConfirmTitle}
        body={eraseTarget ? t.admin.dealers.permanentConfirmBody(eraseTarget.name) : undefined}
        confirmLabel={erasing ? t.admin.dealers.erasing : t.admin.dealers.permanentConfirmLabel}
        danger
        busy={erasing}
        onConfirm={erase}
        onCancel={() => setEraseTarget(null)}
      />
    </div>
  )
}
