"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { signIn } from "@/lib/auth-client"
import { setPendingToast, useToast } from "@/components/toast"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AlertCircle, ArrowRight, Sparkles, Check } from "lucide-react"
import { CylinderLoader } from "@/components/cylinder-loader"
import { PasswordToggle } from "@/components/password-toggle"
import { useAuthLanguage } from "@/components/auth-language"

/** Basic email format check. */
const isValidEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)

/** Backend requires a minimum password length of 12. */
const isValidPassword = (value: string) => value.length >= 12

/**
 * Shared one-click demo account. This is a public demo login by design —
 * its hisab is example data, kept fully separate from any real dealer's.
 * If the account is not ready yet the sign-in fails and we say so honestly
 * (with a signup link) instead of faking a demo session.
 */
const DEMO_EMAIL = "demo@gashisab.app"
const DEMO_PASSWORD = "DemoGasHisab2026!"

/**
 * LoginForm - Client component handling email/password authentication.
 *
 * Two clear, big choices for the dealer: "আসল লগইন" (real login, the
 * email/password form) and "ডেমো দেখুন — ফ্রি" (one-click demo sign-in).
 *
 * Important: `touched` (field blur tracking) is deliberately separate from
 * the in-flight lock. Previously a single `submitted` flag was used for both;
 * clicking Sign in blurred the focused input first, set that flag, and the
 * submit handler bailed out before ever calling the API.
 */
