"use client"

import * as React from "react"
import { usePathname, useRouter } from "next/navigation"
import { Sidebar } from "./sidebar"
import { Topbar } from "./topbar"
import { SubscriptionBanner } from "./subscription-banner"
import { MobileBottomNav } from "./bottom-nav"
import { AiAssistant } from "./ai-assistant"
import { NoBusinessOnboarding } from "./no-business-onboarding"
import {
  BusinessRoleProvider,
  isStaffAllowedRoute,
  useBusinessRole,
} from "./business-role"
import { SkeletonRows } from "./ui-bits"
import { DashboardLanguageProvider, useDashboardLanguage } from "./language"
import { ToastProvider } from "@/components/toast"
import { fetchSubscription } from "@/lib/api"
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
        <BusinessRoleProvider>
          <DashboardShell>{children}</DashboardShell>
        </BusinessRoleProvider>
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

  // Presence heartbeat (privacy-safe): section name only, every 60s
  // while the tab is visible — powers admin online/last-seen/regular.
  React.useEffect(() => {
    const section = (pathname ?? "/dashboard").split("/").filter(Boolean)[1] || "dashboard"
    const beat = () => {
      if (document.visibilityState !== "visible") return
      fetch("/api/presence/heartbeat", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ section }),
      }).catch(() => {})
    }
    beat()
    const timer = window.setInterval(beat, 60000)
    document.addEventListener("visibilitychange", beat)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener("visibilitychange", beat)
    }
  }, [pathname])

  // Subscription lock: an expired or admin-cancelled plan freezes the
  // whole tenant app except Billing (the backend enforces the same
  // rule with 403 SUBSCRIPTION_INACTIVE — this is the matching face of
  // it). Re-checked on every navigation, so a renewal unfreezes the
  // app the moment the dealer comes back from the billing page.
  // /admin/* is never redirected: the platform panel must stay
  // reachable even when the admin's own business is locked.
  const [subscriptionStatus, setSubscriptionStatus] = React.useState<string | null>(null)
  // The caller's role in the current business (owner / admin / staff),
  // from GET /api/businesses via BusinessRoleProvider. Staff get the
  // small dashboard: fewer nav items, a route guard below, and no
  // billing lock — renewing is the owner's job, never the salesman's.
  const { status: roleStatus, businesses, isStaff } = useBusinessRole()
  const locked =
    !isStaff && (subscriptionStatus === "expired" || subscriptionStatus === "cancelled")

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
  // Known-empty only: businesses is null while loading and after a
  // failed fetch, and neither may gate. A staff member HAS a business
  // (his membership), so he never sees the create-business form.
  const onAdminRoute = (pathname ?? "").startsWith("/admin")
  const gateActive = businesses !== null && businesses.length === 0 && !onAdminRoute
  React.useEffect(() => {
    // Staff never see plan/billing state — don't even ask for it.
    if (isStaff) return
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
  }, [pathname, isStaff])

  // Staff route guard: a salesman opening a hidden route directly
  // (purchases, reports, billing, settings, admin…) lands back on
  // his own home — আজকের হিসাব — instead of an owner screen.
  React.useEffect(() => {
    if (isStaff && pathname && !isStaffAllowedRoute(pathname)) {
      router.replace("/dashboard")
    }
  }, [isStaff, pathname, router])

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
          planStatus={isStaff ? null : subscriptionStatus}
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
          {!isStaff && <SubscriptionBanner />}
          <div key={pathname} className="ghd-page-in">
            {/* Hold the page until the role is known (one quick
                businesses fetch): a staff member must never flash —
                or fire the fetches of — an owner screen, and the
                owner just sees the same skeleton his pages show. */}
            {roleStatus === "loading" ? <SkeletonRows rows={3} /> : children}
          </div>
        </main>
      </div>

      {/* Mobile bottom navigation — phones only; "More" opens the drawer */}
      <MobileBottomNav locked={locked} onMore={openMobileSidebar} />

      {/* Bangla AI assistant — dealer says it, assistant prepares the
          hisab, one confirm tap saves. Hidden while subscription-locked
          and on the platform admin panel. */}
      {!locked && !onAdminRoute && roleStatus !== "loading" && <AiAssistant />}
    </div>
  )
}
