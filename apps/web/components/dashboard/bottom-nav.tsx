"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  ClipboardCheck,
  CreditCard,
  Grip,
  House,
  Package,
  ShoppingCart,
  Sparkles,
  Users,
} from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"
import { useDashboardLanguage } from "./language"
import { useAdminAccess } from "./admin-access"
import { useBusinessRole } from "./business-role"

/**
 * Mobile bottom navigation — Glass Neon floating glass bar, phones
 * only (the desktop keeps the sidebar alone). হোম · বিক্রি · centre AI
 * sparkles · স্টক · আরো (opens the sidebar drawer = More sheet).
 * The centre AI tab dispatches `gh-open-ai`, which the assistant
 * listens for; its own FAB is desktop-only, so the phone has exactly
 * one AI entry point. A gradient pill slides/bounces behind the
 * active tab; every tab carries its colourful gradient
 * rounded-square icon (home purple, sales green, stock orange,
 * more blue — the preview's exact mapping).
 *
 * Locked / admin swaps keep the old logic intact: while the
 * subscription is locked the only tenant tab is Billing (and no AI
 * tab — the assistant is unmounted while locked), and for the
 * confirmed super admin inside /admin the bar keeps the Claims tab
 * instead of the AI centre (the assistant is hidden on /admin too).
 *
 * z-30 sits below the drawer (z-40) and its backdrop, so opening the
 * drawer dims and covers the bar like the rest of the page.
 */

type Tab = {
  key: string
  href: string
  icon: typeof House
  label: string
  active: boolean
  /** Gradient icon-chip tone (dashboard.css .ghd-ic-*). */
  tone: "p" | "g" | "b" | "o"
}