export function LoginForm() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isDemoSubmitting, setIsDemoSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isDemoError, setIsDemoError] = useState(false)
  const [touched, setTouched] = useState({ email: false, password: false })
  const toast = useToast()
  const { t } = useAuthLanguage()
  const a = t.auth.login
  const busy = isSubmitting || isDemoSubmitting

  // Ref guard blocks rapid double submissions even before React re-renders.
  const submittingRef = useRef(false)

  // Pre-warm the backend on mount: the free Render server sleeps when idle
  // and its first response can take ~20s (or 429/502 while waking), which
  // made the one-click demo fail on phones. A quiet session ping starts the
  // wake-up while the dealer is still reading the page.
  useEffect(() => {
    fetch("/api/health", { credentials: "include" }).catch(() => {})
  }, [])

  const emailError = touched.email && !isValidEmail(email)
    ? a.emailError
    : null
  const passwordError = touched.password && !isValidPassword(password)
    ? a.passwordError
    : null

  /** Reset the in-flight state so the user can retry after a failure. */
  const allowRetry = () => {
    submittingRef.current = false
    setIsSubmitting(false)
    setIsDemoSubmitting(false)
  }

  /** Fail the attempt: persistent inline error + a transient error toast. */
  const fail = (message: string, demo = false) => {
    setError(message)
    setIsDemoError(demo)
    toast.error(message)
    allowRetry()
  }

  /** Shared success path: hard navigation so the dashboard layout reads the
   *  fresh session cookie; the welcome toast is queued for arrival. */
  const enterDashboard = (welcomeToast: string) => {
    setPendingToast("success", welcomeToast)
    window.location.assign("/dashboard")
    // Safety net: if navigation is blocked, don't leave the spinner stuck.
    window.setTimeout(allowRetry, 10000)
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()

    if (submittingRef.current || busy) return

    submittingRef.current = true
    setError(null)
    setIsDemoError(false)
    setTouched({ email: true, password: true })

    // Validate before sending. The user sees field-level errors from `touched`.
    if (!isValidEmail(email) || !isValidPassword(password)) {
      allowRetry()
      return
    }

    setIsSubmitting(true)

    try {
      const result = await signIn.email({
        email,
        password,
        callbackURL: "/dashboard",
        rememberMe,
      })

      if (result.error) {
        fail(a.invalidCredentials)
        return
      }

      // A successful response must contain data. Treat an empty success as a
      // failure instead of silently leaving the user on the login page.
      if (!result.data) {
        fail(a.incomplete)
        return
      }

      enterDashboard(a.welcomeToast)
    } catch {
      fail(a.connectionError)
    }
  }

  /** One-click demo: sign in with the shared demo account, no typing. */
  const handleDemo = async () => {
    if (submittingRef.current || busy) return

    submittingRef.current = true
    setError(null)
    setIsDemoError(false)
    setIsDemoSubmitting(true)

    // The free backend sleeps when idle. Old flow fired sign-in retries
    // into a cold server: each burned the auth rate limit (10/min) and
    // the demo died with an error. Now: poll /api/health until the
    // server is awake (up to ~90s, cylinder loading showing), THEN
    // sign in — at most 3 tries, waiting longer if rate-limited.
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
    for (let i = 0; i < 30; i++) {
      try {
        const res = await fetch("/api/health", {
          credentials: "include",
          signal: AbortSignal.timeout(8000),
        })
        if (res.ok) break
      } catch { /* still waking */ }
      await sleep(3000)
    }
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const result = await signIn.email({
          email: DEMO_EMAIL,
          password: DEMO_PASSWORD,
          callbackURL: "/dashboard",
        })
        if (!result.error && result.data) {
          enterDashboard(a.demoWelcomeToast)
          return
        }
        if (result.error?.status === 429) await sleep(20000)
        else await sleep(4000)
      } catch {
        await sleep(4000)
      }
    }

    fail(a.demoError, true)
  }

  const inputClass =
    "h-12 rounded-[14px] border-violet-500/25 bg-white/70 text-base focus-visible:ring-fuchsia-400/50 dark:border-white/15 dark:bg-[rgba(10,4,30,0.45)] dark:text-white dark:placeholder:text-violet-300/50"

  return (
    <div className="relative">
      <form onSubmit={handleSubmit} className="gh-stagger space-y-5" noValidate>
        {/* Server-side / unexpected errors are shown once, above the fields. */}
        {error && (
          <div
            id="login-error"
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive dark:border-rose-400/40 dark:bg-rose-500/10 dark:text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" />
            <span>
              {error}{" "}
              {isDemoError && (
                <Link
                  href="/signup"
                  className="font-bold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring"
                >
                  {a.createAccount}
                </Link>
              )}
            </span>
          </div>
        )}

        {/* Email field */}
        <div className="space-y-1.5">
          <Label htmlFor="email" className="text-[15px] font-semibold dark:text-violet-100">
            {a.email}
          </Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value)
              if (error) setError(null)
            }}
            onBlur={() => setTouched((current) => ({ ...current, email: true }))}
            disabled={busy}
            error={Boolean(emailError)}
            placeholder="you@example.com"
            aria-invalid={Boolean(emailError)}
            aria-describedby={emailError ? "email-error" : undefined}
            className={inputClass}
          />
          {emailError && (
            <p id="email-error" className="text-sm text-destructive dark:text-rose-300" role="alert">
              {emailError}
            </p>
          )}
        </div>

        {/* Password field */}
        <div className="space-y-1.5">
          <Label htmlFor="password" className="text-[15px] font-semibold dark:text-violet-100">
            {a.password}
          </Label>
          <div className="relative">
            <Input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value)
                if (error) setError(null)
              }}
              onBlur={() => setTouched((current) => ({ ...current, password: true }))}
              disabled={busy}
              error={Boolean(passwordError)}
              placeholder="••••••••••••"
              aria-invalid={Boolean(passwordError)}
              aria-describedby={passwordError ? "password-error" : undefined}
              className={`${inputClass} pr-12`}
            />
            <PasswordToggle
              show={showPassword}
              onToggle={() => setShowPassword((current) => !current)}
              showLabel={a.showPassword}
              hideLabel={a.hidePassword}
              disabled={busy}
            />
          </div>
          {passwordError && (
            <p id="password-error" className="text-sm text-destructive dark:text-rose-300" role="alert">
              {passwordError}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-3">
          <label className="flex cursor-pointer select-none items-center gap-2.5 text-sm font-bold">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              disabled={busy}
              className="peer sr-only"
            />
            <span aria-hidden="true" className={`flex size-6 items-center justify-center rounded-[7px] border-2 transition-all ${rememberMe ? "border-transparent bg-gradient-to-br from-[#2563eb] to-[#7c3aed] text-white shadow-[0_4px_14px_rgba(124,58,237,0.5)]" : "border-violet-500/40 bg-white/60 text-transparent dark:bg-white/10"}`}>
              <Check className="size-4" strokeWidth={3.5} />
            </span>
            {a.rememberMe}
          </label>
          <Link
            href="/forgot-password"
            className="text-sm font-semibold text-violet-700 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring dark:text-violet-300"
          >
            {a.forgot}
          </Link>
        </div>

        {/* আসল লগইন — the real login, big and unmistakable */}
        <Button
          type="submit"
          size="lg"
          disabled={busy}
          className="gh-shine h-14 w-full rounded-[15px] bg-gradient-to-r from-[#2563eb] via-[#7c3aed] to-[#e879f9] text-lg font-extrabold text-white shadow-[0_12px_32px_rgba(124,58,237,0.55)] transition-all duration-300 hover:-translate-y-0.5 hover:brightness-110 active:scale-[0.98]"
        >
          {isSubmitting ? (
            <>
              <CylinderLoader size={34} />
              {a.submitting}
            </>
          ) : (
            <>
              {a.submit}
              <ArrowRight aria-hidden="true" className="size-5" />
            </>
          )}
        </Button>
      </form>

      <div
        aria-hidden="true"
        className="my-5 flex items-center gap-3 text-[13px] text-muted-foreground dark:text-violet-300/80"
      >
        <span className="h-px flex-1 bg-violet-500/25 dark:bg-white/15" />
        {a.orDivider}
        <span className="h-px flex-1 bg-violet-500/25 dark:bg-white/15" />
      </div>

      {/* ডেমো দেখুন — ফ্রি: one click, no typing, separate demo hisab */}
      <Button
        type="button"
        size="lg"
        variant="outline"
        disabled={busy}
        onClick={handleDemo}
        className="gh-demo-btn gh-shine h-14 w-full rounded-[15px] text-lg font-extrabold text-emerald-800 transition-all duration-300 hover:-translate-y-0.5 active:scale-[0.98] dark:text-white"
      >
        {isDemoSubmitting ? (
          <>
            <CylinderLoader size={34} />
            {a.demoSubmitting}
          </>
        ) : (
          <>
            <Sparkles className="gh-demo-spark mr-1 size-5 text-emerald-600 dark:text-emerald-300" aria-hidden="true" />
            {a.demoSubmit.replace("👀 ", "")}
          </>
        )}
      </Button>

      <p className="mt-5 text-center text-[13.5px] leading-relaxed text-muted-foreground dark:text-violet-200/80">
        <strong className="text-emerald-600 dark:text-emerald-300">{t.auth.priceNote}</strong>
        <br />
        {a.demoNote}
      </p>

      <div className="mt-6 border-t border-dashed border-violet-500/25 pt-5 text-center dark:border-white/15">
        <p className="mb-3 text-sm text-muted-foreground dark:text-violet-200/80">{a.newHere}</p>
        <Link
          href="/signup"
          className="gh-signup-btn gh-shine mx-auto flex h-12 w-full max-w-[320px] items-center justify-center gap-2 rounded-[14px] border-2 border-emerald-500/60 bg-emerald-500/10 text-[16px] font-extrabold text-emerald-800 transition-all duration-300 hover:-translate-y-0.5 hover:bg-emerald-500/20 active:scale-[0.98] dark:text-emerald-200"
        >
          <Sparkles className="gh-demo-spark size-5 text-emerald-600 dark:text-emerald-300" aria-hidden="true" />
          {a.createAccount}
          <ArrowRight aria-hidden="true" className="size-5" />
        </Link>
      </div>
      {/* Gorgeous floating sparkles around the login card */}
      <span aria-hidden="true" className="gh-login-sparkles pointer-events-none absolute inset-0 -z-10 overflow-visible">
        <i /><i /><i /><i /><i /><i />
      </span>
    </div>
  )
}
