import { cookies } from 'next/headers'

/**
 * Server-side session retrieval for Server Components.
 *
 * Reads the browser's cookies (set by the same-origin auth proxy) and asks the
 * backend to validate them. Calling the backend directly from the server keeps
 * host-only cookies intact and avoids trusting an incoming Host header.
 * `cache: 'no-store'` guarantees a fresh session on every request.
 */
export async function getServerSession(): Promise<{ user: unknown; session: unknown } | null> {
  const cookieStore = await cookies()
  const cookieHeader = cookieStore.toString()

  const backend = (process.env.NEXT_PUBLIC_AUTH_URL || 'http://localhost:3001').replace(/\/+$/, '')
  const sessionUrl = `${backend}/api/auth/get-session`

  try {
    const response = await fetch(sessionUrl, {
      method: 'GET',
      headers: {
        cookie: cookieHeader,
        accept: 'application/json',
      },
      cache: 'no-store',
    })

    if (!response.ok) return null

    const data = await response.json()
    // Better Auth returns { user, session } when authenticated, null otherwise.
    return data?.session ? { user: data.user, session: data.session } : null
  } catch {
    // Network or parsing error — treat as unauthenticated.
    return null
  }
}
