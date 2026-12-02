"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@workspace/ui/lib/utils"
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Users,
  BarChart3,
  ChevronLeft,
  ChevronRight,
} from "lucide-react"
import { CylinderMark } from "@/components/landing/cylinder-art"
import { LOGO_DATA_URI } from "@/components/landing/logo-data"

// Only modules that exist are listed — no dead links. Purchases, Suppliers,
// Refill, Expenses and Settings join this nav when their screens are built.
const navigation = [
  { name: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { name: "Customers", href: "/dashboard/customers", icon: Users },
  { name: "Sales", href: "/dashboard/sales", icon: ShoppingCart },
  { name: "Stock", href: "/dashboard/stock", icon: Package },
  { name: "Reports", href: "/dashboard/reports", icon: BarChart3 },
] as const

interface SidebarProps {
  collapsed: boolean
  onToggle: () => void
  className?: string
}

export function Sidebar({ collapsed, onToggle, className }: SidebarProps) {
  const pathname = usePathname()

  return (
    <aside
      className={cn(
        "fixed left-0 top-0 z-40 h-screen border-r border-sidebar-border bg-sidebar transition-all duration-300 ease-in-out",
        collapsed ? "w-16" : "w-64",
        className
      )}
      aria-label="Main navigation"
    >
      <div className="flex h-full flex-col">
        {/* Logo / Brand */}
        <div className={cn("flex h-16 items-center justify-between px-4 border-b border-sidebar-border", collapsed && "justify-center")}>
          {!collapsed && (
            <Link href="/dashboard" className="flex items-center gap-2.5 font-bold text-lg tracking-tight text-sidebar-foreground">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={LOGO_DATA_URI} alt="" width={32} height={32} className="size-8 shrink-0 rounded-lg object-cover" aria-hidden="true" />
              <span>
                <span className="text-[#175c3a] dark:text-green-400">Gas</span>
                <span className="text-[#b3271e] dark:text-red-400">Hisab</span>
              </span>
            </Link>
          )}
          {collapsed && (
            <Link href="/dashboard" className="flex items-center justify-center" aria-label="GasHisab Home">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={LOGO_DATA_URI} alt="" width={32} height={32} className="size-8 shrink-0 rounded-lg object-cover" aria-hidden="true" />
            </Link>
          )}
          <button
            onClick={onToggle}
            className={cn(
              "flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
              collapsed && "mx-auto"
            )}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto p-3" aria-label="Dashboard navigation">
          <ul className="space-y-1" role="list">
            {navigation.map((item) => {
              const isActive = pathname === item.href || pathname.startsWith(item.href + "/")
              return (
                <li key={item.name}>
                  <Link
                    href={item.href}
                    className={cn(
                      "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-all duration-200",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar",
                      isActive
                        ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-sm"
                        : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                      collapsed && "justify-center px-2"
                    )}
                    aria-current={isActive ? "page" : undefined}
                    title={collapsed ? item.name : undefined}
                    prefetch={false}
                  >
                    <item.icon className="h-5 w-5 flex-shrink-0" aria-hidden="true" />
                    {!collapsed && <span>{item.name}</span>}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>

        {/* Brand footer — the refill promise, in dealer words */}
        <div className={cn("border-t border-sidebar-border p-4", collapsed && "hidden")}>
          <div className="flex items-center gap-3">
            <CylinderMark className="h-9 w-6 shrink-0" />
            <p className="text-xs leading-relaxed text-muted-foreground">
              Refill · Stock · Due
              <br />
              <span className="font-semibold text-sidebar-foreground">সব হিসাব, এক জায়গায়।</span>
            </p>
          </div>
        </div>
      </div>
    </aside>
  )
}