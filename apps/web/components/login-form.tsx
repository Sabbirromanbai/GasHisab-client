"use client"

import { useRef, useState } from "react"
import { signIn } from "@/lib/auth-client"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card"
import { Eye, EyeOff, Loader2, AlertCircle } from "lucide-react"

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
 */
export function LoginForm() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [touched, setTouched] = useState({ email: false, password: false })

  // Ref guard blocks rapid double submissions even before React re-renders.
  const submittingRef = useRef(false)

  const emailError = touched.email && !isValidEmail(email)
    ? "Please enter a valid email address"
    : null
  const passwordError = touched.password && !isValidPassword(password)
    ? "Password must be at least 12 characters"
    : null

  /** Reset the in-flight state so the user can retry after a failure. */
  const allowRetry = () => {
    submittingRef.current = false
    setIsSubmitting(false)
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
        setError(result.error.message || "Invalid email or password. Please try again.")
        allowRetry()
        return
      }

      // A successful response must contain data. Treat an empty success as a
      // failure instead of silently leaving the user on the login page.
      if (!result.data) {
        setError("Sign in did not complete. Please try again.")
        allowRetry()
        return
      }

      // Hard navigation forces a fresh server round-trip so the protected
      // dashboard layout reads the session cookie we just received.
      window.location.assign("/dashboard")

      // Safety net: if navigation is blocked, don't leave the spinner stuck.
      window.setTimeout(allowRetry, 10000)
    } catch {
      setError("Unable to sign in right now. Please check your connection and try again.")
      allowRetry()
    }
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="text-center">
        <CardTitle className="text-2xl">Welcome back</CardTitle>
        <CardDescription>Sign in to your GasHisab account</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {/* Server-side / unexpected errors are shown once, above the fields. */}
          {error && (
            <div
              id="login-error"
              role="alert"
              className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {/* Email field */}
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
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
            />
            {emailError && (
              <p id="email-error" className="text-sm text-destructive" role="alert">
                {emailError}
              </p>
            )}
          </div>

          {/* Password field */}
          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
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
              />
              <button
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
                onClick={() => setShowPassword((current) => !current)}
                aria-label={showPassword ? "Hide password" : "Show password"}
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

          <Button type="submit" className="w-full" size="lg" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                Signing in...
              </>
            ) : (
              "Sign in"
            )}
          </Button>
        </form>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          Don&apos;t have access? Contact your administrator.
        </p>
      </CardContent>
    </Card>
  )
}
