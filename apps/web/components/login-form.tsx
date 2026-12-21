"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { signIn } from "@/lib/auth-client"
import { setPendingToast, useToast } from "@/components/toast"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Eye, EyeOff, Loader2, AlertCircle, ArrowRight } from "lucide-react"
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
    fetch("/api/auth/get-session", { credentials: "include" }).catch(() => {})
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

    // The free backend sleeps when idle: while waking it can answer
    // 429/502 or time out, so retry a few times with backoff instead of
    // failing the demo on the first cold response. The spinner label
    // ("ডেমো খুলছে…") stays up the whole time.
    const delays = [0, 3000, 6000, 10000, 15000]
    for (const delay of delays) {
      if (delay) await new Promise((resolve) => setTimeout(resolve, delay))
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
      } catch {
        // Cold-start network failure — fall through to the next retry.
      }
    }

    fail(a.demoError, true)
  }

  const inputClass =
    "h-12 rounded-[14px] border-violet-500/25 bg-white/70 text-base focus-visible:ring-fuchsia-400/50 dark:border-white/15 dark:bg-[rgba(10,4,30,0.45)] dark:text-white dark:placeholder:text-violet-300/50"

  return (
    <div>
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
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
            <button
              type="button"
              className="absolute top-1/2 right-2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-all duration-300 hover:scale-110 hover:bg-violet-500/10 hover:text-violet-600 active:scale-90 focus-visible:outline-2 focus-visible:outline-violet-500 dark:text-violet-300 dark:hover:text-white"
              onClick={() => setShowPassword((current) => !current)}
              aria-label={showPassword ? a.hidePassword : a.showPassword}
              aria-pressed={showPassword}
              disabled={busy}
            >
              {/* Animated eye: the two icons cross-fade, rotate and scale. */}
              <span className="relative block size-5" aria-hidden="true">
                <Eye
                  className={`absolute inset-0 size-5 transition-all duration-300 ${
                    showPassword ? "scale-50 rotate-90 opacity-0" : "scale-100 rotate-0 opacity-100"
                  }`}
                />
                <EyeOff
                  className={`absolute inset-0 size-5 transition-all duration-300 ${
                    showPassword ? "scale-100 rotate-0 opacity-100" : "scale-50 -rotate-90 opacity-0"
                  }`}
                />
              </span>
            </button>
          </div>
          {passwordError && (
            <p id="password-error" className="text-sm text-destructive dark:text-rose-300" role="alert">
              {passwordError}
            </p>
          )}
        </div>

        <div className="text-right">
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
          className="h-14 w-full rounded-[15px] bg-gradient-to-r from-[#2563eb] via-[#7c3aed] to-[#e879f9] text-lg font-extrabold text-white shadow-[0_12px_32px_rgba(124,58,237,0.55)] transition-all duration-300 hover:brightness-110 active:scale-[0.98]"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="mr-2 h-5 w-5 animate-spin" aria-hidden="true" />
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
        className="h-14 w-full rounded-[15px] border-[1.5px] border-emerald-500/70 bg-emerald-400/15 text-lg font-extrabold text-emerald-700 shadow-[0_0_24px_rgba(16,185,129,0.35)] transition-all duration-300 hover:bg-emerald-400/25 hover:text-emerald-800 active:scale-[0.98] dark:border-emerald-400/75 dark:text-white dark:hover:bg-emerald-400/25 dark:hover:text-white"
      >
        {isDemoSubmitting ? (
          <>
            <Loader2 className="mr-2 h-5 w-5 animate-spin" aria-hidden="true" />
            {a.demoSubmitting}
          </>
        ) : (
          a.demoSubmit
        )}
      </Button>

      <p className="mt-5 text-center text-[13.5px] leading-relaxed text-muted-foreground dark:text-violet-200/80">
        <strong className="text-emerald-600 dark:text-emerald-300">{t.auth.priceNote}</strong>
        <br />
        {a.demoNote}
      </p>

      <div className="mt-6 border-t border-dashed border-violet-500/25 pt-5 text-center text-sm text-muted-foreground dark:border-white/15 dark:text-violet-200/80">
        {a.newHere}{" "}
        <Link
          href="/signup"
          className="font-bold text-violet-700 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring dark:text-emerald-300"
        >
          {a.createAccount}
        </Link>
      </div>
    </div>
  )
}
