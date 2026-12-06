"use client"

import * as React from "react"
import { usePathname, useRouter } from "next/navigation"
import { Sidebar } from "./sidebar"
import { Topbar } from "./topbar"
import { SubscriptionBanner } from "./subscription-banner"
import { MobileBottomNav } from "./bottom-nav"
import { NoBusinessOnboarding } from "./no-business-onboarding"
import { DashboardLanguageProvider, useDashboardLanguage } from "./language"
import { ToastProvider } from "@/components/toast"
import { fetchBusinesses, fetchSubscription } from "@/lib/api"
import { cn } from "@workspace/ui/lib/utils"

import "./dashboard.css"

interface DashboardLayoutProps {
  children: React.ReactNode
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  return (
    <DashboardLanguageProvider>
      <ToastProvider>
        {/* The branded splash screen was removed (Complete Overview
            inventory verdict: EXTRA — pure decoration before the
            dashboard, no use to the dealer). The app now opens
            straight onto the work. */}
        <DashboardShell>{children}</DashboardShell>
      </ToastProvider>
    </DashboardLanguageProvider>
  )
}

const MOBILE_QUERY = "(max-width: 1023.98px)"

function DashboardShell({ children }: DashboardLayoutProps) {
  const { lang } = useDashboardLanguage()
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false)
  const [mobileSidebarOpen, setMobileSidebarOpen] = React.useState(false)
  const [isMobile, setIsMobile] = React.useState(false)
  const pathname = usePathname()
  const router = useRouter()

  // Subscription lock: an expired or admin-cancelled plan freezes the
  // whole tenant app except Billing (the backend enforces the same
  // rule with 403 SUBSCRIPTION_INACTIVE — this is the matching face of
  // it). Re-checked on every navigation, so a renewal unfreezes the
  // app the moment the dealer comes back from the billing page.
  // /admin/* is never redirected: the platform panel must stay
  // reachable even when the admin's own business is locked.
  const [subscriptionStatus, setSubscriptionStatus] = React.useState<string | null>(null)
  const locked = subscriptionStatus === "expired" || subscriptionStatus === "cancelled"

  // No-business gate: sign-up creates the auth account first and the
  // business second — if the second step was interrupted, the account
  // exists with ZERO businesses and every tenant page fails with a
  // misleading "check connection" card (there is no business to scope
  // requests to). Detect that state once on boot and swap the whole
  // shell for the onboarding form that finishes the setup. A FAILED
  // check never gates: stay silent and render the app as before, the
  // same "never lock on a guess" rule as the subscription check below.
  // /admin/* is exempt — the platform panel must stay reachable even
  // for an admin account that has no business of its own.
  const [businessGate, setBusinessGate] = React.useState<"unknown" | "ready" | "empty">("unknown")
  React.useEffect(() => {
    const controller = new AbortController()
    fetchBusinesses(controller.signal)
      .then((businesses) => {
        if (!controller.signal.aborted) {
          setBusinessGate(businesses.length > 0 ? "ready" : "empty")
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setBusinessGate("ready")
      })
    return () => controller.abort()
  }, [])
  const onAdminRoute = (pathname ?? "").startsWith("/admin")
  const gateActive = businessGate === "empty" && !onAdminRoute
  React.useEffect(() => {
    const controller = new AbortController()
    fetchSubscription(controller.signal)
      .then((subscription) => {
        if (!controller.signal.aborted) setSubscriptionStatus(subscription.status)
      })
      .catch(() => {
        // No subscription endpoint / no business yet — the banner's
        // rule applies: stay silent, never lock on a guess.
      })
    return () => controller.abort()
  }, [pathname])

  React.useEffect(() => {
    if (
      locked &&
      pathname.startsWith("/dashboard") &&
      pathname !== "/dashboard/billing"
    ) {
      router.replace("/dashboard/billing")
    }
  }, [locked, pathname, router])

  // Reactive breakpoint. The drawer used to read window.innerWidth
  // during render — a stale snapshot (false during SSR) that gated
  // the backdrop, the off-canvas transform and the collapsed flag,
  // and only refreshed when unrelated state happened to re-render
  // the shell. A matchMedia listener keeps it truthful.
  React.useEffect(() => {
    const query = window.matchMedia(MOBILE_QUERY)
    const update = () => setIsMobile(query.matches)
    update()
    query.addEventListener("change", update)
    return () => query.removeEventListener("change", update)
  }, [])

  // Close the mobile drawer on EVERY navigation. This effect was the
  // missing piece: a nav-link tap changed the page but left
  // mobileSidebarOpen true, so the drawer hung over the new screen
  // until the hamburger was tapped again.
  React.useEffect(() => {
    setMobileSidebarOpen(false)
  }, [pathname])

  // Escape closes the drawer, like every other overlay in the app.
  React.useEffect(() => {
    if (!mobileSidebarOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileSidebarOpen(false)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [mobileSidebarOpen])

  // The topbar hamburger (mobile-only button) toggles the drawer.
  const toggleMobileSidebar = React.useCallback(() => {
    setMobileSidebarOpen((open) => !open)
  }, [])

  const openMobileSidebar = React.useCallback(() => {
    setMobileSidebarOpen(true)
  }, [])

  const closeMobileSidebar = React.useCallback(() => {
    setMobileSidebarOpen(false)
  }, [])

  // The sidebar's own chevron: collapses the rail on desktop; inside
  // the open mobile drawer it is the drawer's close button.
  const handleSidebarToggle = React.useCallback(() => {
    if (window.matchMedia(MOBILE_QUERY).matches) {
      setMobileSidebarOpen(false)
    } else {
      setSidebarCollapsed((collapsed) => !collapsed)
    }
  }, [])

  // No-business gate — deliberately AFTER every hook in this shell, so
  // the swap never changes hook order between renders. The onboarding
  // screen replaces the sidebar, topbar and page content entirely; the
  // root keeps the gh-dash scope and language attributes it relies on.
  if (gateActive) {
    return (
      <div
        className="gh-dash min-h-screen bg-background text-foreground antialiased"
        data-lang={lang}
        lang={lang === "bn" ? "bn" : "en"}
      >
        <NoBusinessOnboarding />
      </div>
    )
  }

  return (
    <div
      className="gh-dash min-h-screen bg-background text-foreground antialiased"
      data-lang={lang}
      lang={lang === "bn" ? "bn" : "en"}
    >
      {/* Mobile drawer backdrop — tap outside the drawer closes it.
          Keyed off the open state alone (plus lg:hidden): the drawer
          can only be open below lg, where this scrim exists. */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={closeMobileSidebar}
          aria-hidden="true"
        />
      )}

      {/* Sidebar — static rail on desktop, off-canvas drawer on mobile */}
      <Sidebar
        collapsed={sidebarCollapsed && !isMobile}
        locked={locked}
        onToggle={handleSidebarToggle}
        className={cn(
          "transition-transform duration-300 ease-in-out lg:translate-x-0",
          !mobileSidebarOpen && "-translate-x-full lg:translate-x-0"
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
          mobileSidebarOpen={mobileSidebarOpen}
          onToggleSidebar={toggleMobileSidebar}
          planStatus={subscriptionStatus}
        />

        {/* Page content — keyed by route so each page settles in softly.
            pb-24 on mobile keeps the last content (and the banner's
            Renew button) clear of the fixed bottom navigation bar. */}
        <main
          id="main-content"
          className="p-4 pb-24 lg:p-6"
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

      {/* Mobile bottom navigation — phones only; "More" opens the drawer */}
      <MobileBottomNav locked={locked} onMore={openMobileSidebar} />
    </div>
  )
}
