"use client"

import * as React from "react"
import Link from "next/link"
import { HandCoins, Plus, ShoppingCart, Truck, Users, Wallet } from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"
import { fetchMyToday, formatCount, formatTaka } from "@/lib/api"
import { useBusinessRole } from "./business-role"
import { useDashboardLanguage } from "./language"
import { DashboardOverview } from "./overview"
import { CARD_SHADOW, ErrorState, PageHeader, SkeletonRows, useApiData } from "./ui-bits"

/**
 * The dashboard home, by role: the owner (and admin) get the full
 * overview exactly as before; a staff member gets his own small
 * screen — today's hisab and three big buttons. While the role is
 * still loading we show skeletons rather than flashing the owner's
 * overview (and its owner-only figures) at a salesman.
 */
export function DashboardHome() {
  const { status, isStaff } = useBusinessRole()

  if (status === "loading") return <SkeletonRows rows={3} />
  if (isStaff) return <StaffHome />
  return <DashboardOverview />
}

/**
 * Staff home — আজকের হিসাব. Only the salesman's OWN numbers for
 * today (GET /api/businesses/staff/me/today): how many sales, how
 * much sold, how much collected. Then the three things he actually
 * does all day, as big thumb-friendly buttons. Nothing else — no
 * purchases, no expenses, no reports, zero training needed.
 */
export function StaffHome() {
  const { lang, t } = useDashboardLanguage()
  const { business } = useBusinessRole()
  const { data, error, loading, reload } = useApiData(
    (signal) => fetchMyToday(signal),
    []
  )

  const stats = data
    ? [
        {
          label: t.staff.todaySalesCount,
          value: t.staff.salesUnit(formatCount(data.salesCount, lang)),
          icon: ShoppingCart,
        },
        {
          label: t.staff.todaySalesAmount,
          value: formatTaka(data.salesAmountPoisha, lang),
          icon: Wallet,
        },
        {
          label: t.staff.todayCollected,
          value: formatTaka(data.collectedPoisha, lang),
          icon: HandCoins,
        },
      ]
    : []

  const actions = [
    { href: "/dashboard/sales", label: t.staff.newSaleButton, icon: Plus, primary: true },
    { href: "/dashboard/customers", label: t.staff.collectDueButton, icon: HandCoins, primary: false },
    { href: "/dashboard/customers", label: t.staff.customersButton, icon: Users, primary: false },
    { href: "/dashboard/van", label: t.van.staffButton, icon: Truck, primary: false },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.staff.homeHeading}
        sub={business?.name ? `${business.name} · ${t.staff.homeSub}` : t.staff.homeSub}
      />

      {loading && <SkeletonRows rows={2} />}
      {error && <ErrorState onRetry={reload} />}

      {data && (
        <section className="grid gap-3 sm:grid-cols-3" aria-label={t.staff.homeHeading}>
          {stats.map((stat, i) => (
            <div
              key={stat.label}
              className={cn(
                "ghd-rise rounded-2xl border border-border/70 bg-card p-5",
                CARD_SHADOW
              )}
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <p className="flex items-center gap-2 text-[13px] font-bold text-muted-foreground">
                <span className="inline-flex rounded-xl bg-[#175c3a]/10 p-2 text-[#175c3a] ring-1 ring-inset ring-[#175c3a]/10 dark:bg-green-400/10 dark:text-green-400">
                  <stat.icon className="h-4 w-4" aria-hidden="true" />
                </span>
                {stat.label}
              </p>
              <p className="mt-3 text-3xl font-black tracking-tight tabular-nums [font-family:var(--font-display)]">
                {stat.value}
              </p>
            </div>
          ))}
        </section>
      )}

      <section className="grid gap-3 sm:grid-cols-2">
        {actions.map((action) => (
          <Link
            key={action.label}
            href={action.href}
            className={cn(
              "flex min-h-16 items-center justify-center gap-2.5 rounded-2xl px-5 text-base font-bold shadow-sm transition-all duration-300 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              action.primary
                ? "bg-[#175c3a] text-white shadow-[0_10px_24px_-10px_rgb(23_92_58/0.65)] hover:bg-[#12492e] dark:bg-green-700 dark:hover:bg-green-600"
                : "border border-border bg-card hover:bg-accent"
            )}
          >
            <action.icon className="size-5 shrink-0" aria-hidden="true" />
            {action.label}
          </Link>
        ))}
      </section>
    </div>
  )
}
