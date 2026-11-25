'use client'

import { createAuthClient } from 'better-auth/react'

/**
 * Resolve an absolute base URL for Better Auth.
 * Better Auth validates the URL with `new URL()`, so a relative path like
 * `/api/auth` throws "Invalid base URL". We must always pass an absolute URL.
 *
 * Browser: <current origin>/api/auth  -> same-origin proxy route
 * Server : <NEXT_PUBLIC_AUTH_URL>/api/auth -> backend directly
 */
function resolveBaseURL(): string {
  if (typeof window !== 'undefined') {
    return `${window.location.origin}/api/auth`
  }

  const backend = (process.env.NEXT_PUBLIC_AUTH_URL || 'http://localhost:3001').replace(/\/+$/, '')
  return `${backend}/api/auth`
}

export const authClient = createAuthClient({
  baseURL: resolveBaseURL(),
  // Better Auth's default fetch plugin navigates via `window.location.href`.
  // We handle the redirect explicitly in LoginForm so failures, loading state,
  // and the target URL are deterministic and observable.
  disableDefaultFetchPlugins: true,
})

export const { useSession, signIn, signOut } = authClient
