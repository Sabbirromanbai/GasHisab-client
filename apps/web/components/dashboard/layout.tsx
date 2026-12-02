"use client"

import * as React from "react"
import { usePathname } from "next/navigation"
import { Sidebar } from "./sidebar"
import { Topbar } from "./topbar"
import { SubscriptionBanner } from "./subscription-banner"
import { DashboardLanguageProvider, useDashboardLanguage } from "./language"
import { ToastProvider } from "@/components/toast"
import { cn } from "@workspace/ui/lib/utils"

import "./dashboard.css"

interface DashboardLayoutProps {
  children: React.ReactNode
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  return (
    <DashboardLanguageProvider>
      <ToastProvider>
        <DashboardShell>{children}</DashboardShell>
      </ToastProvider>
    </DashboardLanguageProvider>
  )
}

function DashboardShell({ children }: DashboardLayoutProps) {
  const { lang } = useDashboardLanguage()
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false)
  const [mobileSidebarOpen, setMobileSidebarOpen] = React.useState(false)
  const pathname = usePathname()

  const toggleSidebar = () => {
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setMobileSidebarOpen(!mobileSidebarOpen)
    } else {
      setSidebarCollapsed(!sidebarCollapsed)
    }
  }

  const closeMobileSidebar = () => {
    setMobileSidebarOpen(false)
  }

  const isMobile = typeof window !== "undefined" && window.innerWidth < 1024
  const showSidebar = !isMobile || mobileSidebarOpen

  return (
    <div
      className="gh-dash min-h-screen bg-background text-foreground antialiased"
      data-lang={lang}
      lang={lang === "bn" ? "bn" : "en"}
    >
      {/* Mobile sidebar overlay */}
      {isMobile && mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={closeMobileSidebar}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <Sidebar
        collapsed={sidebarCollapsed && !isMobile}
        onToggle={toggleSidebar}
        className={cn(
          "transition-transform duration-300 ease-in-out lg:translate-x-0",
          isMobile && !mobileSidebarOpen && "-translate-x-full"
        )}
      />

      {/* Main content area */}
      <div className={cn(
        "min-h-screen transition-all duration-300",
        sidebarCollapsed ? "lg:ml-16" : "lg:ml-64"
      )}>
        {/* Topbar */}
        <Topbar
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={toggleSidebar}
        />

        {/* Page content — keyed by route so each page settles in softly */}
        <main
          id="main-content"
          className="p-4 lg:p-6"
          tabIndex={-1}
          role="main"
        >
          {/* Subscription expiry nudge — every dashboard page, above the
              content; renders nothing outside the warning window. */}
          <SubscriptionBanner />
          <div key={pathname} className="ghd-page-in">
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
