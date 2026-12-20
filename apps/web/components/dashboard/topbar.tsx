"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { signOut, useSession } from "@/lib/auth-client"
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { useTheme } from "@/components/theme-provider"
import { Avatar } from "@/components/ui/avatar"
import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"
import { Bell, Moon, Sun, User, LogOut, Menu } from "lucide-react"
import {
  fetchNotifications,
  markAllNotificationsRead,
  formatCount,
  type AutomationNotification,
} from "@/lib/api"
import { DashboardLanguageToggle, useDashboardLanguage } from "./language"
import { PlanChip, PremiumCrown } from "./premium-badge"
import { setPendingToast } from "@/components/toast"
import { LOGO_DATA_URI } from "@/components/landing/logo-data"
import type { DashboardDictionary } from "./i18n"
import { useBusinessRole } from "./business-role"

interface TopbarProps {
  sidebarCollapsed: boolean
  /** Mobile drawer state — drives the hamburger's aria-expanded. */
  mobileSidebarOpen?: boolean
  onToggleSidebar: () => void
  /** Subscription status for the Premium crown / plan chip (layout-fetched). */
  planStatus?: string | null
}

export function Topbar({ sidebarCollapsed, mobileSidebarOpen, onToggleSidebar, planStatus }: TopbarProps) {
  const pathname = usePathname()
  const { data: session } = useSession()
  const { resolvedTheme, setTheme } = useTheme()
  const { lang, t } = useDashboardLanguage()
  const { isStaff, status: roleStatus } = useBusinessRole()
  const hideOwnerChrome = isStaff || roleStatus === "loading"

  // The bell is the Automation Center's face: its badge is the unread
  // alert count from GET /api/automation/notifications (low stock, due
  // reminders, daily/monthly reports). Refetched on every navigation
  // and whenever the window regains focus; any failure leaves the bell
  // quiet (no badge — a count is never claimed on a guess) and the
  // dropdown then just links to the alerts page.
  const [alertFeed, setAlertFeed] = React.useState<{
    unreadCount: number
    items: AutomationNotification[]
  } | null>(null)
  React.useEffect(() => {
    // Alerts are owner-only — staff never fetch or see the bell.
    if (isStaff) return
    const controller = new AbortController()
    const load = () => {
      fetchNotifications({ limit: 5, signal: controller.signal })
        .then((data) => {
          if (!controller.signal.aborted) {
            setAlertFeed({
              unreadCount: data.unreadCount ?? 0,
              items: Array.isArray(data.notifications) ? data.notifications : [],
            })
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) setAlertFeed(null)
        })
    }
    load()
    window.addEventListener("focus", load)
    return () => {
      controller.abort()
      window.removeEventListener("focus", load)
    }
  }, [pathname, isStaff])

  // Get user initials for avatar fallback
  const getInitials = (name?: string | null) => {
    if (!name) return "U"
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2)
  }

  const userName = (session?.user as { name?: string } | undefined)?.name
  const userEmail = (session?.user as { email?: string } | undefined)?.email
  const userImage = (session?.user as { image?: string | null } | undefined)?.image
  const pageTitle =
    isStaff && pathname === "/dashboard" ? t.staff.navToday : getPageTitle(pathname, t)
  // The hamburger controls the mobile drawer; fall back to the rail
  // state only if a caller ever renders the topbar without it.
  const menuOpen = mobileSidebarOpen ?? !sidebarCollapsed

  // Sign out through the same-origin auth proxy, then hard-navigate to
  // /login (mirrors the login form's explicit redirect). Better Auth's
  // client signOut has no callbackURL option — navigation is our job.
  // Navigate even if the request fails: the protected layout re-checks the
  // session server-side and bounces back here if it somehow survived.
  const handleSignOut = async () => {
    try {
      await signOut()
    } catch {
      // Fall through to navigation regardless.
    }
    // The hard navigation unmounts this page's toasts, so the confirmation
    // is queued for the login page's ToastProvider to show on arrival.
    setPendingToast("success", t.toast.signedOut)
    window.location.assign("/login")
  }

  return (
    <header
      className="gh-topbar ghd-topbar sticky top-2 z-30 mx-3 mt-2 flex items-center gap-2 rounded-[22px] px-3 sm:gap-3 sm:px-4 lg:mx-6 lg:px-5"
      role="banner"
    >
      {/* Mobile sidebar toggle — opens/closes the drawer */}
      <button
        onClick={onToggleSidebar}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition-all hover:bg-accent hover:text-foreground active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
        aria-label={menuOpen ? t.topbar.closeSidebar : t.topbar.openSidebar}
        aria-expanded={menuOpen}
        aria-controls="sidebar"
      >
        <Menu className="h-5 w-5" aria-hidden="true" />
      </button>

      {/* Brand — logo + GasHisab, clean on the left (preview top bar) */}
      <Link
        href="/dashboard"
        className="flex min-w-0 shrink-0 items-center gap-2.5 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={t.nav.home}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={LOGO_DATA_URI}
          alt=""
          width={36}
          height={36}
          className="ghd-logo-float size-9 shrink-0 rounded-full object-cover ring-2 ring-violet-400/50"
          aria-hidden="true"
        />
        <span className="ghd-brand-text hidden text-lg font-extrabold tracking-tight min-[420px]:block">
          GasHisab
        </span>
      </Link>

      {/* Page title — desktop only, keyed by route so it settles in
          on navigation; the phone bar stays logo + controls, clean. */}
      <div className="hidden min-w-0 flex-1 items-center gap-3 lg:flex">
        <span className="h-6 w-px shrink-0 bg-border" aria-hidden="true" />
        <h1 className="truncate text-lg font-bold tracking-tight text-foreground">
          <span key={pathname} className="ghd-title-in">
            {pageTitle}
          </span>
        </h1>
      </div>
      <div className="min-w-0 flex-1 lg:hidden" aria-hidden="true" />

      {/* Right side actions */}
      <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
        {/* Notification bell — the Automation Center in miniature.
            The red badge is the UNREAD alert count; the dropdown
            previews the newest alerts (unread in bold, coloured dot
            per kind) and every row lands on the alerts page, where
            each action finishes. */}
        {/* Language toggle — EN | বাং, same choice as the landing page */}
        <DashboardLanguageToggle />

        {/* Theme toggle */}
        <button
          onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card/60 text-amber-500 transition-all hover:rotate-45 hover:text-foreground active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:text-violet-300"
          aria-label={resolvedTheme === "dark" ? t.topbar.toLight : t.topbar.toDark}
        >
          <Sun className="h-5 w-5 dark:hidden" aria-hidden="true" />
          <Moon className="h-5 w-5 hidden dark:block" aria-hidden="true" />
        </button>

        {!hideOwnerChrome && (
        <DropdownMenu
          onOpenChange={(open) => {
            // Opening the bell = checked: clear the badge right away
            // (optimistic), persist read-state on the server.
            if (open && alertFeed && alertFeed.unreadCount > 0) {
              setAlertFeed({
                unreadCount: 0,
                items: alertFeed.items.map((i) => ({ ...i, isRead: true })),
              })
              markAllNotificationsRead().catch(() => {})
            }
          }}
        >
          <DropdownMenuTrigger
            className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-card/60 text-muted-foreground transition-all hover:-translate-y-0.5 hover:text-foreground active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={t.topbar.notifications}
          >
            <Bell className="h-5 w-5" aria-hidden="true" />
            {alertFeed && alertFeed.unreadCount > 0 && (
              <span className="ghd-bell-badge absolute -top-1.5 -right-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-gradient-to-br from-rose-400 to-rose-600 px-1 text-[10px] font-black text-white shadow-[0_6px_16px_-4px_rgb(225_29_72/0.7)]">
                {formatCount(alertFeed.unreadCount, lang)}
              </span>
            )}
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-72">
            <DropdownMenuGroup>
              <DropdownMenuLabel>{t.topbar.alertsTitle}</DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            {alertFeed === null || alertFeed.items.length === 0 ? (
              <p className="px-2 py-2 text-sm text-muted-foreground">
                {t.topbar.alertsEmpty}
              </p>
            ) : (
              alertFeed.items.map((item) => (
                <DropdownMenuItem key={item._id}>
                  <Link
                    href="/dashboard/alerts"
                    className="flex w-full items-center gap-2 text-sm"
                  >
                    <span
                      className={cn(
                        "h-2 w-2 shrink-0 rounded-full",
                        item.level === "urgent"
                          ? "bg-rose-500"
                          : item.type === "low_stock" || item.type === "due_reminder"
                            ? "bg-[#e9a13b]"
                            : item.type === "monthly_report"
                              ? "bg-emerald-500"
                              : "bg-sky-500"
                      )}
                      aria-hidden="true"
                    />
                    <span
                      className={cn(
                        "min-w-0 flex-1 truncate",
                        !item.isRead && "font-bold"
                      )}
                    >
                      {item.title}
                    </span>
                  </Link>
                </DropdownMenuItem>
              ))
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem>
              <Link href="/dashboard/alerts" className="flex w-full items-center gap-2 text-sm font-semibold">
                {t.topbar.alertsOpen}
              </Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        )}

        <span className="mx-1 hidden h-6 w-px bg-border sm:block" aria-hidden="true" />

        {/* Plan chip — Premium (gold) for a paid plan, Free Trial on trial */}
        {!hideOwnerChrome && <PlanChip status={planStatus} className="hidden md:inline-flex" />}

        {/* User menu */}
        <DropdownMenu>
          {/* Trigger itself renders a <button>; nesting another <button> causes a hydration error. */}
          <DropdownMenuTrigger
            className="flex items-center gap-2.5 rounded-full border border-border bg-card/60 py-1 pr-1 pl-1 transition-all hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:pr-3.5"
            aria-label={t.topbar.userMenu}
          >
            <span className="relative inline-flex shrink-0">
              <Avatar
                key={userImage ?? "no-photo"}
                className="h-9 w-9 ring-2 ring-violet-400/60"
                src={userImage || undefined}
                fallback={getInitials(userName)}
                alt={userName || t.topbar.avatarAlt}
              />
              <span
                className="absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full border-2 border-background bg-emerald-400"
                aria-hidden="true"
              />
              {/* The Premium crown sits on the avatar, slightly tilted. */}
              {!hideOwnerChrome && planStatus === "active" && (
                <PremiumCrown className="absolute -top-3 -left-1.5 z-10 h-5 w-5" />
              )}
            </span>
            <span className="hidden max-w-32 truncate text-sm font-bold text-foreground md:block">
              {userName || t.topbar.userFallback}
            </span>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56">
            {/* Base UI's Menu.GroupLabel throws outside a Menu.Group — the
                label must live inside DropdownMenuGroup or opening this menu
                crashes the page. */}
            <DropdownMenuGroup>
              <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col space-y-1">
                  <p className="flex items-center gap-2 text-sm font-medium">
                    <span className="truncate">{userName || t.topbar.userFallback}</span>
                    {!hideOwnerChrome && <PlanChip status={planStatus} />}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">{userEmail || "user@example.com"}</p>
                </div>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem>
              <Link href="/" className="flex w-full items-center gap-2">
                <User className="h-4 w-4" aria-hidden="true" />
                {t.topbar.backToWebsite}
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={handleSignOut}
              className="text-destructive focus:text-destructive"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              {t.topbar.signOut}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}

function getPageTitle(pathname: string, t: DashboardDictionary): string {
  const titles: Record<string, string> = {
    "/dashboard": t.nav.overview,
    "/dashboard/customers": t.nav.customers,
    "/dashboard/sales": t.nav.sales,
    "/dashboard/purchases": t.nav.purchases,
    "/dashboard/refill": t.nav.refill,
    "/dashboard/van": t.nav.van,
    "/dashboard/stock": t.nav.stock,
    "/dashboard/products": t.nav.products,
    "/dashboard/expenses": t.nav.expenses,
    "/dashboard/reports": t.nav.reports,
    "/dashboard/alerts": t.nav.alerts,
    "/dashboard/billing": t.nav.billing,
    "/dashboard/settings": t.nav.settings,
    "/admin": t.nav.adminPanel,
    "/admin/dealers": t.nav.adminDealers,
    "/admin/claims": t.nav.adminClaims,
  }

  // Find exact match or parent route — longest first, so "/dashboard"
  // itself does not prefix-match (and shadow) every child route.
  const routes = Object.entries(titles).sort((a, b) => b[0].length - a[0].length)
  for (const [route, title] of routes) {
    if (pathname === route || pathname.startsWith(route + "/")) {
      return title
    }
  }
  return t.topbar.dashboard
}
