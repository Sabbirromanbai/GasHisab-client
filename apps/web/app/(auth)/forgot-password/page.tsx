import { ForgotPasswordCard } from "@/components/forgot-password-card"
import { AuthShell } from "@/components/auth-shell"

/**
 * Forgot Password Page - Server Component
 * Renders the password-recovery card inside the shared brand shell.
 * Marked as dynamic to match the (auth) segment's session-aware layout.
 */
export const dynamic = 'force-dynamic'

export default function ForgotPasswordPage() {
  return (
    <AuthShell variant="forgot">
      <ForgotPasswordCard />
    </AuthShell>
  )
}
