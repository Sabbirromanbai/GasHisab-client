"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@workspace/ui/lib/utils"
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Boxes,
  Users,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Truck,
  Repeat,
  ReceiptText,
  CreditCard,
  Settings,
  Shield,
  Store,
  ClipboardCheck,
} from "lucide-react"
import { CylinderMark } from "@/components/landing/cylinder-art"
import { LOGO_DATA_URI } from "@/components/landing/logo-data"
import { useDashboardLanguage } from "./language"
import { useAdminAccess } from "./admin-access"

// Every module screen exists — no dead links. Labels come from the
// dashboard dictionary (t.nav.<key>).
const navigation = [
  { key: "overview", href: "/dashboard", icon: LayoutDashboard },
  { key: "customers", href: "/dashboard/customers", icon: Users },
  { key: "sales", href: "/dashboard/sales", icon: ShoppingCart },
  { key: "purchases", href: "/dashboard/purchases", icon: Truck },
  { key: "refill", href: "/dashboard/refill", icon: Repeat },
  { key: "stock", href: "/dashboard/stock", icon: Package },
  { key: "products", href: "/dashboard/products", icon: Boxes },
  { key: "expenses", href: "/dashboard/expenses", icon: ReceiptText },
  { key: "reports", href: "/dashboard/reports", icon: BarChart3 },
  { key: "billing", href: "/dashboard/billing", icon: CreditCard },
  { key: "settings", href: "/dashboard/settings", icon: Settings },
] as const

// Platform-admin entries — rendered ONLY when the backend probe
// (useAdminAccess) confirms this account is the super admin. The
// overview entry matches exactly, or it would light up on every
// /admin/* child route alongside the child's own entry.
const adminNavigation = [
  { key: "adminPanel", href: "/admin", icon: Shield, exact: true },
  { key: "adminDealers", href: "/admin/dealers", icon: Store, exact: false },
  { key: "adminClaims", href: "/admin/claims", icon: ClipboardCheck, exact: false },
] as const

interface SidebarProps {
  collapsed: boolean
  onToggle: () => void
  className?: string
  /** Subscription lock: only Billing stays in the tenant menu. */
  locked?: boolean
}

