"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@workspace/ui/lib/utils"
import {
  LayoutDashboard,
  ShoppingCart,
  Truck,
  Package,
  RotateCcw,
  Users,
  CreditCard,
  BarChart3,
  Settings,
  ChevronLeft,
  ChevronRight,
  Building2,
} from "lucide-react"

const navigation = [
  { name: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { name: "Sales", href: "/dashboard/sales", icon: ShoppingCart },
  { name: "Purchases", href: "/dashboard/purchases", icon: Truck },
  { name: "Inventory", href: "/dashboard/inventory", icon: Package },
  { name: "Refills", href: "/dashboard/refills", icon: RotateCcw },
  { name: "Customers", href: "/dashboard/customers", icon: Users },
  { name: "Expenses", href: "/dashboard/expenses", icon: CreditCard },
  { name: "Reports", href: "/dashboard/reports", icon: BarChart3 },
  { name: "Settings", href: "/dashboard/settings", icon: Settings },
] as const

interface SidebarProps {
  collapsed: boolean
  onToggle: () => void
  className?: string
}

export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const pathname = usePathname()

  return (
    <aside
      className={cn(
        "fixed left-0 top-0 z-40 h-screen border-r border-sidebar-border bg-sidebar transition-all duration-300 ease-in-out",
        collapsed ? "w-16" : "w-64"
      )}
      aria-label="Main navigation"
    >
      <div className="flex h-full flex-col">
        {/* Logo / Brand */}
        <div className={cn("flex h-16 items-center justify-between px-4 border-b border-sidebar-border", collapsed && "justify-center")}>
          {!collapsed && (
            <Link href="/dashboard" className="flex items-center gap-2 font-semibold text-lg text-sidebar-foreground">
              <Building2 className="h-6 w-6 text-emerald-600" aria-hidden="true" />
              <span>GasHisab</span>
            </Link>
          )}
          {collapsed && (
            <Link href="/dashboard" className="flex items-center justify-center" aria-label="GasHisab Home">
              <Building2 className="h-6 w-6 text-emerald-600" aria-hidden="true" />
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

        {/* Business Switcher Placeholder */}
        <div className={cn("p-3 border-t border-sidebar-border", collapsed && "hidden")}>
          <div className="flex items-center gap-2 rounded-md bg-sidebar-accent px-3 py-2 text-sm text-sidebar-accent-foreground">
            <Building2 className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
            <span className="truncate font-medium">Current Business</span>
            <span className="ml-auto text-xs opacity-60">▼</span>
          </div>
          <p className="mt-2 text-xs text-muted-foreground text-center">
            Business switcher — to be implemented
          </p>
        </div>
      </div>
    </aside>
  )
}