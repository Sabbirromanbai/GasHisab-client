"use client"

import * as React from "react"

import { fetchBusinesses, type BusinessRole, type BusinessSummary } from "@/lib/api"

/**
 * Who am I in this business? — the one place the dashboard learns the
 * caller's role.
 *
 * GET /api/businesses carries the caller's `role` per business. The
 * tenant every module call reads is the FIRST active business (the
 * same rule lib/api.ts uses for X-Business-Id), so the role that
 * matters is that business's role. The layout mounts this provider
 * once; the sidebar, bottom nav, topbar, route guard and module
 * pages all read it from here instead of fetching businesses again.
 *
 * Rules that keep the owner flow untouched:
 *  - `isStaff` is true ONLY on an explicit role "staff". A missing or
 *    unknown role (older backend) reads as "not staff", so the owner
 *    dashboard renders exactly as before.
 *  - A FAILED fetch never locks anyone out: status becomes "error",
 *    isStaff stays false and the app renders as it always did (the
 *    same "never lock on a guess" rule as the subscription check).
 *  - `businesses` is null while loading and after a failure, so the
 *    layout's no-business gate can tell "known empty" (onboarding)
 *    apart from "not known yet" (render the app). A staff member HAS
 *    a business — his membership — so he never sees onboarding.
 */

export interface BusinessRoleState {
  status: "loading" | "ready" | "error"
  /** All businesses the caller belongs to; null = not known (yet). */
  businesses: BusinessSummary[] | null
  /** The current tenant: the first active business, if any. */
  business: BusinessSummary | null
  role: BusinessRole | null
  isStaff: boolean
  isOwner: boolean
}

const BusinessRoleContext = React.createContext<BusinessRoleState>({
  status: "loading",
  businesses: null,
  business: null,
  role: null,
  isStaff: false,
  isOwner: false,
})

export function useBusinessRole(): BusinessRoleState {
  return React.useContext(BusinessRoleContext)
}

/**
 * The only dashboard routes a staff member may open: today's hisab,
 * sales, customers and the read-only stock view. Everything else
 * (purchases, refill, products, expenses, reports, alerts, billing,
 * settings, admin) redirects to the staff home.
 */
const STAFF_ALLOWED_ROUTES = [
  "/dashboard",
  "/dashboard/sales",
  "/dashboard/customers",
  "/dashboard/stock",
  "/dashboard/van",
]

export function isStaffAllowedRoute(pathname: string): boolean {
  return STAFF_ALLOWED_ROUTES.some((route) =>
    // "/dashboard" itself is exact-only — as a prefix it would match
    // every child route and let staff everywhere.
    route === "/dashboard"
      ? pathname === route
      : pathname === route || pathname.startsWith(route + "/")
  )
}

export function BusinessRoleProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<BusinessRoleState>({
    status: "loading",
    businesses: null,
    business: null,
    role: null,
    isStaff: false,
    isOwner: false,
  })

  React.useEffect(() => {
    const controller = new AbortController()
    fetchBusinesses(controller.signal)
      .then((businesses) => {
        if (controller.signal.aborted) return
        const business = businesses[0] ?? null
        const role = business?.role ?? null
        setState({
          status: "ready",
          businesses,
          business,
          role,
          isStaff: role === "staff",
          isOwner: role === "owner",
        })
      })
      .catch(() => {
        if (controller.signal.aborted) return
        // Never lock on a guess — render the normal dashboard.
        setState({
          status: "error",
          businesses: null,
          business: null,
          role: null,
          isStaff: false,
          isOwner: false,
        })
      })
    return () => controller.abort()
  }, [])

  return <BusinessRoleContext.Provider value={state}>{children}</BusinessRoleContext.Provider>
}
