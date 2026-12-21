import { Suspense } from "react"
import { ResetPasswordCard } from "@/components/reset-password-card"
import { AuthShell } from "@/components/auth-shell"

/**
 * Reset Password Page — landing of the emailed reset link
 * (/reset-password?token=…). Suspense wraps the card because it
 * reads the token from search params.
 */
export const dynamic = 'force-dynamic'

export default function ResetPasswordPage() {
  return (
    <AuthShell variant="reset">
      <Suspense>
        <ResetPasswordCard />
      </Suspense>
    </AuthShell>
  )
}
