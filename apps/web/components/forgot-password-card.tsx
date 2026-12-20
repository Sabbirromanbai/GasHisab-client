"use client"

import Link from "next/link"
import { MessageCircle } from "lucide-react"

import { useAuthLanguage } from "@/components/auth-language"

/**
 * Forgot password — the honest interim page. Email reset is not wired
 * up yet (the backend has no mail sender configured), so instead of a
 * form that would silently fail, the dealer gets one clear route:
 * WhatsApp support, the same number the whole product already uses.
 * When a mail sender lands, this card is replaced by the real
 * Better Auth reset flow.
 */
export function ForgotPasswordCard() {
  const { t } = useAuthLanguage()
  const a = t.auth.forgot

  return (
    <div className="rounded-3xl border border-border bg-card p-6 shadow-xl shadow-[#0c3527]/5 sm:p-8 dark:shadow-none">
      <div className="space-y-4">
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
      </div>
    </div>
  )
}
