"use client"

import { useRef, useState } from "react"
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
 * LoginForm - Client component handling email/password authentication.
 *
 * Important: `touched` (field blur tracking) is deliberately separate from
 * the in-flight lock. Previously a single `submitted` flag was used for both;
 * clicking Sign in blurred the focused input first, set that flag, and the
 * submit handler bailed out before ever calling the API.
 *
 * Presentation: rendered inside AuthShell (brand panel + paper form side);
 * the form itself is a plain, warm card — no behaviour changed by the restyle.
 */
export function LoginForm() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [touched, setTouched] = useState({ email: false, password: false })
  const toast = useToast()
  const { t } = useAuthLanguage()
  const a = t.auth.login

  // Ref guard blocks rapid double submissions even before React re-renders.
  const submittingRef = useRef(false)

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
  }

  /** Fail the attempt: persistent inline error + a transient error toast. */
  const fail = (message: string) => {
    setError(message)
    toast.error(message)
    allowRetry()
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()

    if (submittingRef.current || isSubmitting) return

    submittingRef.current = true
    setError(null)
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

      // Hard navigation forces a fresh server round-trip so the protected
      // dashboard layout reads the session cookie we just received. The
      // welcome toast is queued for the dashboard to show on arrival —
      // a toast fired here would be unmounted by the navigation.
      setPendingToast("success", a.welcomeToast)
      window.location.assign("/dashboard")

      // Safety net: if navigation is blocked, don't leave the spinner stuck.
      window.setTimeout(allowRetry, 10000)
    } catch {
      fail(a.connectionError)
    }
  }

  return (
    <div className="rounded-3xl border border-border bg-card p-6 shadow-xl shadow-[#0c3527]/5 sm:p-8 dark:shadow-none">
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {/* Server-side / unexpected errors are shown once, above the fields. */}
        {error && (
          <div
            id="login-error"
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {/* Email field */}
        <div className="space-y-1.5">
          <Label htmlFor="email">{a.email}</Label>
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
            disabled={isSubmitting}
            error={Boolean(emailError)}
            placeholder="you@example.com"
            aria-invalid={Boolean(emailError)}
            aria-describedby={emailError ? "email-error" : undefined}
            className="h-11"
          />
          {emailError && (
            <p id="email-error" className="text-sm text-destructive" role="alert">
              {emailError}
            </p>
          )}
        </div>

        {/* Password field */}
        <div className="space-y-1.5">
          <Label htmlFor="password">{a.password}</Label>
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
              disabled={isSubmitting}
              error={Boolean(passwordError)}
              placeholder="••••••••••••"
              aria-invalid={Boolean(passwordError)}
              aria-describedby={passwordError ? "password-error" : undefined}
              className="h-11 pr-11"
            />
            <button
              type="button"
              className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
              onClick={() => setShowPassword((current) => !current)}
              aria-label={showPassword ? a.hidePassword : a.showPassword}
              aria-pressed={showPassword}
              disabled={isSubmitting}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {passwordError && (
            <p id="password-error" className="text-sm text-destructive" role="alert">
              {passwordError}
            </p>
          )}
        </div>

        <div className="text-right">
          <Link
            href="/forgot-password"
            className="text-sm font-semibold text-[#175c3a] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring dark:text-green-400"
          >
            {a.forgot}
          </Link>
        </div>

        <Button
          type="submit"
          size="lg"
          disabled={isSubmitting}
          className="h-12 w-full bg-[#175c3a] text-base font-semibold text-white shadow-lg shadow-[#175c3a]/25 hover:bg-[#12492e] dark:bg-green-700 dark:shadow-green-500/10 dark:hover:bg-green-600"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
              {a.submitting}
            </>
          ) : (
            <>
              {a.submit}
              <ArrowRight aria-hidden="true" />
            </>
          )}
        </Button>
      </form>

      <div className="mt-7 border-t border-dashed border-border pt-5 text-center text-sm text-muted-foreground">
        {a.newHere}{" "}
        <Link
          href="/signup"
          className="font-semibold text-[#175c3a] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring dark:text-green-400"
        >
          {a.createAccount}
        </Link>
      </div>
    </div>
  )
}
