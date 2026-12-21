"use client"

import * as React from "react"
import Link from "next/link"
import {
  BadgeCheck,
  Banknote,
  CalendarX,
  ChevronRight,
  Crown,
  FlaskConical,
  Search,
  Sparkles,
  Store,
  UserPlus,
  Users,
} from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"
import {
  fetchAdminOverview,
  formatCount,
  formatTaka,
  type AdminOverview,
  type AdminRecentBusiness,
} from "@/lib/api"
import { useDashboardLanguage } from "./language"
import { NotAuthorizedState, SubscriptionChip, useAdminData } from "./admin-bits"
import { CARD_SHADOW, ErrorState, INPUT_CLASS, SkeletonRows, formatDate } from "./ui-bits"

/**
 * /admin — ADMIN DASHBOARD. Real dealers and the shared demo account
 * live in SEPARATE sections with separate counts; trial / paid /
 * expired / revenue figures count REAL dealers only (backend excludes
 * the demo business), so demo data never inflates the platform picture.
 */
export function AdminOverviewPage() {
  const { lang, t } = useDashboardLanguage()
  const [search, setSearch] = React.useState("")

  const { data, error, loading, reload } = useAdminData<AdminOverview>(
    (signal) => fetchAdminOverview(signal),
    []
  )

  if (error === "forbidden") return <NotAuthorizedState />

  const stats = data?.stats
  const q = search.trim().toLowerCase()
  const matches = (b: AdminRecentBusiness) =>
    !q ||
    [b.name, b.ownerName, b.ownerEmail, b.ownerPhone]
      .filter(Boolean)
      .some((v) => String(v).toLowerCase().includes(q))
  const realList = (data?.recentBusinesses ?? []).filter(matches)
  const demoList = (data?.demoBusinesses ?? []).filter(matches)

  const cards = stats
    ? [
        {
          key: "real",
          icon: Store,
          label: t.admin.overview.realDealers,
          value: formatCount(stats.realBusinesses ?? stats.totalBusinesses, lang),
          sub: t.admin.overview.stats.totalUsers(formatCount(stats.totalUsers, lang)),
          grad: "from-violet-600 to-fuchsia-500",
        },
        {
          key: "demo",
          icon: FlaskConical,
          label: t.admin.overview.demoDealers,
          value: formatCount(stats.demoBusinesses ?? demoList.length, lang),
          sub: t.admin.overview.demoBadge,
          grad: "from-sky-500 to-cyan-400",
        },
        {
          key: "trials",
          icon: Sparkles,
          label: t.admin.overview.stats.trials,
          value: formatCount(stats.trialsActive, lang),
          grad: "from-amber-500 to-orange-400",
        },
        {
          key: "paid",
          icon: BadgeCheck,
          label: t.admin.overview.stats.paidActive,
          value: formatCount(stats.paidActive, lang),
          grad: "from-emerald-600 to-teal-400",
        },
        {
          key: "expired",
          icon: CalendarX,
          label: t.admin.overview.stats.expired,
          value: formatCount(stats.expired, lang),
          grad: "from-rose-600 to-red-400",
        },
        {
          key: "revenue",
          icon: Banknote,
          label: t.admin.overview.stats.revenueMonth,
          value: formatTaka(stats.paymentsThisMonthPoisha, lang),
          sub: `${t.admin.overview.revenueTotal}: ${formatTaka(stats.paymentsTotalPoisha ?? 0, lang)}`,
          grad: "from-emerald-500 to-lime-400",
        },
        {
          key: "signups",
          icon: UserPlus,
          label: t.admin.overview.stats.signups30,
          value: formatCount(stats.signupsLast30Days, lang),
          grad: "from-indigo-500 to-violet-400",
        },
        {
          key: "users",
          icon: Users,
          label: t.admin.overview.stats.totalUsers("").trim(),
          value: formatCount(stats.totalUsers, lang),
          grad: "from-fuchsia-500 to-pink-400",
        },
      ]
    : []

  const dealerRow = (business: AdminRecentBusiness, demo: boolean) => (
    <li key={business.businessId}>
      <Link
        href={`/admin/dealers/${business.businessId}`}
        className="flex items-center gap-3 px-5 py-4 transition-colors duration-200 hover:bg-accent/40 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        <span
          className={cn(
            "grid size-11 shrink-0 place-items-center rounded-[14px] bg-gradient-to-br text-white shadow-lg",
            demo ? "from-sky-500 to-cyan-400" : "from-violet-600 to-emerald-500"
          )}
        >
          {demo ? <FlaskConical className="h-5 w-5" /> : <Store className="h-5 w-5" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 text-sm font-black">
            <span className="truncate">{business.name}</span>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[10px] font-black tracking-wider text-white",
                demo ? "bg-sky-500" : "bg-emerald-600"
              )}
            >
              {demo ? t.admin.overview.demoBadge : t.admin.overview.realBadge}
            </span>
          </p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {business.ownerName} · {business.ownerEmail}
            {business.ownerPhone ? ` · ${business.ownerPhone}` : ""}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {t.admin.overview.joinedLabel} {formatDate(business.createdAt, lang)}
            {business.currentPeriodEnd
              ? ` · ${t.admin.overview.validUntilLabel} ${formatDate(business.currentPeriodEnd, lang)}`
              : ""}
            {typeof business.daysLeft === "number" && business.daysLeft >= 0
              ? ` · ${formatCount(business.daysLeft, lang)} ${lang === "bn" ? "দিন বাকি" : "days left"}`
              : ""}
          </p>
        </div>
        <SubscriptionChip status={business.subscriptionStatus} isTrial={business.isTrial} />
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
      </Link>
    </li>
  )

  const section = (
    title: string,
    sub: string,
    list: AdminRecentBusiness[],
    demo: boolean,
    emptyText: string
  ) => (
    <section className="ghd-rise">
      <div className="mb-3 flex items-end justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-black tracking-tight">
            {demo ? (
              <FlaskConical className="h-5 w-5 text-sky-500" />
            ) : (
              <Store className="h-5 w-5 text-emerald-500" />
            )}
            {title}
            <span className="rounded-full bg-violet-600 px-2.5 py-0.5 text-xs font-black text-white">
              {formatCount(list.length, lang)}
            </span>
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p>
        </div>
        <Link
          href="/admin/dealers"
          className="shrink-0 rounded-full bg-gradient-to-r from-violet-600 to-emerald-500 px-4 py-2 text-xs font-black text-white shadow-lg transition hover:-translate-y-0.5"
        >
          {t.admin.overview.viewAll}
        </Link>
      </div>
      {list.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-border bg-card/60 px-6 py-8 text-center text-sm text-muted-foreground">
          {emptyText}
        </p>
      ) : (
        <ul
          className={cn(
            "divide-y divide-border overflow-hidden rounded-3xl border border-border/70 bg-card",
            CARD_SHADOW
          )}
        >
          {list.map((b) => dealerRow(b, demo))}
        </ul>
      )}
    </section>
  )

  return (
    <div className="space-y-6">
      {/* Premium hero */}
      <div className="ghd-rise relative overflow-hidden rounded-[28px] bg-[radial-gradient(120%_150%_at_8%_0%,rgb(232_121_249/0.5),transparent_52%),radial-gradient(110%_140%_at_96%_12%,rgb(16_185_129/0.5),transparent_55%),linear-gradient(135deg,rgb(109_40_217/0.95),rgb(30_27_75/0.97)_58%,rgb(6_78_59/0.95))] px-6 py-7 text-white shadow-[0_30px_70px_-24px_rgb(76_29_149/0.75)] ring-1 ring-white/25">
        <p className="flex items-center gap-2 text-xs font-black tracking-[0.22em] text-violet-200 uppercase">
          <Crown className="h-4 w-4 text-amber-300" /> GasHisab Platform
        </p>
        <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">
          {t.admin.overview.heading}
        </h1>
        <p className="mt-1.5 max-w-xl text-sm font-semibold text-violet-100/90">
          {t.admin.overview.sub}
        </p>
        <div className="relative mt-5 max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-violet-700" />
          <input
            className={cn(INPUT_CLASS, "h-12 rounded-full bg-white/95 pl-11 text-slate-900 placeholder:text-slate-500")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.admin.overview.searchPlaceholder}
            aria-label={t.common.search}
          />
        </div>
      </div>

      {loading && <SkeletonRows rows={3} />}
      {error === "failed" && <ErrorState onRetry={reload} />}

      {data && stats && (
        <>
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label={t.admin.overview.heading}>
            {cards.map((card, index) => (
              <div
                key={card.key}
                className={cn(
                  "ghd-rise rounded-3xl border border-border/70 bg-card p-5 transition hover:-translate-y-0.5",
                  CARD_SHADOW
                )}
                style={{ animationDelay: `${index * 60}ms` }}
              >
                <span
                  className={cn(
                    "inline-grid size-11 place-items-center rounded-[14px] bg-gradient-to-br text-white shadow-lg",
                    card.grad
                  )}
                >
                  <card.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <p className="mt-3 truncate text-[26px] leading-none font-black tracking-tight tabular-nums sm:text-[30px]">
                  {card.value}
                </p>
                <p className="mt-1.5 text-[13px] font-bold text-foreground/80">{card.label}</p>
                {card.sub && <p className="mt-0.5 text-xs text-muted-foreground">{card.sub}</p>}
              </div>
            ))}
          </section>

          {section(
            t.admin.overview.realSection,
            t.admin.overview.realSectionSub,
            realList,
            false,
            t.admin.overview.recentEmpty
          )}
          {section(
            t.admin.overview.demoSection,
            t.admin.overview.demoSectionSub,
            demoList,
            true,
            t.admin.overview.noDemo
          )}
        </>
      )}
    </div>
  )
}