export function Sidebar({ collapsed, onToggle, className, locked }: SidebarProps) {
  const pathname = usePathname()
  const { t } = useDashboardLanguage()
  const isAdmin = useAdminAccess()
  const visibleNavigation = locked
    ? navigation.filter((item) => item.key === "billing")
    : navigation

  return (
    <aside
      className={cn(
        "ghd-sidebar-texture fixed left-0 top-0 z-40 h-screen border-r border-sidebar-border bg-sidebar shadow-[1px_0_0_0_rgb(0_0_0/0.12),12px_0_32px_-16px_rgb(6_32_21/0.45)] transition-all duration-300 ease-in-out",
        collapsed ? "w-16" : "w-64",
        className
      )}
      aria-label={t.nav.mainAria}
    >
      <div className="flex h-full flex-col">
        {/* Logo / Brand */}
        <div className={cn("flex h-16 items-center justify-between px-4 border-b border-sidebar-border", collapsed && "justify-center")}>
          {!collapsed && (
            <Link href="/dashboard" className="flex items-center gap-2.5 font-bold text-lg tracking-tight text-sidebar-foreground">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={LOGO_DATA_URI} alt="" width={32} height={32} className="size-8 shrink-0 rounded-lg object-cover ring-1 ring-white/25" aria-hidden="true" />
              <span>
                <span className="text-[#8fd3ab]">Gas</span>
                <span className="text-[#ff9d8f]">Hisab</span>
              </span>
            </Link>
          )}
          {collapsed && (
            <Link href="/dashboard" className="flex items-center justify-center" aria-label={t.nav.home}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={LOGO_DATA_URI} alt="" width={32} height={32} className="size-8 shrink-0 rounded-lg object-cover ring-1 ring-white/25" aria-hidden="true" />
            </Link>
          )}
          <button
            onClick={onToggle}
            className={cn(
              "flex h-8 w-8 items-center justify-center rounded-md text-sidebar-foreground/60 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring",
              collapsed && "mx-auto"
            )}
            aria-label={collapsed ? t.nav.expand : t.nav.collapse}
            aria-expanded={!collapsed}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        {/* Navigation */}
        <nav className="ghd-nav-scroll flex-1 overflow-y-auto p-3" aria-label={t.nav.dashAria}>
          {!collapsed && (
            <p className="px-3 pt-1 pb-2 text-[10px] font-bold tracking-[0.18em] text-sidebar-foreground/45 uppercase">
              {t.nav.menu}
            </p>
          )}
          <ul className="space-y-1" role="list">
            {visibleNavigation.map((item) => {
              const label = t.nav[item.key]
              const isActive = pathname === item.href || pathname.startsWith(item.href + "/")
              return (
                <li key={item.key} className="relative">
                  <Link
                    href={item.href}
                    className={cn(
                      "group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar",
                      isActive
                        ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-[inset_0_1px_0_0_rgb(255_255_255/0.14),0_6px_16px_-8px_rgb(0_0_0/0.55)]"
                        : "text-sidebar-foreground/70 hover:translate-x-0.5 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                      collapsed && "justify-center px-2 hover:translate-x-0"
                    )}
                    aria-current={isActive ? "page" : undefined}
                    title={collapsed ? label : undefined}
                    prefetch={false}
                  >
                    {isActive && (
                      <span
                        className="ghd-nav-ind absolute top-[calc(50%-10px)] left-0 h-5 w-[3px] rounded-full bg-[#e9a13b]"
                        aria-hidden="true"
                      />
                    )}
                    <item.icon
                      className={cn(
                        "h-5 w-5 flex-shrink-0 transition-colors duration-200",
                        isActive ? "text-[#e9a13b]" : "text-sidebar-foreground/55 group-hover:text-sidebar-foreground"
                      )}
                      aria-hidden="true"
                    />
                    {!collapsed && <span>{label}</span>}
                  </Link>
                </li>
              )
            })}
          </ul>

          {/* Platform admin — visible only to the confirmed super admin */}
          {isAdmin && (
            <>
              {!collapsed ? (
                <p className="px-3 pt-5 pb-2 text-[10px] font-bold tracking-[0.18em] text-sidebar-foreground/45 uppercase">
                  {t.nav.adminSection}
                </p>
              ) : (
                <div className="mx-2 mt-5 border-t border-sidebar-border" aria-hidden="true" />
              )}
              <ul className="space-y-1" role="list" aria-label={t.nav.adminSection}>
                {adminNavigation.map((item) => {
                  const label = t.nav[item.key]
                  const isActive = item.exact
                    ? pathname === item.href
                    : pathname === item.href || pathname.startsWith(item.href + "/")
                  return (
                    <li key={item.key} className="relative">
                      <Link
                        href={item.href}
                        className={cn(
                          "group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200",
                          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar",
                          isActive
                            ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-[inset_0_1px_0_0_rgb(255_255_255/0.14),0_6px_16px_-8px_rgb(0_0_0/0.55)]"
                            : "text-sidebar-foreground/70 hover:translate-x-0.5 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                          collapsed && "justify-center px-2 hover:translate-x-0"
                        )}
                        aria-current={isActive ? "page" : undefined}
                        title={collapsed ? label : undefined}
                        prefetch={false}
                      >
                        {isActive && (
                          <span
                            className="ghd-nav-ind absolute top-[calc(50%-10px)] left-0 h-5 w-[3px] rounded-full bg-[#e9a13b]"
                            aria-hidden="true"
                          />
                        )}
                        <item.icon
                          className={cn(
                            "h-5 w-5 flex-shrink-0 transition-colors duration-200",
                            isActive ? "text-[#e9a13b]" : "text-sidebar-foreground/55 group-hover:text-sidebar-foreground"
                          )}
                          aria-hidden="true"
                        />
                        {!collapsed && <span>{label}</span>}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </nav>

        {/* Brand footer — the refill promise, in dealer words */}
        <div className={cn("border-t border-sidebar-border p-4", collapsed && "hidden")}>
          <div className="flex items-center gap-3 rounded-xl bg-white/[0.05] px-3 py-2.5 ring-1 ring-white/10">
            <CylinderMark className="h-9 w-6 shrink-0" />
            <p className="text-xs leading-relaxed text-sidebar-foreground/60">
              {t.nav.footerLine1}
              <br />
              <span className="font-semibold text-sidebar-foreground">{t.nav.footerLine2}</span>
            </p>
          </div>
        </div>
      </div>
    </aside>
  )
}
