import { cookies } from "next/headers"
import { redirect } from "next/navigation"

export const dynamic = "force-dynamic"

/**
 * Server-side admin guard: the backend re-checks platformRole on every
 * admin API call anyway, but non-admins should not even receive the
 * admin UI shell. Explicit 401/403 from the backend redirects to the
 * dealer dashboard; a network error (Render cold start) fails open to
 * the shell only — data stays backend-protected — so the owner is
 * never locked out by a sleeping free-tier server.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const cookieHeader = (await cookies()).toString()
  const backend = (process.env.NEXT_PUBLIC_AUTH_URL || "http://localhost:3001").replace(/\/+$/, "")
  let denied = false
  try {
    const response = await fetch(`${backend}/api/admin/overview`, {
      headers: { cookie: cookieHeader, accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    })
    denied = response.status === 401 || response.status === 403
  } catch {
    denied = false
  }
  if (denied) redirect("/dashboard")
  return <>{children}</>
}
