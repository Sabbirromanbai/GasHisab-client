"use client"

import * as React from "react"
import { AlertCircle, ArrowRight, Loader2, Store } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { LOGO_DATA_URI } from "@/components/landing/logo-data"
import { signOut } from "@/lib/auth-client"
import { createBusiness } from "@/lib/api"
import { DashboardLanguageToggle, useDashboardLanguage } from "./language"

/** Bangladeshi mobile: 01 followed by 3–9 and 8 more digits (+880 tolerated).
 * Same rule as the sign-up form. */
const isValidMobile = (value: string) => {
  const normalized = value.replace(/[\s-]/g, "").replace(/^\+?880/, "0")
  return /^01[3-9]\d{8}$/.test(normalized)
}

/**
 * NoBusinessOnboarding — the recovery screen for an account whose sign-up
 * created the login but never the business (interrupted connection, closed
 * tab). Without a business there is nothing to scope tenant requests to, so
 * every dashboard page used to fail with a misleading "check connection"
 * card. The dashboard shell renders this INSTEAD of the app whenever the
 * signed-in user has zero businesses: one small form (the same name + phone
 * the sign-up flow collects) creates the business — and with it the owner
 * membership and the free trial, both made server-side — then hard-navigates
 * to /dashboard so the app boots with the tenant in place. A failed create
 * stays on the form with an inline error; there is no dead end and no loop.
 */
export function NoBusinessOnboarding() {
  const { t } = useDashboardLanguage()
  const copy = t.onboarding

  const [name, setName] = React.useState("")
  const [phone, setPhone] = React.useState("")
  const [touched, setTouched] = React.useState({ name: false, phone: false })
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [createdNoTrial, setCreatedNoTrial] = React.useState(false)
  const submittingRef = React.useRef(false)

  const nameError =
    touched.name && name.trim().length < 2 ? copy.businessNameError : null
  const phoneError = touched.phone && !isValidMobile(phone) ? copy.phoneError : null

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (submittingRef.current) return
    setTouched({ name: true, phone: true })
    if (name.trim().length < 2 || !isValidMobile(phone)) return

    submittingRef.current = true
    setIsSubmitting(true)
    setError(null)
    try {
      const { trialGranted } = await createBusiness({
        name: name.trim(),
        contact: { phone: phone.trim() },
      })
      if (!trialGranted) {
        // One free trial per account, already used: say so clearly
        // (EN/BN) instead of silently landing on a locked app.
        setCreatedNoTrial(true)
        setIsSubmitting(false)
        return
      }
      // Hard navigation: the shell re-checks businesses on boot and now
      // finds the new one, so the dealer lands in the working app.
      window.location.assign("/dashboard")
    } catch {
      // Keep the form exactly as filled — the dealer just retries.
      setError(copy.failed)
      submittingRef.current = false
      setIsSubmitting(false)
    }
  }

  // The gate replaces the whole shell (no topbar), so it carries its own
  // way out for someone who landed in the wrong account.
  const handleSignOut = async () => {
    try {
      await signOut()
    } catch {
      // Fall through to navigation regardless — same rule as the topbar.
    }
    window.location.assign("/login")
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#faf6ee] dark:bg-background">
      {/* Slim brand bar — logo left, language + sign-out right */}
      <header className="flex items-center justify-between gap-3 px-4 py-4 sm:px-6">
        <span className="flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={LOGO_DATA_URI}
            alt="GasHisab logo"
            width={38}
            height={38}
            className="size-9.5 shrink-0 rounded-lg object-cover"
          />
          <span className="text-xl font-bold tracking-tight">
            <span className="text-[#175c3a] dark:text-green-400">Gas</span>
            <span className="text-red-700 dark:text-red-400">Hisab</span>
          </span>
        </span>
        <span className="flex items-center gap-2 sm:gap-3">
          <DashboardLanguageToggle />
          <button
            type="button"
            onClick={handleSignOut}
            className="rounded-full px-2 py-1 text-sm font-semibold text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-ring"
          >
            {copy.signOut}
          </button>
        </span>
      </header>

      {/* Centred card */}
      <main className="flex flex-1 items-center justify-center px-4 pt-2 pb-10 sm:px-6">
        <div className="ghd-page-in w-full max-w-md">
          <div className="rounded-3xl border border-border bg-card p-6 shadow-xl shadow-[#0c3527]/5 sm:p-8 dark:shadow-none">
            <div className="mb-5 flex size-12 items-center justify-center rounded-2xl bg-[#175c3a]/10 text-[#175c3a] dark:bg-green-400/10 dark:text-green-400">
              <Store className="size-6" aria-hidden="true" />
            </div>

            <h1 className="text-2xl font-black tracking-tight [font-family:var(--font-display)]">
              {copy.heading}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {copy.sub}
            </p>
            <p className="mt-3 inline-flex rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900 dark:bg-amber-400/15 dark:text-amber-300">
              {copy.freeNote}
            </p>

            {createdNoTrial ? (
              <div className="mt-6 space-y-4">
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-200"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" />
                  <span>{copy.noTrialNote}</span>
                </div>
                <Button
                  type="button"
                  className="w-full"
                  onClick={() => window.location.assign("/dashboard")}
                >
                  {copy.continueToDashboard}
                  <ArrowRight className="ml-2 size-4" aria-hidden="true" />
                </Button>
              </div>
            ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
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
                <Label htmlFor="onboarding-business-name">{copy.businessName}</Label>
                <Input
                  id="onboarding-business-name"
                  name="businessName"
                  type="text"
                  autoComplete="organization"
                  value={name}
                  onChange={(event) => {
                    setName(event.target.value)
                    if (error) setError(null)
                  }}
                  onBlur={() => setTouched((current) => ({ ...current, name: true }))}
                  disabled={isSubmitting}
                  error={Boolean(nameError)}
                  placeholder={copy.businessNamePlaceholder}
                  aria-invalid={Boolean(nameError)}
                  aria-describedby={nameError ? "onboarding-business-name-error" : undefined}
                  className="h-11"
                />
                {nameError && (
                  <p id="onboarding-business-name-error" className="text-sm text-destructive" role="alert">
                    {nameError}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="onboarding-phone">{copy.phone}</Label>
                <Input
                  id="onboarding-phone"
                  name="mobile"
                  type="tel"
                  autoComplete="tel"
                  inputMode="tel"
                  value={phone}
                  onChange={(event) => {
                    setPhone(event.target.value)
                    if (error) setError(null)
                  }}
                  onBlur={() => setTouched((current) => ({ ...current, phone: true }))}
                  disabled={isSubmitting}
                  error={Boolean(phoneError)}
                  placeholder={copy.phonePlaceholder}
                  aria-invalid={Boolean(phoneError)}
                  aria-describedby={phoneError ? "onboarding-phone-error" : undefined}
                  className="h-11"
                />
                {phoneError && (
                  <p id="onboarding-phone-error" className="text-sm text-destructive" role="alert">
                    {phoneError}
                  </p>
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
                    {copy.submitting}
                  </>
                ) : (
                  <>
                    {copy.submit}
                    <ArrowRight aria-hidden="true" />
                  </>
                )}
              </Button>
            </form>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
