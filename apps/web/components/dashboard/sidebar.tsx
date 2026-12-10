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
  Bell,
  Shield,
  Store,
  ClipboardCheck,
  LogOut,
  MessageCircle,
} from "lucide-react"
import { LOGO_DATA_URI } from "@/components/landing/logo-data"
import { signOut, useSession } from "@/lib/auth-client"
import { Avatar } from "@/components/ui/avatar"
import { setPendingToast } from "@/components/toast"
import {
  fetchBusinesses,
  fetchSubscription,
  formatCount,
  type Subscription,
} from "@/lib/api"
import { useDashboardLanguage } from "./language"
import { useAdminAccess } from "./admin-access"
import { useBusinessRole } from "./business-role"
import { PremiumCrown } from "./premium-badge"
import { formatDate } from "./ui-bits"

// Every module screen exists — no dead links. Labels come from the
// dashboard dictionary (t.nav.<key>).
const navigation = [
  // Overview matches EXACTLY: its href is the parent of every other
  // section, so prefix matching would keep it highlighted everywhere.
  { key: "overview", href: "/dashboard", icon: LayoutDashboard, exact: true },
  { key: "customers", href: "/dashboard/customers", icon: Users },
  { key: "sales", href: "/dashboard/sales", icon: ShoppingCart },
  { key: "purchases", href: "/dashboard/purchases", icon: Truck },
  { key: "refill", href: "/dashboard/refill", icon: Repeat },
  { key: "van", href: "/dashboard/van", icon: Truck },
  { key: "stock", href: "/dashboard/stock", icon: Package },
  { key: "products", href: "/dashboard/products", icon: Boxes },
  { key: "expenses", href: "/dashboard/expenses", icon: ReceiptText },
  { key: "reports", href: "/dashboard/reports", icon: BarChart3 },
  { key: "alerts", href: "/dashboard/alerts", icon: Bell },
  { key: "billing", href: "/dashboard/billing", icon: CreditCard },
  { key: "settings", href: "/dashboard/settings", icon: Settings },
] as const

// Staff (salesman) menu — only his four screens, in his order:
// আজকের হিসাব, বিক্রি, কাস্টমার, স্টক. Everything owner-only
// (purchases, refill, products, expenses, reports, alerts, billing,
// settings) is absent, and the layout's route guard backs this up.
const staffNavigationKeys = ["overview", "sales", "van", "customers", "stock"] as const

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

const SUPPORT_WHATSAPP_URL = "https://wa.me/8801608941748"

function getInitials(name?: string | null) {
  if (!name) return "U"
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)
}

/**
 * Sidebar footer — three compact layers:
 *   1. Plan status mini-card (trial countdown + progress, Premium
 *      valid-till, or a red expired state with a Renew button).
 *   2. WhatsApp support button — the owner's own number.
 *   3. User row — avatar, name, business, Settings + Sign out.
 * The subscription and business are fetched here, the same silent-fail
 * pattern as the subscription banner: an error hides the plan card
 * instead of breaking the sidebar. Collapsed, the footer shrinks to an
 * icon rail (settings avatar, support, sign out) so the rail keeps
 * every escape hatch without eating width.
 */
