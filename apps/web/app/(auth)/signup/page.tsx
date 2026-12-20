import { SignupForm } from "@/components/signup-form"
import { AuthShell } from "@/components/auth-shell"

/**
 * Signup Page - Server Component
 * Renders the dealer sign-up form inside the shared brand shell.
 * The form is a Client Component using Better Auth email+password sign-up.
 * Marked as dynamic to match the (auth) segment's session-aware layout.
 */
export const dynamic = 'force-dynamic'

export default function SignupPage() {
  return (
    <AuthShell variant="signup">
      <SignupForm />
    </AuthShell>
  )
}
