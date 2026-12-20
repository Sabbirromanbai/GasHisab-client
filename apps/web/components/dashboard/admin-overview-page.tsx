"use client"

import * as React from "react"
import Link from "next/link"
import {
  BadgeCheck,
  Banknote,
  CalendarX,
  Sparkles,
  Store,
  UserPlus,
} from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"
import {
  fetchAdminOverview,
  formatCount,
  formatTaka,
  type AdminOverview,
} from "@/lib/api"
import { useDashboardLanguage } from "./language"
import {
  NotAuthorizedState,
  SubscriptionChip,
  useAdminData,
} from "./admin-bits"
import {
  CARD_SHADOW,
  ErrorState,
  PageHeader,
  SkeletonRows,
  formatDate,
} from "./ui-bits"

/**
 * /admin — the platform owner's landing screen: how many dealers are
 * on GasHisab, how their plans stand, what came in this month, and the
 * newest businesses. Every figure comes from GET /api/admin/overview;
 * a 403 renders the not-authorized state, anything else the retry card.
 */
export function AdminOverviewPage() {
  const { lang, t } = useDashboardLanguage()

  const { data, error, loading, reload } = useAdminData<AdminOverview>(
    (signal) => fetchAdminOverview(signal),
    []
  )

  if (error === "forbidden") return <NotAuthorizedState />

  const stats = data?.stats
  const cards = stats
    ? [
        {
          key: "dealers",
          icon: Store,
          label: t.admin.overview.stats.totalDealers,
          value: formatCount(stats.totalBusinesses, lang),
          sub: t.admin.overview.stats.totalUsers(formatCount(stats.totalUsers, lang)),
          tint: "bg-[#175c3a]/10 text-[#175c3a] ring-[#175c3a]/10 dark:bg-green-400/10 dark:text-green-400",
        },
        {
          key: "trials",
          icon: Sparkles,
          label: t.admin.overview.stats.trials,
          value: formatCount(stats.trialsActive, lang),
          tint: "bg-[#e9a13b]/15 text-[#9a6a14] ring-[#e9a13b]/25 dark:bg-amber-300/10 dark:text-amber-300",
        },
        {
          key: "paid",
          icon: BadgeCheck,
          label: t.admin.overview.stats.paidActive,
          value: formatCount(stats.paidActive, lang),
          tint: "bg-[#175c3a]/10 text-[#175c3a] ring-[#175c3a]/10 dark:bg-green-400/10 dark:text-green-400",
        },
        {
          key: "expired",
          icon: CalendarX,
          label: t.admin.overview.stats.expired,
          value: formatCount(stats.expired, lang),
          tint: "bg-[#b3271e]/10 text-[#b3271e] ring-[#b3271e]/15 dark:bg-red-400/10 dark:text-red-400",
        },
        {
          key: "revenue",
          icon: Banknote,
          label: t.admin.overview.stats.revenueMonth,
          value: formatTaka(stats.paymentsThisMonthPoisha, lang),
          sub: t.admin.overview.stats.revenueMonthHint,
          tint: "bg-[#175c3a]/10 text-[#175c3a] ring-[#175c3a]/10 dark:bg-green-400/10 dark:text-green-400",
        },
        {
          key: "signups",
          icon: UserPlus,
          label: t.admin.overview.stats.signups30,
          value: formatCount(stats.signupsLast30Days, lang),
          tint: "bg-[#e9a13b]/15 text-[#9a6a14] ring-[#e9a13b]/25 dark:bg-amber-300/10 dark:text-amber-300",
        },
      ]
    : []

  return (
    <div className="space-y-6">
      <PageHeader title={t.admin.overview.heading} sub={t.admin.overview.sub} />

      {loading && <SkeletonRows rows={3} />}
      {error === "failed" && <ErrorState onRetry={reload} />}

      {data && stats && (
        <>
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-3" aria-label={t.admin.overview.heading}>
            {cards.map((card, index) => (
              <div
                key={card.key}
                className={cn("ghd-rise rounded-3xl border border-border/70 bg-card p-5", CARD_SHADOW)}
                style={{ animationDelay: `${index * 60}ms` }}
              >
                <span className={cn("inline-flex rounded-xl p-2 ring-1 ring-inset", card.tint)}>
                  <card.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <p className="mt-3 truncate text-[26px] leading-none font-black tracking-tight tabular-nums sm:text-[30px]">
                  {card.value}
                </p>
                <p className="mt-1.5 text-[13px] font-bold text-foreground/80">{card.label}</p>
                {card.sub && (
                  <p className="mt-0.5 text-xs text-muted-foreground">{card.sub}</p>
                )}
              </div>
            ))}
          </section>

          <section className="ghd-rise" style={{ animationDelay: "200ms" }}>
            <h2 className="mb-3 text-base font-bold tracking-tight">
              {t.admin.overview.recentTitle}
            </h2>
            {data.recentBusinesses.length === 0 ? (
              <p className="rounded-3xl border border-dashed border-border bg-card/60 px-6 py-8 text-center text-sm text-muted-foreground">
                {t.admin.overview.recentEmpty}
              </p>
            ) : (
              <ul
                className={cn(
                  "divide-y divide-border overflow-hidden rounded-3xl border border-border/70 bg-card",
                  CARD_SHADOW
                )}
              >
                {data.recentBusinesses.map((business) => (
                  <li key={business.businessId}>
                    <Link
                      href={`/admin/dealers/${business.businessId}`}
                      className="flex items-center gap-3 px-5 py-4 transition-colors duration-200 hover:bg-accent/40 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                    >
                      <span className="inline-flex shrink-0 rounded-xl bg-[#175c3a]/[0.07] p-2 text-[#175c3a] ring-1 ring-inset ring-[#175c3a]/10 dark:bg-green-400/10 dark:text-green-400 dark:ring-green-400/10">
                        <Store className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold">{business.name}</p>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          {business.ownerName} · {business.ownerEmail}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {t.admin.overview.joinedLabel} {formatDate(business.createdAt, lang)}
                          {business.currentPeriodEnd
                            ? ` · ${t.admin.overview.validUntilLabel} ${formatDate(business.currentPeriodEnd, lang)}`
                            : ""}
                        </p>
                      </div>
                      <SubscriptionChip status={business.subscriptionStatus} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  )
}
