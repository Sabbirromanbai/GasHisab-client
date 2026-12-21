"use client"

import { useRef, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
} from "lucide-react"

import { authClient } from "@/lib/auth-client"
import { useAuthLanguage } from "@/components/auth-language"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

/**
 * Reset password — landing page of the emailed reset link
 * (/reset-password?token=…). Dealer sets a new password (12+),
 * then signs in with it. Invalid/expired token says so plainly
 * with a route to request a fresh link.
 */
export function ResetPasswordCard() {
  const { t } = useAuthLanguage()
  const a = t.auth.reset
  const token = useSearchParams().get("token")
  const [password, setPassword] = useState("")
  const [confirm, setConfirm] = useState("")
  const [show, setShow] = useState(false)
  const [touched, setTouched] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const submittingRef = useRef(false)

  const passwordError =
    touched && password.length < 12 ? a.passwordError : null
  const confirmError =
    touched && password.length >= 12 && confirm !== password
      ? a.confirmMismatch
      : null

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (submittingRef.current || !token) return
    setTouched(true)
    setError(null)
    if (password.length < 12 || confirm !== password) return
    submittingRef.current = true
    setSubmitting(true)
    try {
      const result = await authClient.resetPassword({
        newPassword: password,
        token,
      })
      if (result.error) {
        setError(a.failed)
      } else {
        setDone(true)
      }
    } catch {
      setError(a.failed)
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  const passwordField = (
    id: string,
    label: string,
    value: string,
    onChange: (value: string) => void,
    autoComplete: string
  ) => (
    <div className="space-y-2">
      <Label htmlFor={id} className="text-base font-bold">
        {label}
      </Label>
      <div className="relative">
        <Input
          id={id}
          type={show ? "text" : "password"}
          autoComplete={autoComplete}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-13 rounded-2xl px-4 pr-12 text-base"
        />
        <button
          type="button"
          aria-label={show ? a.hidePassword : a.showPassword}
          onClick={() => setShow((value) => !value)}
          className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-1.5 text-muted-foreground transition hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          {show ? (
            <EyeOff className="size-5" aria-hidden="true" />
          ) : (
            <Eye className="size-5" aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  )

  return (
    <div className="rounded-3xl border border-border bg-card p-6 shadow-xl shadow-[#0c3527]/5 sm:p-8 dark:shadow-none">
      {!token ? (
        <div className="space-y-4">
          <p
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl bg-red-500/10 px-4 py-3.5 text-[15px] leading-relaxed font-semibold text-red-700 dark:text-red-300"
          >
            <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            {a.invalidLink}
          </p>
          <Link
            href="/forgot-password"
            className="flex h-13 w-full items-center justify-center rounded-full bg-gradient-to-r from-blue-600 via-violet-600 to-fuchsia-500 px-6 text-base font-black text-white shadow-lg shadow-violet-600/30 transition hover:-translate-y-0.5"
          >
            {a.requestNew}
          </Link>
        </div>
      ) : done ? (
        <div className="space-y-4">
          <p
            role="status"
            className="flex items-start gap-2.5 rounded-2xl bg-emerald-500/10 px-4 py-3.5 text-[15px] leading-relaxed font-semibold text-emerald-700 dark:text-emerald-300"
          >
            <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            {a.done}
          </p>
          <Link
            href="/login"
            className="flex h-13 w-full items-center justify-center rounded-full bg-gradient-to-r from-blue-600 via-violet-600 to-fuchsia-500 px-6 text-base font-black text-white shadow-lg shadow-violet-600/30 transition hover:-translate-y-0.5"
          >
            {a.backToLogin}
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {passwordField("reset-password", a.password, password, setPassword, "new-password")}
          {passwordError && (
            <p role="alert" className="flex items-center gap-1.5 text-sm font-semibold text-red-600 dark:text-red-400">
              <AlertCircle className="size-4" aria-hidden="true" />
              {passwordError}
            </p>
          )}
          {passwordField("reset-confirm", a.confirmPassword, confirm, setConfirm, "new-password")}
          {confirmError && (
            <p role="alert" className="flex items-center gap-1.5 text-sm font-semibold text-red-600 dark:text-red-400">
              <AlertCircle className="size-4" aria-hidden="true" />
              {confirmError}
            </p>
          )}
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
              <Loader2 className="size-5 animate-spin" aria-hidden="true" />
            ) : (
              <KeyRound className="size-5" aria-hidden="true" />
            )}
            {submitting ? a.submitting : a.submit}
          </Button>
          <div className="text-center text-sm text-muted-foreground">
            <Link
              href="/forgot-password"
              className="font-semibold text-[#175c3a] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring dark:text-green-400"
            >
              {a.requestNew}
            </Link>
          </div>
        </form>
      )}
    </div>
  )
}
