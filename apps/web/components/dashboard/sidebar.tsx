"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@workspace/ui/lib/utils"
import {
  House,
  ShoppingCart,
  ShoppingBag,
  Package,
  LayoutGrid,
  Users,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Truck,
  RotateCw,
  DollarSign,
  CreditCard,
  Settings,
  Sun,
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
  fetchStaff,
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
// Tone = the preview's colourful gradient rounded-square mapping:
// p purple · g green · b blue · o orange (dashboard.css .ghd-ic-*).
const navigation = [
  // Overview matches EXACTLY: its href is the parent of every other
  // section, so prefix matching would keep it highlighted everywhere.
  { key: "overview", href: "/dashboard", icon: House, tone: "p", exact: true },
  { key: "customers", href: "/dashboard/customers", icon: Users, tone: "b" },
  { key: "sales", href: "/dashboard/sales", icon: ShoppingCart, tone: "g" },
  { key: "purchases", href: "/dashboard/purchases", icon: ShoppingBag, tone: "g" },
  { key: "refill", href: "/dashboard/refill", icon: RotateCw, tone: "p" },
  { key: "van", href: "/dashboard/van", icon: Truck, tone: "g" },
  { key: "stock", href: "/dashboard/stock", icon: Package, tone: "o" },
  { key: "products", href: "/dashboard/products", icon: LayoutGrid, tone: "b" },
  { key: "expenses", href: "/dashboard/expenses", icon: DollarSign, tone: "o" },
  { key: "reports", href: "/dashboard/reports", icon: BarChart3, tone: "p" },
  { key: "alerts", href: "/dashboard/alerts", icon: Bell, tone: "b" },
  { key: "billing", href: "/dashboard/billing", icon: CreditCard, tone: "o" },
  { key: "settings", href: "/dashboard/settings", icon: Sun, tone: "p" },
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
  { key: "adminPanel", href: "/admin", icon: Shield, tone: "p", exact: true },
  { key: "adminDealers", href: "/admin/dealers", icon: Store, tone: "b", exact: false },
  { key: "adminClaims", href: "/admin/claims", icon: ClipboardCheck, tone: "o", exact: false },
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
            className="h-9 w-9 bg-sidebar-accent ring-1 ring-sidebar-border [&_span]:text-sidebar-foreground"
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
                className="h-9 w-9 bg-sidebar-accent ring-1 ring-sidebar-border [&_span]:text-sidebar-foreground"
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
          className="flex h-9 w-9 items-center justify-center rounded-lg text-sidebar-foreground/60 transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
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
              ? "text-amber-700 dark:text-[#fbbf24]"
              : isLockedPlan
                ? "text-red-700 dark:text-red-300"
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
          <p className="shrink-0 text-[11px] font-semibold text-sidebar-foreground/75">
            {t.footer.daysLeft(
              formatCount(subscription.daysLeft, lang),
              subscription.daysLeft === 1
            )}
          </p>
        )}
      </div>
      {status === "active" && (
        <p className="mt-0.5 text-[11px] font-medium text-sidebar-foreground/75">
          {t.footer.validUntil}{" "}
          {formatDate(subscription.currentPeriodEnd, lang)}
        </p>
      )}
      {trialProgress !== null && (
        <div
          className="mt-2 h-1 overflow-hidden rounded-full bg-sidebar-accent"
          role="progressbar"
          aria-valuenow={trialProgress}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className={cn(
              "h-full rounded-full",
              (subscription.daysLeft ?? 99) <= 7 ? "bg-red-400" : "ghd-grad-bar"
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
              : "ghd-grad-btn ring-1 ring-white/25"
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
              "rounded-2xl px-3 py-2.5 ring-1",
              isLockedPlan
                ? "bg-[#b3271e]/15 ring-[#b3271e]/40"
                : "bg-sidebar-accent/60 ring-sidebar-border"
            )}
          >
            {planCardBody}
          </div>
        ) : (
          <Link
            href="/dashboard/billing"
            className="ghd-lift block rounded-2xl bg-sidebar-accent/60 px-3 py-2.5 ring-1 ring-sidebar-border transition-colors hover:bg-sidebar-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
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
        className="ghd-lift flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#25d366] to-[#10b981] px-3 py-2 text-[13px] font-bold text-[#053418] shadow-[0_10px_24px_-10px_rgb(16_185_129/0.8)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
        aria-label={t.footer.supportAria}
      >
        <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
        {t.footer.support}
      </a>

      {/* 3 — User row */}
      <div className="flex items-center gap-2.5 rounded-2xl bg-sidebar-accent/60 px-2.5 py-2 ring-1 ring-sidebar-border">
        <span className="relative inline-flex shrink-0">
          <Avatar
            key={userImage ?? "no-photo"}
            className="h-9 w-9 bg-sidebar-accent ring-1 ring-sidebar-border [&_span]:text-sidebar-foreground"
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
          <p className="truncate text-[11px] text-sidebar-foreground/75">
            {businessName || userEmail || ""}
          </p>
        </div>
        {!hideOwnerChrome && (
          <Link
            href="/dashboard/settings"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sidebar-foreground/65 transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
            aria-label={t.nav.settings}
            title={t.nav.settings}
          >
            <Settings className="h-4.5 w-4.5" aria-hidden="true" />
          </Link>
        )}
        <button
          type="button"
          onClick={handleSignOut}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sidebar-foreground/65 transition-colors hover:bg-sidebar-accent hover:text-red-700 dark:hover:text-red-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
          aria-label={t.topbar.signOut}
          title={t.topbar.signOut}
        >
          <LogOut className="h-4.5 w-4.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}

/**
 * One nav entry, two faces: below lg a More-sheet tile (gradient
 * rounded-square icon over its label, glass card, staggered entrance,
 * active tile ringed in violet); on desktop a glass list row whose
 * active state is the violet→emerald gradient pill.
 */
function NavItem({
  href,
  icon: Icon,
  tone,
  label,
  isActive,
  collapsed,
  index,
  badge,
}: {
  href: string
  icon: typeof House
  tone: string
  label: string
  isActive: boolean
  collapsed: boolean
  index: number
  /** Count pill on the icon corner (staff count in the More sheet). */
  badge?: string
}) {
  return (
    <li className="relative min-w-0">
      <Link
        href={href}
        style={{ animationDelay: `${Math.min(index, 12) * 40}ms` }}
        className={cn(
          "ghd-tile-in group relative flex h-full flex-col items-center justify-center gap-1.5 rounded-[20px] px-1 py-3 text-center text-[13px] font-bold transition-all duration-300",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring",
          "lg:flex-row lg:justify-start lg:gap-3 lg:rounded-2xl lg:px-3 lg:py-2 lg:text-left lg:text-sm lg:font-semibold",
          isActive
            ? "ghd-nav-active text-sidebar-foreground lg:text-white"
            : "bg-sidebar-accent/50 text-sidebar-foreground/80 ring-1 ring-sidebar-border hover:-translate-y-0.5 hover:text-sidebar-accent-foreground lg:bg-transparent lg:text-sidebar-foreground/70 lg:ring-0 lg:hover:translate-x-1 lg:hover:translate-y-0 lg:hover:bg-sidebar-accent",
          collapsed && "lg:justify-center lg:px-2 lg:hover:translate-x-0"
        )}
        aria-current={isActive ? "page" : undefined}
        title={collapsed ? label : undefined}
        prefetch={false}
      >
        <span className="relative inline-flex shrink-0">
          <span
            className={cn(
              "ghd-ic",
              `ghd-ic-${tone}`,
              "h-11 w-11 rounded-[14px] lg:h-9 lg:w-9 lg:rounded-[11px]",
              isActive && "ghd-ic-on"
            )}
          >
            <Icon className="h-5 w-5 lg:h-[18px] lg:w-[18px]" aria-hidden="true" />
          </span>
          {badge !== undefined && (
            <span className="absolute -top-1.5 -right-2 inline-flex min-w-5 items-center justify-center rounded-full bg-gradient-to-r from-violet-500 to-emerald-500 px-1.5 py-0.5 text-[11px] leading-none font-black text-white tabular-nums ring-2 ring-sidebar">
              {badge}
            </span>
          )}
        </span>
        {!collapsed && <span className="max-w-full truncate leading-tight">{label}</span>}
      </Link>
    </li>
  )
}

export function Sidebar({ collapsed, onToggle, className, locked }: SidebarProps) {
  const pathname = usePathname()
  const { lang, t } = useDashboardLanguage()
  const isAdmin = useAdminAccess()
  const { isStaff, status: roleStatus } = useBusinessRole()
  // Staff count for the "আমার টিম" tile badge — owner only, silent
  // fail (no badge beats a wrong badge). Re-checked on navigation
  // so adding/removing staff on the staff page updates the count
  // the moment the dealer opens the More sheet again.
  const [staffCount, setStaffCount] = React.useState<number | null>(null)
  const showStaffSection = !locked && !isStaff && roleStatus !== "loading"
  React.useEffect(() => {
    if (!showStaffSection) return
    const controller = new AbortController()
    fetchStaff(controller.signal)
      .then((staff) => {
        if (!controller.signal.aborted) setStaffCount(staff.length)
      })
      .catch(() => {
        // Offline / older backend — the tile simply shows no count.
      })
    return () => controller.abort()
  }, [pathname, showStaffSection])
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
        "ghd-sidebar fixed left-0 top-0 z-40 h-dvh rounded-r-[28px] border-r border-sidebar-border transition-all duration-300 ease-in-out lg:rounded-none",
        collapsed ? "w-16" : "w-[min(88vw,21rem)] lg:w-64",
        className
      )}
      aria-label={t.nav.mainAria}
    >
      <div className="flex h-full flex-col">
        {/* Logo / Brand */}
        <div className={cn("flex h-16 items-center justify-between border-b border-sidebar-border px-4", collapsed && "justify-center")}>
          {!collapsed && (
            <Link href="/dashboard" className="flex items-center gap-2.5 font-bold text-lg tracking-tight text-sidebar-foreground">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={LOGO_DATA_URI} alt="" width={32} height={32} className="ghd-logo-float size-9 shrink-0 rounded-full object-cover ring-2 ring-violet-400/50" aria-hidden="true" />
              <span className="ghd-brand-text">GasHisab</span>
            </Link>
          )}
          {collapsed && (
            <Link href="/dashboard" className="flex items-center justify-center" aria-label={t.nav.home}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={LOGO_DATA_URI} alt="" width={32} height={32} className="ghd-logo-float size-9 shrink-0 rounded-full object-cover ring-2 ring-violet-400/50" aria-hidden="true" />
            </Link>
          )}
          <button
            onClick={onToggle}
            className={cn(
              "flex h-8 w-8 items-center justify-center rounded-full text-sidebar-foreground/60 transition-all hover:rotate-90 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring lg:hover:rotate-0",
              collapsed && "mx-auto"
            )}
            aria-label={collapsed ? t.nav.expand : t.nav.collapse}
            aria-expanded={!collapsed}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        {/* Navigation — on phones this drawer IS the More sheet:
            a tile grid of colourful gradient icons + Bangla labels
            (staggered in); on desktop the premium glass list. Same
            items, same routes, same staff/locked/admin filtering. */}
        <nav className="ghd-nav-scroll flex-1 overflow-y-auto p-3" aria-label={t.nav.dashAria}>
          {!collapsed && (
            <p className="px-2 pt-1 pb-2.5 text-[11px] font-bold tracking-[0.18em] text-sidebar-foreground/70 uppercase lg:px-3">
              {t.nav.menu}
            </p>
          )}
          <ul className="grid grid-cols-3 gap-2.5 lg:flex lg:flex-col lg:gap-1" role="list">
            {visibleNavigation.map((item, index) => {
              // For staff the home screen is আজকের হিসাব, not Overview.
              const label =
                isStaff && item.key === "overview" ? t.staff.navToday : t.nav[item.key]
              const isActive =
                "exact" in item && item.exact
                  ? pathname === item.href
                  : pathname === item.href || pathname.startsWith(item.href + "/")
              return (
                <NavItem
                  key={item.key}
                  href={item.href}
                  icon={item.icon}
                  tone={item.tone}
                  label={label}
                  isActive={isActive}
                  collapsed={collapsed}
                  index={index}
                />
              )
            })}
          </ul>

          {/* স্টাফ — the owner's team, its own section in the More
              sheet (and the desktop sidebar): one tile with the
              staff count badge, opening the staff screen (list,
              add, role, on/off, remove). Staff never see it. */}
          {showStaffSection && (
            <>
              {!collapsed ? (
                <p className="px-2 pt-5 pb-2.5 text-[11px] font-bold tracking-[0.18em] text-sidebar-foreground/70 uppercase lg:px-3">
                  {t.nav.staffSection}
                  {staffCount !== null && (
                    <span className="ml-2 rounded-full bg-violet-500/15 px-2 py-0.5 text-[11px] font-black tracking-normal text-violet-500 normal-case tabular-nums dark:text-violet-300">
                      {t.staff.countLine(formatCount(staffCount, lang))}
                    </span>
                  )}
                </p>
              ) : (
                <div className="mx-2 mt-5 border-t border-sidebar-border" aria-hidden="true" />
              )}
              <ul
                className="grid grid-cols-3 gap-2.5 lg:flex lg:flex-col lg:gap-1"
                role="list"
                aria-label={t.nav.staffSection}
              >
                <NavItem
                  href="/dashboard/staff"
                  icon={Users}
                  tone="g"
                  label={t.nav.staff}
                  isActive={pathname === "/dashboard/staff"}
                  collapsed={collapsed}
                  index={0}
                  badge={
                    staffCount !== null
                      ? formatCount(staffCount, lang)
                      : undefined
                  }
                />
              </ul>
            </>
          )}

          {/* Platform admin — visible only to the confirmed super admin */}
          {isAdmin && !isStaff && roleStatus !== "loading" && (
            <>
              {!collapsed ? (
                <p className="px-2 pt-5 pb-2.5 text-[11px] font-bold tracking-[0.18em] text-sidebar-foreground/70 uppercase lg:px-3">
                  {t.nav.adminSection}
                </p>
              ) : (
                <div className="mx-2 mt-5 border-t border-sidebar-border" aria-hidden="true" />
              )}
              <ul
                className="grid grid-cols-3 gap-2.5 lg:flex lg:flex-col lg:gap-1"
                role="list"
                aria-label={t.nav.adminSection}
              >
                {adminNavigation.map((item, index) => {
                  const label = t.nav[item.key]
                  const isActive = item.exact
                    ? pathname === item.href
                    : pathname === item.href || pathname.startsWith(item.href + "/")
                  return (
                    <NavItem
                      key={item.key}
                      href={item.href}
                      icon={item.icon}
                      tone={item.tone}
                      label={label}
                      isActive={isActive}
                      collapsed={collapsed}
                      index={index}
                    />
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
