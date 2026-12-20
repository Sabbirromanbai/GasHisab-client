"use client"

import * as React from "react"

import { checkAdminAccess } from "@/lib/api"
import { useSession } from "@/lib/auth-client"

/**
 * Admin visibility probe for the dashboard chrome (sidebar).
 *
 * The platform admin (backend platformRole "super_admin") is the ONLY
 * account that should ever see admin navigation, and the only honest
 * way to know is to ask the backend: GET /api/admin/overview answers
 * 200 for the admin and 403 for everyone else.
 *
 * The verdict is cached PER USER in sessionStorage. The cache MUST be
 * keyed by the signed-in user's id: sessionStorage survives sign-out
 * and sign-in within the same tab, so an unkeyed "is admin" verdict
 * from the owner's session would leak the admin menu into a dealer's
 * session on the same device (the bug reported 2026-12-02). The
 * in-flight probe is keyed the same way. A transient failure (backend
 * down) is NOT cached: the entry simply stays hidden for this mount
 * and the probe can succeed on a later one.
 *
 * Returns false while probing or signed out — admin UI fades in only
 * on a confirmed 200 for the CURRENT user, never speculatively.
 */

const CACHE_KEY = "gh-admin-access"

interface CachedVerdict {
  userId: string
  isAdmin: boolean
}

let inflight: { userId: string; promise: Promise<boolean> } | null = null

function readCache(userId: string): boolean | null {
  try {
    const raw = window.sessionStorage.getItem(CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<CachedVerdict>
    if (parsed.userId !== userId || typeof parsed.isAdmin !== "boolean") {
      // Verdict belongs to a different account (or the pre-fix plain
      // "1"/"0" format) — never trust it for this user.
      return null
    }
    return parsed.isAdmin
  } catch {
    // Storage unavailable or corrupt — probe again.
    return null
  }
}

function writeCache(userId: string, isAdmin: boolean) {
  try {
    const verdict: CachedVerdict = { userId, isAdmin }
    window.sessionStorage.setItem(CACHE_KEY, JSON.stringify(verdict))
  } catch {
    // Caching is a nicety; the in-flight promise still dedupes.
  }
}

function probeAdmin(userId: string): Promise<boolean> {
  if (!inflight || inflight.userId !== userId) {
    const promise = checkAdminAccess().then((result) => {
      if (inflight?.promise === promise) inflight = null
      if (result === "unknown") {
        // Not a verdict — let the next mount try again.
        return false
      }
      const isAdmin = result === "admin"
      writeCache(userId, isAdmin)
      return isAdmin
    })
    inflight = { userId, promise }
  }
  return inflight.promise
}

export function useAdminAccess(): boolean {
  const { data: session } = useSession()
  const userId = session?.user?.id ?? null
  const [isAdmin, setIsAdmin] = React.useState(false)

  React.useEffect(() => {
    if (!userId) {
      setIsAdmin(false)
      return
    }
    const cached = readCache(userId)
    if (cached !== null) {
      setIsAdmin(cached)
      return
    }
    let cancelled = false
    probeAdmin(userId).then((value) => {
      if (!cancelled) setIsAdmin(value)
    })
    return () => {
      cancelled = true
    }
  }, [userId])

  return isAdmin
}
