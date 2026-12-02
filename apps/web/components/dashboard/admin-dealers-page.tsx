"use client"

import * as React from "react"
import Link from "next/link"
import { ChevronRight, Search, Store } from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"
import {
  fetchAdminBusinesses,
  formatCount,
  type AdminBusinessListItem,
} from "@/lib/api"
import { useDashboardLanguage } from "./language"
import {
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
export function AdminDealersPage() {
  const { lang, t } = useDashboardLanguage()
  const [search, setSearch] = React.useState("")
  const [query, setQuery] = React.useState("")
  const [status, setStatus] = React.useState("")

  // Debounce the typed search into the query the API sees.
  React.useEffect(() => {
    const timer = window.setTimeout(() => setQuery(search.trim()), 350)
    return () => window.clearTimeout(timer)
  }, [search])

  const { data, error, loading, reload } = useAdminData<AdminBusinessListItem[]>(
    (signal) => fetchAdminBusinesses({ q: query || undefined, status: status || undefined, signal }),
    [query, status]
  )

  if (error === "forbidden") return <NotAuthorizedState />

  const filtering = query !== "" || status !== ""

  return (
    <div className="space-y-6">
      <PageHeader title={t.admin.dealers.heading} sub={t.admin.dealers.sub} />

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
          </select>
        </div>
      </div>

      {loading && <SkeletonRows rows={4} />}
      {error === "failed" && <ErrorState onRetry={reload} />}

      {data && data.length === 0 && (
        <EmptyState
          icon={Store}
          title={filtering ? t.admin.dealers.noResults : t.admin.dealers.emptyTitle}
          body={filtering ? "" : t.admin.dealers.emptyBody}
        />
      )}

      {data && data.length > 0 && (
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
                  <p className="truncate text-sm font-bold">{dealer.name}</p>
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
                      <SubscriptionChip
                        status={dealer.subscription.status}
                        isTrial={dealer.subscription.isTrial}
                      />
                      <span className="text-[11px] font-semibold text-muted-foreground">
                        {dealer.subscription.status === "expired"
                          ? t.billing.statusExpired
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
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
