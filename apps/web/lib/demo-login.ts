import { signIn, authClient } from "@/lib/auth-client"

/**
 * Shared one-click demo sign-in — used by the login page AND the homepage
 * hero demo button, so both behave identically: click → straight into the
 * demo dashboard, no login page in between.
 *
 * This is a public demo account by design; its hisab is example data, kept
 * fully separate from any real dealer's.
 */
const DEMO_EMAIL = "demo@gashisab.app"
const DEMO_PASSWORD = "DemoGasHisab2026!"

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * Pre-warm the backend: the free Render server sleeps when idle and its
 * first response can take ~20s (or 429/502 while waking), which made the
 * one-click demo fail on phones. A quiet health ping starts the wake-up
 * while the dealer is still reading the page.
 */
export function prewarmBackend() {
  fetch("/api/health", { credentials: "include" }).catch(() => {})
}

/**
 * Wake the backend, then sign in to the demo account.
 * Returns true on success (caller navigates to /dashboard), false if the
 * demo could not be opened after retries (caller shows an honest error).
 *
 * Old flow fired sign-in retries into a cold server: each burned the auth
 * rate limit and the demo died with an error. Now: poll /api/health until
 * the server is awake (up to ~90s), THEN sign in — at most 3 tries,
 * waiting longer if rate-limited.
 */
export async function signInToDemo(): Promise<boolean> {
  for (let i = 0; i < 30; i++) {
    try {
      const res = await fetch("/api/health", {
        credentials: "include",
        signal: AbortSignal.timeout(8000),
      })
      if (res.ok) break
    } catch {
      /* still waking */
    }
    await sleep(3000)
  }
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const result = await signIn.email({
        email: DEMO_EMAIL,
        password: DEMO_PASSWORD,
        callbackURL: "/dashboard",
      })
      if (!result.error && result.data) return true
      // Self-heal (2026-12-22 outage): the demo user row was missing from
      // the DB, so sign-in 401'd forever. If that ever happens again,
      // recreate the demo account + its business once, then sign in.
      if (result.error?.status === 401 && attempt === 0) {
        const up = await authClient.signUp.email({
          email: DEMO_EMAIL,
          password: DEMO_PASSWORD,
          name: "Demo Dealer",
        })
        if (!up.error) {
          await fetch("/api/businesses", {
            method: "POST",
            credentials: "include",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              name: "Demo Gas Agency",
              contact: { phone: "01608941748" },
            }),
          }).catch(() => {})
          return true
        }
      }
      if (result.error?.status === 429) await sleep(20000)
      else await sleep(4000)
    } catch {
      await sleep(4000)
    }
  }
  return false
}
