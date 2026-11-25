"use client"

import * as React from "react"
import { Sidebar } from "./sidebar"
import { Topbar } from "./topbar"
import { cn } from "@workspace/ui/lib/utils"

interface DashboardLayoutProps {
  children: React.ReactNode
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false)
  const [mobileSidebarOpen, setMobileSidebarOpen] = React.useState(false)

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
    <div className="min-h-screen bg-background">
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

        {/* Page content */}
        <main
          id="main-content"
          className={cn(
            "p-4 lg:p-6",
            sidebarCollapsed ? "lg:ml-0" : "lg:ml-0"
          )}
          tabIndex={-1}
          role="main"
        >
          {children}
        </main>
      </div>

      {/* Keyboard shortcut hint for sidebar toggle */}
      <style jsx>{`
        @media (prefers-reduced-motion: reduce) {
          * {
            transition-duration: 0.01ms !important;
            animation-duration: 0.01ms !important;
          }
        }
      `}</style>
    </div>
  )
}