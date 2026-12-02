"use client"

import { useRef, useState } from "react"
import Link from "next/link"
import { authClient } from "@/lib/auth-client"
import { createBusiness } from "@/lib/api"
import { setPendingToast, useToast } from "@/components/toast"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Eye, EyeOff, Loader2, AlertCircle, ArrowRight } from "lucide-react"

/** Basic email format check — same rule as the login form. */
const isValidEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)

/** Bangladeshi mobile: 01 followed by 3–9 and 8 more digits (+880 tolerated). */
const isValidMobile = (value: string) => {
  const normalized = value.replace(/[\s-]/g, "").replace(/^\+?880/, "0")
  return /^01[3-9]\d{8}$/.test(normalized)
}

/** Backend requires a minimum password length of 12 (max 128). */
const isValidPassword = (value: string) => value.length >= 12 && value.length <= 128

type FieldKey = "businessName" | "ownerName" | "email" | "mobile" | "password" | "confirmPassword"

const EMPTY_TOUCHED: Record<FieldKey, boolean> = {
  businessName: false,
  ownerName: false,
  email: false,
  mobile: false,
  password: false,
  confirmPassword: false,
}

/**
 * SignupForm — creates a dealer account with Better Auth email+password
 * (the same auth flow as login: `authClient.signUp.email`, name = owner).
 * The GasHisab sign-up design also captures the business name and the owner's
 * mobile: on success (Better Auth auto-signs-in), the business is created
 * through the tenant API with the mobile as its contact phone, which also
 * creates the owner membership the dashboard needs. Business creation is
 * best-effort — the account exists either way, and if it did not happen
 * here, the dashboard's no-business gate collects the same name + phone
 * and finishes the setup there.
 */
