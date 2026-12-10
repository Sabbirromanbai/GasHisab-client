"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  ClipboardCheck,
  CreditCard,
  LayoutDashboard,
  LayoutGrid,
  Package,
  ShoppingCart,
  Users,
} from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"
import { useDashboardLanguage } from "./language"
import { useAdminAccess } from "./admin-access"
import { useBusinessRole } from "./business-role"

/**
 * Mobile bottom navigation — the dealer's thumb-reach shortcuts,
 * phones only (the desktop keeps the sidebar alone). Four everyday
 * tabs plus "More", which opens the sidebar drawer for the full menu;
 * tapping a tab is a plain navigation, and the layout's route-change
 * effect guarantees the drawer is closed whenever a tab is tapped.
 *
 * Admin swap: for the confirmed super admin, while inside the /admin
 * section the Customers slot becomes Payment Claims — the queue the
 * admin actually works from a phone.
 *
 * z-30 sits below the drawer (z-40) and its backdrop, so opening the
 * drawer dims and covers the bar like the rest of the page.
 */
export function MobileBottomNav({
  onMore,
  locked,
}: {
  onMore: () => void
  /** Subscription lock: the only tenant tab left is Billing. */
  locked?: boolean
}) {
  const pathname = usePathname()
  const { t } = useDashboardLanguage()
  const isAdmin = useAdminAccess()
  const { isStaff, status: roleStatus } = useBusinessRole()

  const inAdminSection = pathname === "/admin" || pathname.startsWith("/admin/")
  const showClaims = isAdmin && !isStaff && inAdminSection

  const tabs = roleStatus === "loading" ? [] : locked && !inAdminSection ? [
    {
      key: "billing",
      href: "/dashboard/billing",
      icon: CreditCard,
      label: t.nav.billing,
      active: pathname === "/dashboard/billing",
    },
  ] : [
    {
      key: "overview",
      href: "/dashboard",
      icon: LayoutDashboard,
      // For staff the home tab is আজকের হিসাব, not Overview. The
      // four tabs themselves are already exactly the staff screens.
      label: isStaff ? t.staff.navToday : t.nav.overview,
      active: pathname === "/dashboard",
    },
    {
      key: "sales",
      href: "/dashboard/sales",
      icon: ShoppingCart,
      label: t.nav.sales,
      active: pathname === "/dashboard/sales" || pathname.startsWith("/dashboard/sales/"),
    },
    {
      key: "stock",
      href: "/dashboard/stock",
      icon: Package,
      label: t.nav.stock,
      active: pathname === "/dashboard/stock" || pathname.startsWith("/dashboard/stock/"),
    },
    showClaims
      ? {
          key: "claims",
          href: "/admin/claims",
          icon: ClipboardCheck,
          label: t.nav.adminClaims,
          active: pathname === "/admin/claims" || pathname.startsWith("/admin/claims/"),
        }
      : {
          key: "customers",
          href: "/dashboard/customers",
          icon: Users,
          label: t.nav.customers,
          active:
            pathname === "/dashboard/customers" ||
            pathname.startsWith("/dashboard/customers/"),
        },
  ]

  const tabClasses = (active: boolean) =>
    cn(
      "group flex min-w-0 flex-col items-center justify-center gap-1 px-1 py-2 transition-colors duration-300 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
      active ? "text-[#175c3a] dark:text-green-300" : "text-muted-foreground"
    )

  const pillClasses = (active: boolean) =>
    cn(
      "flex h-7 w-12 items-center justify-center rounded-full transition-all duration-300",
      active
        ? "bg-[#175c3a] text-white shadow-[0_8px_18px_-8px_rgb(23_92_58/0.8)] dark:bg-green-700"
        : "text-muted-foreground group-hover:bg-accent group-hover:text-foreground"
    )

  const labelClasses = (active: boolean) =>
    cn(
      "max-w-full truncate text-[10px] leading-tight font-bold",
      active ? "text-[#175c3a] dark:text-green-300" : "text-muted-foreground"
    )

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-30 lg:hidden"
      aria-label={t.nav.dashAria}
    >
      <div className="border-t border-border bg-background/85 pb-[env(safe-area-inset-bottom)] shadow-[0_-12px_30px_-18px_rgb(12_53_39/0.5)] backdrop-blur-md supports-[backdrop-filter]:bg-background/75 dark:shadow-[0_-12px_30px_-18px_rgb(0_0_0/0.9)]">
        <ul className="grid grid-cols-5" role="list">
          {tabs.map((tab) => (
            <li key={tab.key} className="min-w-0">
              <Link
                href={tab.href}
                className={tabClasses(tab.active)}
                aria-current={tab.active ? "page" : undefined}
                prefetch={false}
              >
                <span className={pillClasses(tab.active)}>
                  <tab.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className={labelClasses(tab.active)}>{tab.label}</span>
              </Link>
            </li>
          ))}
          <li className="min-w-0">
            <button
              type="button"
              onClick={onMore}
              className={cn(tabClasses(false), "w-full")}
              aria-label={t.nav.more}
            >
              <span className={pillClasses(false)}>
                <LayoutGrid className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className={labelClasses(false)}>{t.nav.more}</span>
            </button>
          </li>
        </ul>
      </div>
    </nav>
  )
}