function SidebarFooter({ collapsed }: { collapsed: boolean }) {
  const pathname = usePathname()
  const { lang, t } = useDashboardLanguage()
  const { isStaff, status: roleStatus } = useBusinessRole()
  const hideOwnerChrome = isStaff || roleStatus === "loading"
  const { data: session } = useSession()
  const [subscription, setSubscription] = React.useState<Subscription | null>(null)
  const [businessName, setBusinessName] = React.useState<string | null>(null)

  // Re-checked on navigation, like the layout's lock check — a renewal
  // on the billing page is reflected the moment the dealer returns.
  React.useEffect(() => {
    // Staff never see plan state — don't even ask for it.
    if (isStaff) return
    const controller = new AbortController()
    fetchSubscription(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setSubscription(data)
      })
      .catch(() => {
        // No subscription yet / offline — the plan card stays hidden.
      })
    return () => controller.abort()
  }, [pathname, isStaff])

  React.useEffect(() => {
    const controller = new AbortController()
    fetchBusinesses(controller.signal)
      .then((businesses) => {
        if (!controller.signal.aborted) {
          setBusinessName(businesses[0]?.name ?? null)
        }
      })
      .catch(() => {
        // Silent — the user row falls back to the account email.
      })
    return () => controller.abort()
  }, [])

  const userName = (session?.user as { name?: string } | undefined)?.name
  const userEmail = (session?.user as { email?: string } | undefined)?.email
  const userImage = (session?.user as { image?: string | null } | undefined)?.image

  // Same sign-out flow as the topbar: proxy sign-out, then a hard
  // navigation to /login with the confirmation toast queued for it.
  const handleSignOut = async () => {
    try {
      await signOut()
    } catch {
      // Fall through to navigation regardless.
    }
    setPendingToast("success", t.toast.signedOut)
    window.location.assign("/login")
  }

  if (collapsed) {
    return (
      <div className="flex flex-col items-center gap-2 border-t border-sidebar-border p-2">
        {hideOwnerChrome ? (
          <Avatar
            key={userImage ?? "no-photo"}
            className="h-9 w-9 bg-white/10 ring-1 ring-white/20 [&_span]:text-sidebar-foreground"
            src={userImage || undefined}
            fallback={getInitials(userName)}
            alt={userName || t.topbar.avatarAlt}
          />
        ) : (
          <Link
            href="/dashboard/settings"
            className="rounded-full transition-transform hover:scale-[1.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
            aria-label={t.nav.settings}
            title={t.nav.settings}
          >
            <span className="relative inline-flex">
              <Avatar
                key={userImage ?? "no-photo"}
                className="h-9 w-9 bg-white/10 ring-1 ring-white/20 [&_span]:text-sidebar-foreground"
                src={userImage || undefined}
                fallback={getInitials(userName)}
                alt={userName || t.topbar.avatarAlt}
              />
              {subscription?.status === "active" && (
                <PremiumCrown className="absolute -top-3 -left-1.5 z-10 h-5 w-5" />
              )}
            </span>
          </Link>
        )}
        <a
          href={SUPPORT_WHATSAPP_URL}
          target="_blank"
          rel="noreferrer"
          className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#25d366] text-[#053418] transition-colors hover:bg-[#3bdc78] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
          aria-label={t.footer.supportAria}
          title={t.footer.support}
        >
          <MessageCircle className="h-5 w-5" aria-hidden="true" />
        </a>
        <button
          type="button"
          onClick={handleSignOut}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-sidebar-foreground/60 transition-colors hover:bg-white/10 hover:text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
          aria-label={t.topbar.signOut}
          title={t.topbar.signOut}
        >
          <LogOut className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    )
  }

  const status = subscription?.status
  const isLockedPlan = status === "expired" || status === "cancelled"
  const showRenew =
    isLockedPlan || (status === "trial" && (subscription?.daysLeft ?? 99) <= 7)

  // Trial progress: elapsed share of the current period. The API also
  // returns currentPeriodStart; startedAt is the fallback.
  let trialProgress: number | null = null
  if (subscription && status === "trial") {
    const periodStart =
      (subscription as { currentPeriodStart?: string }).currentPeriodStart ??
      subscription.startedAt
    const start = new Date(periodStart).getTime()
    const end = new Date(subscription.currentPeriodEnd).getTime()
    if (Number.isFinite(start) && Number.isFinite(end) && end > start) {
      const elapsed = Math.min(Math.max(Date.now() - start, 0), end - start)
      trialProgress = Math.round((elapsed / (end - start)) * 100)
    }
  }

  const planCardBody = subscription ? (
    <>
      <div className="flex items-center justify-between gap-2">
        <p
          className={cn(
            "flex items-center gap-1.5 text-[13px] font-bold",
            status === "active"
              ? "text-[#e9a13b]"
              : isLockedPlan
                ? "text-red-300"
                : "text-sidebar-foreground"
          )}
        >
          {status === "active" && <PremiumCrown className="h-4 w-4" />}
          {status === "trial" && t.billing.freeTrialLabel}
          {status === "active" && t.billing.premiumLabel}
          {status === "expired" && t.footer.planExpired}
          {status === "cancelled" && t.footer.planCancelled}
        </p>
        {status === "trial" && (
          <p className="shrink-0 text-[11px] font-semibold text-sidebar-foreground/55">
            {t.footer.daysLeft(
              formatCount(subscription.daysLeft, lang),
              subscription.daysLeft === 1
            )}
          </p>
        )}
      </div>
      {status === "active" && (
        <p className="mt-0.5 text-[11px] font-medium text-sidebar-foreground/55">
          {t.footer.validUntil}{" "}
          {formatDate(subscription.currentPeriodEnd, lang)}
        </p>
      )}
      {trialProgress !== null && (
        <div
          className="mt-2 h-1 overflow-hidden rounded-full bg-white/10"
          role="progressbar"
          aria-valuenow={trialProgress}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className={cn(
              "h-full rounded-full",
              (subscription.daysLeft ?? 99) <= 7 ? "bg-red-400" : "bg-[#e9a13b]"
            )}
            style={{ width: `${trialProgress}%` }}
          />
        </div>
      )}
      {showRenew && (
        <Link
          href="/dashboard/billing"
          className={cn(
            "mt-2.5 flex h-8 items-center justify-center rounded-lg text-[13px] font-bold text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring",
            isLockedPlan
              ? "bg-[#b3271e] hover:bg-[#c93327]"
              : "bg-[#175c3a] ring-1 ring-white/15 hover:bg-[#1e7a4a]"
          )}
        >
          {t.billing.renew}
        </Link>
      )}
    </>
  ) : null

  return (
    <div className="space-y-2.5 border-t border-sidebar-border p-3">
      {/* 1 — Plan status (owner only — staff never see billing) */}
      {!hideOwnerChrome && subscription &&
        (showRenew ? (
          <div
            className={cn(
              "rounded-xl px-3 py-2.5 ring-1",
              isLockedPlan
                ? "bg-[#b3271e]/15 ring-[#b3271e]/40"
                : "bg-white/[0.05] ring-white/10"
            )}
          >
            {planCardBody}
          </div>
        ) : (
          <Link
            href="/dashboard/billing"
            className="block rounded-xl bg-white/[0.05] px-3 py-2.5 ring-1 ring-white/10 transition-colors hover:bg-white/[0.09] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
            aria-label={t.footer.planCardAria}
          >
            {planCardBody}
          </Link>
        ))}

      {/* 2 — WhatsApp support */}
      <a
        href={SUPPORT_WHATSAPP_URL}
        target="_blank"
        rel="noreferrer"
        className="flex items-center justify-center gap-2 rounded-xl bg-[#25d366] px-3 py-2 text-[13px] font-bold text-[#053418] transition-colors hover:bg-[#3bdc78] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
        aria-label={t.footer.supportAria}
      >
        <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
        {t.footer.support}
      </a>

      {/* 3 — User row */}
      <div className="flex items-center gap-2.5 rounded-xl bg-white/[0.05] px-2.5 py-2 ring-1 ring-white/10">
        <span className="relative inline-flex shrink-0">
          <Avatar
            key={userImage ?? "no-photo"}
            className="h-9 w-9 bg-white/10 ring-1 ring-white/20 [&_span]:text-sidebar-foreground"
            src={userImage || undefined}
            fallback={getInitials(userName)}
            alt={userName || t.topbar.avatarAlt}
          />
          {status === "active" && (
            <PremiumCrown className="absolute -top-3 -left-1.5 z-10 h-5 w-5" />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold text-sidebar-foreground">
            {userName || t.topbar.userFallback}
          </p>
          <p className="truncate text-[11px] text-sidebar-foreground/55">
            {businessName || userEmail || ""}
          </p>
        </div>
        {!hideOwnerChrome && (
          <Link
            href="/dashboard/settings"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sidebar-foreground/65 transition-colors hover:bg-white/10 hover:text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
            aria-label={t.nav.settings}
            title={t.nav.settings}
          >
            <Settings className="h-4.5 w-4.5" aria-hidden="true" />
          </Link>
        )}
        <button
          type="button"
          onClick={handleSignOut}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sidebar-foreground/65 transition-colors hover:bg-white/10 hover:text-red-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
          aria-label={t.topbar.signOut}
          title={t.topbar.signOut}
        >
          <LogOut className="h-4.5 w-4.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}

export function Sidebar({ collapsed, onToggle, className, locked }: SidebarProps) {
  const pathname = usePathname()
  const { t } = useDashboardLanguage()
  const isAdmin = useAdminAccess()
  const { isStaff, status: roleStatus } = useBusinessRole()
  // While the role loads, show NO menu rather than flashing the
  // owner's full menu at a salesman for a split second.
  const visibleNavigation =
    roleStatus === "loading"
      ? []
      : locked
        ? navigation.filter((item) => item.key === "billing")
        : isStaff
          ? staffNavigationKeys
              .map((key) => navigation.find((item) => item.key === key))
              .filter((item) => item !== undefined)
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
              // For staff the home screen is আজকের হিসাব, not Overview.
              const label =
                isStaff && item.key === "overview" ? t.staff.navToday : t.nav[item.key]
              const isActive =
                "exact" in item && item.exact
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

          {/* Platform admin — visible only to the confirmed super admin */}
          {isAdmin && !isStaff && roleStatus !== "loading" && (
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

        {/* Footer — plan status, support, and the signed-in user */}
        <SidebarFooter collapsed={collapsed} />
      </div>
    </aside>
  )
}