export function SignupForm() {
  const [values, setValues] = useState<Record<FieldKey, string>>({
    businessName: "",
    ownerName: "",
    email: "",
    mobile: "",
    password: "",
    confirmPassword: "",
  })
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [touched, setTouched] = useState(EMPTY_TOUCHED)
  const submittingRef = useRef(false)
  const toast = useToast()

  const errors: Partial<Record<FieldKey, string>> = {}
  if (touched.businessName && values.businessName.trim().length < 2)
    errors.businessName = "Please enter your business or shop name"
  if (touched.ownerName && values.ownerName.trim().length < 2)
    errors.ownerName = "Please enter your full name"
  if (touched.email && !isValidEmail(values.email))
    errors.email = "Please enter a valid email address"
  if (touched.mobile && !isValidMobile(values.mobile))
    errors.mobile = "Enter a valid mobile number, e.g. 01XXXXXXXXX"
  if (touched.password && !isValidPassword(values.password))
    errors.password = "Password must be 12–128 characters"
  if (touched.confirmPassword && values.confirmPassword !== values.password)
    errors.confirmPassword = "Passwords do not match"

  const setField = (key: FieldKey) => (event: React.ChangeEvent<HTMLInputElement>) => {
    setValues((current) => ({ ...current, [key]: event.target.value }))
    if (error) setError(null)
  }
  const blurField = (key: FieldKey) => () =>
    setTouched((current) => ({ ...current, [key]: true }))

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
    setTouched({
      businessName: true,
      ownerName: true,
      email: true,
      mobile: true,
      password: true,
      confirmPassword: true,
    })

    const valid =
      values.businessName.trim().length >= 2 &&
      values.ownerName.trim().length >= 2 &&
      isValidEmail(values.email) &&
      isValidMobile(values.mobile) &&
      isValidPassword(values.password) &&
      values.confirmPassword === values.password
    if (!valid) {
      allowRetry()
      return
    }

    setIsSubmitting(true)
    try {
      const result = await authClient.signUp.email({
        email: values.email.trim(),
        password: values.password,
        name: values.ownerName.trim(),
        callbackURL: "/dashboard",
      })

      if (result.error) {
        // Retry after an interrupted sign-up: the account was already
        // created, so Better Auth refuses the email. That is NOT a dead
        // end — signing in lands on the dashboard, whose no-business
        // gate finishes the setup. Say so instead of echoing the raw
        // "already exists" error.
        const errorCode = (result.error as { code?: string }).code ?? ""
        const errorMessage = result.error.message ?? ""
        if (
          errorCode.includes("ALREADY_EXISTS") ||
          errorMessage.toLowerCase().includes("already exists")
        ) {
          fail(
            "This email already has a GasHisab account. Sign in below to finish setting up your business."
          )
          return
        }
        fail(errorMessage || "Sign up did not complete. Please try again.")
        return
      }
      if (!result.data) {
        fail("Sign up did not complete. Please try again.")
        return
      }

      // Best-effort: create the business + owner membership while the fresh
      // session is active. Failure here must not strand a created account —
      // the user can finish setup after signing in.
      try {
        await createBusiness({
          name: values.businessName.trim(),
          contact: { phone: values.mobile.trim(), email: values.email.trim().toLowerCase() },
        })
      } catch {
        // Account created; business setup can be completed from the dashboard.
      }

      // Hard navigation: the protected dashboard layout re-checks the session
      // server-side and bounces to /login if sign-up did not start a session.
      // The welcome toast is queued for the dashboard to show on arrival —
      // a toast fired here would be unmounted by the navigation.
      setPendingToast("success", "Account created — welcome to GasHisab!")
      window.location.assign("/dashboard")
      window.setTimeout(allowRetry, 10000)
    } catch {
      fail("Unable to sign up right now. Please check your connection and try again.")
    }
  }

  const fieldClass = "h-11"

  return (
    <div className="rounded-3xl border border-border bg-card p-6 shadow-xl shadow-[#0c3527]/5 sm:p-8 dark:shadow-none">
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="businessName">Business / shop name</Label>
          <Input
            id="businessName"
            name="businessName"
            type="text"
            autoComplete="organization"
            value={values.businessName}
            onChange={setField("businessName")}
            onBlur={blurField("businessName")}
            disabled={isSubmitting}
            error={Boolean(errors.businessName)}
            placeholder="e.g. Rahman Gas House"
            aria-invalid={Boolean(errors.businessName)}
            aria-describedby={errors.businessName ? "businessName-error" : undefined}
            className={fieldClass}
          />
          {errors.businessName && (
            <p id="businessName-error" className="text-sm text-destructive" role="alert">{errors.businessName}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="ownerName">Your full name</Label>
          <Input
            id="ownerName"
            name="ownerName"
            type="text"
            autoComplete="name"
            value={values.ownerName}
            onChange={setField("ownerName")}
            onBlur={blurField("ownerName")}
            disabled={isSubmitting}
            error={Boolean(errors.ownerName)}
            placeholder="e.g. Md. Rahman Uddin"
            aria-invalid={Boolean(errors.ownerName)}
            aria-describedby={errors.ownerName ? "ownerName-error" : undefined}
            className={fieldClass}
          />
          {errors.ownerName && (
            <p id="ownerName-error" className="text-sm text-destructive" role="alert">{errors.ownerName}</p>
          )}
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              value={values.email}
              onChange={setField("email")}
              onBlur={blurField("email")}
              disabled={isSubmitting}
              error={Boolean(errors.email)}
              placeholder="you@example.com"
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "email-error" : undefined}
              className={fieldClass}
            />
            {errors.email && (
              <p id="email-error" className="text-sm text-destructive" role="alert">{errors.email}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="mobile">Mobile number</Label>
            <Input
              id="mobile"
              name="mobile"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              value={values.mobile}
              onChange={setField("mobile")}
              onBlur={blurField("mobile")}
              disabled={isSubmitting}
              error={Boolean(errors.mobile)}
              placeholder="01XXXXXXXXX"
              aria-invalid={Boolean(errors.mobile)}
              aria-describedby={errors.mobile ? "mobile-error" : undefined}
              className={fieldClass}
            />
            {errors.mobile && (
              <p id="mobile-error" className="text-sm text-destructive" role="alert">{errors.mobile}</p>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={values.password}
              onChange={setField("password")}
              onBlur={blurField("password")}
              disabled={isSubmitting}
              error={Boolean(errors.password)}
              placeholder="At least 12 characters"
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? "password-error" : "password-hint"}
              className={`${fieldClass} pr-11`}
            />
            <button
              type="button"
              className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
              onClick={() => setShowPassword((current) => !current)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              disabled={isSubmitting}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password ? (
            <p id="password-error" className="text-sm text-destructive" role="alert">{errors.password}</p>
          ) : (
            <p id="password-hint" className="text-xs text-muted-foreground">
              Use 12 characters or more — you will type this every day.
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="confirmPassword">Confirm password</Label>
          <div className="relative">
            <Input
              id="confirmPassword"
              name="confirmPassword"
              type={showConfirm ? "text" : "password"}
              autoComplete="new-password"
              value={values.confirmPassword}
              onChange={setField("confirmPassword")}
              onBlur={blurField("confirmPassword")}
              disabled={isSubmitting}
              error={Boolean(errors.confirmPassword)}
              placeholder="Type the same password again"
              aria-invalid={Boolean(errors.confirmPassword)}
              aria-describedby={errors.confirmPassword ? "confirmPassword-error" : undefined}
              className={`${fieldClass} pr-11`}
            />
            <button
              type="button"
              className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
              onClick={() => setShowConfirm((current) => !current)}
              aria-label={showConfirm ? "Hide confirm password" : "Show confirm password"}
              aria-pressed={showConfirm}
              disabled={isSubmitting}
            >
              {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.confirmPassword && (
            <p id="confirmPassword-error" className="text-sm text-destructive" role="alert">{errors.confirmPassword}</p>
          )}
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
              Creating your account...
            </>
          ) : (
            <>
              Create account
              <ArrowRight aria-hidden="true" />
            </>
          )}
        </Button>

        <p className="text-center text-xs leading-relaxed text-muted-foreground">
          Your selling prices stay yours — GasHisab never sets or changes them.
        </p>
      </form>

      <div className="mt-7 border-t border-dashed border-border pt-5 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-semibold text-[#175c3a] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring dark:text-green-400"
        >
          Sign in
        </Link>
      </div>
    </div>
  )
}
