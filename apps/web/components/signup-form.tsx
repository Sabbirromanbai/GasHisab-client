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
import { useAuthLanguage } from "@/components/auth-language"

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
  const { t } = useAuthLanguage()
  const a = t.auth.signup

  const errors: Partial<Record<FieldKey, string>> = {}
  if (touched.businessName && values.businessName.trim().length < 2)
    errors.businessName = a.errors.businessName
  if (touched.ownerName && values.ownerName.trim().length < 2)
    errors.ownerName = a.errors.ownerName
  if (touched.email && !isValidEmail(values.email))
    errors.email = a.errors.email
  if (touched.mobile && !isValidMobile(values.mobile))
    errors.mobile = a.errors.mobile
  if (touched.password && !isValidPassword(values.password))
    errors.password = a.errors.password
  if (touched.confirmPassword && values.confirmPassword !== values.password)
    errors.confirmPassword = a.errors.confirmMismatch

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
          fail(a.alreadyExists)
          return
        }
        fail(a.incomplete)
        return
      }
      if (!result.data) {
        fail(a.incomplete)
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
      setPendingToast("success", a.welcomeToast)
      window.location.assign("/dashboard")
      window.setTimeout(allowRetry, 10000)
    } catch {
      fail(a.errors.failed)
    }
  }

  const fieldClass =
    "h-12 rounded-[14px] border-violet-500/25 bg-white/70 text-base focus-visible:ring-fuchsia-400/50 dark:border-white/15 dark:bg-[rgba(10,4,30,0.45)] dark:text-white dark:placeholder:text-violet-300/50"

  return (
    <div>
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive dark:border-rose-400/40 dark:bg-rose-500/10 dark:text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="businessName" className="text-[15px] font-semibold dark:text-violet-100">{a.businessName}</Label>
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
            <p id="businessName-error" className="text-sm text-destructive dark:text-rose-300" role="alert">{errors.businessName}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="ownerName" className="text-[15px] font-semibold dark:text-violet-100">{a.ownerName}</Label>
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
            <p id="ownerName-error" className="text-sm text-destructive dark:text-rose-300" role="alert">{errors.ownerName}</p>
          )}
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="email" className="text-[15px] font-semibold dark:text-violet-100">{a.email}</Label>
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
              <p id="email-error" className="text-sm text-destructive dark:text-rose-300" role="alert">{errors.email}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="mobile" className="text-[15px] font-semibold dark:text-violet-100">{a.mobile}</Label>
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
              <p id="mobile-error" className="text-sm text-destructive dark:text-rose-300" role="alert">{errors.mobile}</p>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password" className="text-[15px] font-semibold dark:text-violet-100">{a.password}</Label>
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
              placeholder={a.passwordPlaceholder}
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? "password-error" : "password-hint"}
              className={`${fieldClass} pr-12`}
            />
            <button
              type="button"
              className="absolute top-1/2 right-2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-all duration-300 hover:scale-110 hover:bg-violet-500/10 hover:text-violet-600 active:scale-90 focus-visible:outline-2 focus-visible:outline-violet-500 dark:text-violet-300 dark:hover:text-white"
              onClick={() => setShowPassword((current) => !current)}
              aria-label={showPassword ? a.hidePassword : a.showPassword}
              aria-pressed={showPassword}
              disabled={isSubmitting}
            >
              {/* Animated eye: cross-fade, rotate and scale between states. */}
              <span className="relative block size-5" aria-hidden="true">
                <Eye className={`absolute inset-0 size-5 transition-all duration-300 ${showPassword ? "scale-50 rotate-90 opacity-0" : "scale-100 rotate-0 opacity-100"}`} />
                <EyeOff className={`absolute inset-0 size-5 transition-all duration-300 ${showPassword ? "scale-100 rotate-0 opacity-100" : "scale-50 -rotate-90 opacity-0"}`} />
              </span>
            </button>
          </div>
          {errors.password ? (
            <p id="password-error" className="text-sm text-destructive dark:text-rose-300" role="alert">{errors.password}</p>
          ) : (
            <p id="password-hint" className="text-xs text-muted-foreground dark:text-violet-200/70">
              {a.passwordHint}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="confirmPassword" className="text-[15px] font-semibold dark:text-violet-100">{a.confirmPassword}</Label>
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
              placeholder={a.confirmPlaceholder}
              aria-invalid={Boolean(errors.confirmPassword)}
              aria-describedby={errors.confirmPassword ? "confirmPassword-error" : undefined}
              className={`${fieldClass} pr-12`}
            />
            <button
              type="button"
              className="absolute top-1/2 right-2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-all duration-300 hover:scale-110 hover:bg-violet-500/10 hover:text-violet-600 active:scale-90 focus-visible:outline-2 focus-visible:outline-violet-500 dark:text-violet-300 dark:hover:text-white"
              onClick={() => setShowConfirm((current) => !current)}
              aria-label={showConfirm ? a.hidePassword : a.showPassword}
              aria-pressed={showConfirm}
              disabled={isSubmitting}
            >
              {/* Animated eye: cross-fade, rotate and scale between states. */}
              <span className="relative block size-5" aria-hidden="true">
                <Eye className={`absolute inset-0 size-5 transition-all duration-300 ${showConfirm ? "scale-50 rotate-90 opacity-0" : "scale-100 rotate-0 opacity-100"}`} />
                <EyeOff className={`absolute inset-0 size-5 transition-all duration-300 ${showConfirm ? "scale-100 rotate-0 opacity-100" : "scale-50 -rotate-90 opacity-0"}`} />
              </span>
            </button>
          </div>
          {errors.confirmPassword && (
            <p id="confirmPassword-error" className="text-sm text-destructive dark:text-rose-300" role="alert">{errors.confirmPassword}</p>
          )}
        </div>

        <p className="rounded-full border border-emerald-500/60 bg-emerald-400/15 px-4 py-2 text-center text-sm font-bold text-emerald-700 shadow-[0_0_24px_rgba(16,185,129,0.3)] dark:border-emerald-400/60 dark:text-emerald-200">
          {a.freeNote}
        </p>

        <Button
          type="submit"
          size="lg"
          disabled={isSubmitting}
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
              <ArrowRight aria-hidden="true" />
            </>
          )}
        </Button>

        <p className="text-center text-xs leading-relaxed text-muted-foreground dark:text-violet-200/70">
          {a.pricesNote}
        </p>
      </form>

      <div className="mt-7 border-t border-dashed border-violet-500/25 pt-5 text-center text-sm text-muted-foreground dark:border-white/15 dark:text-violet-200/80">
        {a.haveAccount}{" "}
        <Link
          href="/login"
          className="font-bold text-violet-700 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring dark:text-emerald-300"
        >
          {a.signIn}
        </Link>
      </div>
    </div>
  )
}
