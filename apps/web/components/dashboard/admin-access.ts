"use client"

import * as React from "react"

import { checkAdminAccess } from "@/lib/api"

/**
 * Admin visibility probe for the dashboard chrome (sidebar).
 *
 * The platform admin (backend platformRole "super_admin") is the ONLY
 * account that should ever see admin navigation, and the only honest
 * way to know is to ask the backend: GET /api/admin/overview answers
 * 200 for the admin and 403 for everyone else. The probe runs at most
 * once per browser session — the definitive result (admin / denied)
 * is cached in sessionStorage, and concurrent mounts share one
 * in-flight request. A transient failure (backend down, admin routes
 * not deployed yet) is NOT cached: the entry simply stays hidden for
 * this mount and the probe can succeed on a later one.
 *
 * Returns false while probing — admin UI fades in only on a confirmed
 * 200, never speculatively.
 */

const CACHE_KEY = "gh-admin-access"

let inflight: Promise<boolean> | null = null

function readCache(): boolean | null {
  try {
    const value = window.sessionStorage.getItem(CACHE_KEY)
    if (value === "1") return true
    if (value === "0") return false
  } catch {
    // Storage unavailable — probe again.
  }
  return null
}

function probeAdmin(): Promise<boolean> {
  if (!inflight) {
    inflight = checkAdminAccess().then((result) => {
      if (result === "unknown") {
        // Not a verdict — let the next mount try again.
        inflight = null
        return false
      }
      const isAdmin = result === "admin"
      try {
        window.sessionStorage.setItem(CACHE_KEY, isAdmin ? "1" : "0")
      } catch {
        // Caching is a nicety; the in-flight promise still dedupes.
      }
      return isAdmin
    })
  }
  return inflight
}

export function useAdminAccess(): boolean {
  const [isAdmin, setIsAdmin] = React.useState(false)

  React.useEffect(() => {
    const cached = readCache()
    if (cached !== null) {
      setIsAdmin(cached)
      return
    }
    let cancelled = false
    probeAdmin().then((value) => {
      if (!cancelled) setIsAdmin(value)
    })
    return () => {
      cancelled = true
    }
  }, [])

  return isAdmin
}