export function MobileBottomNav({
  onMore,
  locked,
}: {
  onMore: () => void
  /** Subscription lock: the only tenant tab left is Billing. */
  locked?: boolean
}) {
  const pathname = usePathname()
  // Optimistic active tab: the tapped tab lights up at once (page
  // loads can lag on slow networks), then the real pathname takes
  // over as soon as navigation lands.
  const [pendingKey, setPendingKey] = React.useState<string | null>(null)
  React.useEffect(() => setPendingKey(null), [pathname])
  const { lang, t } = useDashboardLanguage()
  const isAdmin = useAdminAccess()
  const { isStaff, status: roleStatus } = useBusinessRole()

  const inAdminSection = pathname === "/admin" || pathname.startsWith("/admin/")
  const showClaims = isAdmin && !isStaff && inAdminSection
  // The assistant only exists outside the lock and off /admin (the
  // layout unmounts it in both), so the AI centre only shows then.
  const showAi = !locked && !inAdminSection

  const homeTab: Tab = {
    key: "overview",
    href: "/dashboard",
    icon: House,
    // For staff the home tab is আজকের হিসাব, not হোম.
    label: isStaff ? t.staff.navToday : lang === "bn" ? "হোম" : "Home",
    active: pendingKey ? pendingKey === "overview" : pathname === "/dashboard",
    tone: "p",
  }
  const salesTab: Tab = {
    key: "sales",
    href: "/dashboard/sales",
    icon: ShoppingCart,
    label: t.nav.sales,
    active: pendingKey ? pendingKey === "sales" : pathname === "/dashboard/sales" || pathname.startsWith("/dashboard/sales/"),
    tone: "g",
  }
  const stockTab: Tab = {
    key: "stock",
    href: "/dashboard/stock",
    icon: Package,
    label: t.nav.stock,
    active: pendingKey ? pendingKey === "stock" : pathname === "/dashboard/stock" || pathname.startsWith("/dashboard/stock/"),
    tone: "o",
  }

  const tabs: Tab[] =
    roleStatus === "loading"
      ? []
      : locked && !inAdminSection
        ? [
            {
              key: "billing",
              href: "/dashboard/billing",
              icon: CreditCard,
              label: t.nav.billing,
              active: pendingKey ? pendingKey === "billing" : pathname === "/dashboard/billing",
              tone: "o",
            },
          ]
        : showAi
          ? [homeTab, salesTab, stockTab]
          : [
              homeTab,
              salesTab,
              stockTab,
              showClaims
                ? {
                    key: "claims",
                    href: "/admin/claims",
                    icon: ClipboardCheck,
                    label: t.nav.adminClaims,
                    active:
                      pathname === "/admin/claims" ||
                      pathname.startsWith("/admin/claims/"),
                    tone: "b",
                  }
                : {
                    key: "customers",
                    href: "/dashboard/customers",
                    icon: Users,
                    label: t.nav.customers,
                    active:
                      pathname === "/dashboard/customers" ||
                      pathname.startsWith("/dashboard/customers/"),
                    tone: "b",
                  },
            ]

  // Slot order on the bar: [tab, tab, AI?, tab, (tab?), More]. The
  // sliding pill is measured against the active slot's real box, so
  // it stays exact across label lengths, language and phone widths.
  const slotCount = tabs.length + (showAi && tabs.length > 0 ? 1 : 0) + 1
  const activeSlot = (() => {
    const index = tabs.findIndex((tab) => tab.active)
    if (index === -1) return -1
    // Tabs after the centre AI slot shift one position right.
    return showAi && tabs.length > 0 && index >= 2 ? index + 1 : index
  })()

  const listRef = React.useRef<HTMLUListElement>(null)
  const [pill, setPill] = React.useState<{ left: number; width: number } | null>(null)

  React.useLayoutEffect(() => {
    const list = listRef.current
    if (!list || activeSlot === -1) {
      setPill(null)
      return
    }
    const measure = () => {
      // Only the <li> slots count — the pill <span> is also a child
      // of the list, and counting it shifted the pill one tab left.
      const slot = list.querySelectorAll(":scope > li")[activeSlot] as
        | HTMLElement
        | undefined
      if (slot) setPill({ left: slot.offsetLeft, width: slot.offsetWidth })
    }
    measure()
    const raf = requestAnimationFrame(measure)
    const observer = new ResizeObserver(measure)
    observer.observe(list)
    window.addEventListener("resize", measure)
    return () => {
      cancelAnimationFrame(raf)
      observer.disconnect()
      window.removeEventListener("resize", measure)
    }
  }, [activeSlot, slotCount, lang])

  const tabClasses = (active: boolean) =>
    cn(
      "group relative z-10 flex min-w-0 flex-col items-center justify-center gap-1 rounded-[20px] px-1 py-1.5 transition-transform duration-200 active:scale-90 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
      active && "ghd-tab-on"
    )

  const labelClasses = (active: boolean) =>
    cn(
      "max-w-full truncate text-[11px] leading-tight font-bold transition-colors duration-300",
      active ? "text-white" : "text-[#cfc3f5]"
    )

  const renderTab = (tab: Tab) => (
    <li key={tab.key} className="min-w-0">
      <Link
        href={tab.href}
        onClick={() => setPendingKey(tab.key)}
        className={tabClasses(tab.active)}
        aria-current={tab.active ? "page" : undefined}
        prefetch={false}
      >
        <span
          className={cn(
            "grid h-9 w-9 place-items-center transition-all duration-300",
            tab.active
              ? "ghd-ic-on text-white drop-shadow-[0_4px_10px_rgba(232,121,249,0.8)]"
              : "text-[#cfc3f5] group-hover:text-white"
          )}
        >
          <tab.icon className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
        </span>
        <span className={labelClasses(tab.active)}>{tab.label}</span>
      </Link>
    </li>
  )

  const aiSlot = (
    <li key="ai" className="min-w-0">
      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event("gh-open-ai"))}
        className={cn(tabClasses(false), "w-full")}
        aria-label={lang === "bn" ? "AI সহকারী খুলুন" : "Open AI assistant"}
      >
        <span className="ghd-ai-fab">
          <Sparkles className="h-6 w-6" aria-hidden="true" />
        </span>
        <span className={labelClasses(false)}>AI</span>
      </button>
    </li>
  )

  const moreSlot = (
    <li key="more" className="min-w-0">
      <button
        type="button"
        onClick={onMore}
        className={cn(tabClasses(false), "w-full")}
        aria-label={t.nav.more}
      >
        <span className="grid h-9 w-9 place-items-center text-[#cfc3f5] transition-colors group-hover:text-white">
          <Grip className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
        </span>
        <span className={labelClasses(false)}>{t.nav.more}</span>
      </button>
    </li>
  )

  const slots =
    showAi && tabs.length > 0
      ? [
          ...tabs.slice(0, 2).map(renderTab),
          aiSlot,
          ...tabs.slice(2).map(renderTab),
          moreSlot,
        ]
      : [...tabs.map(renderTab), moreSlot]

  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 lg:hidden" aria-label={t.nav.dashAria}>
      <div className="ghd-bottombar mx-[11px] mb-[calc(env(safe-area-inset-bottom)+0.875rem)] rounded-[28px] px-2.5 py-2">
        <ul
          ref={listRef}
          className="relative grid"
          style={{ gridTemplateColumns: `repeat(${slotCount}, minmax(0, 1fr))` }}
          role="list"
        >
          {/* Sliding active pill — measured, springy, fades out on
              screens that have no bottom tab (customers, reports…). */}
          <span
            aria-hidden="true"
            className="ghd-navpill"
            style={
              pill
                ? { left: pill.left, width: pill.width, opacity: 1 }
                : { left: 0, width: 0, opacity: 0 }
            }
          />
          {slots}
        </ul>
      </div>
    </nav>
  )
}
