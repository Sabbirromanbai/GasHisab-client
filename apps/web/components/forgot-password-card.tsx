"use client"
import { CylinderLoader } from "@/components/cylinder-loader"

import { useRef, useState } from "react"
import Link from "next/link"
import { AlertCircle, CheckCircle2, Mail, MessageCircle } from "lucide-react"

import { authClient } from "@/lib/auth-client"
import { useAuthLanguage } from "@/components/auth-language"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

const isValidEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)

/**
 * Forgot password — direct reset: dealer enters the account email,
 * Better Auth emails a 1-hour reset link to /reset-password.
 * The answer never reveals whether the email has an account.
 * WhatsApp stays as the honest fallback if mail sending fails.
 */
export function ForgotPasswordCard() {
  const { t } = useAuthLanguage()
  const a = t.auth.forgot
  const [email, setEmail] = useState("")
  const [touched, setTouched] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const submittingRef = useRef(false)

  const emailError = touched && !isValidEmail(email) ? a.emailError : null

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (submittingRef.current) return
    setTouched(true)
    setError(null)
    if (!isValidEmail(email)) return
    submittingRef.current = true
    setSubmitting(true)
    try {
      const result = await authClient.requestPasswordReset({
        email: email.trim(),
        redirectTo: `${window.location.origin}/reset-password`,
      })
      if (result.error) {
        setError(a.failed)
      } else {
        setSent(true)
      }
    } catch {
      setError(a.failed)
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  return (
    <div className="rounded-3xl border border-border bg-card p-6 shadow-xl shadow-[#0c3527]/5 sm:p-8 dark:shadow-none">
      {sent ? (
        <div className="space-y-4">
          <p
            role="status"
            className="flex items-start gap-2.5 rounded-2xl bg-emerald-500/10 px-4 py-3.5 text-[15px] leading-relaxed font-semibold text-emerald-700 dark:text-emerald-300"
          >
            <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            {a.sent}
          </p>
          <div className="text-center text-sm text-muted-foreground">
            <Link
              href="/login"
              className="font-semibold text-[#175c3a] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring dark:text-green-400"
            >
              {a.backToLogin}
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="forgot-email" className="text-base font-bold">
              {a.email}
            </Label>
            <Input
              id="forgot-email"
              type="email"
              autoComplete="email"
              inputMode="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              onBlur={() => setTouched(true)}
              aria-invalid={emailError ? true : undefined}
              className="h-13 rounded-2xl px-4 text-base"
            />
            {emailError && (
              <p role="alert" className="flex items-center gap-1.5 text-sm font-semibold text-red-600 dark:text-red-400">
                <AlertCircle className="size-4" aria-hidden="true" />
                {emailError}
              </p>
            )}
          </div>

          {error && (
            <p
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl bg-red-500/10 px-4 py-3.5 text-[15px] leading-relaxed font-semibold text-red-700 dark:text-red-300"
            >
              <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              {error}
            </p>
          )}

          <Button
            type="submit"
            disabled={submitting}
            className="h-13 w-full rounded-full bg-gradient-to-r from-blue-600 via-violet-600 to-fuchsia-500 text-base font-black text-white shadow-lg shadow-violet-600/30 transition hover:-translate-y-0.5"
          >
            {submitting ? (
              <CylinderLoader size={34} />
            ) : (
              <Mail className="size-5" aria-hidden="true" />
            )}
            {submitting ? a.submitting : a.submit}
          </Button>

          <a
            href="https://wa.me/8801608941748"
            target="_blank"
            rel="noreferrer"
            className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#25d366] px-6 text-base font-semibold text-[#0b3d20] shadow-lg shadow-[#25d366]/25 transition-all hover:-translate-y-0.5"
          >
            <MessageCircle className="h-5 w-5" aria-hidden="true" />
            {a.whatsapp}
          </a>
          <div className="text-center text-sm text-muted-foreground">
            <Link
              href="/login"
              className="font-semibold text-[#175c3a] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring dark:text-green-400"
            >
              {a.backToLogin}
            </Link>
          </div>
        </form>
      )}
    </div>
  )
}
