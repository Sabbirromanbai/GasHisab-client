import { LoginForm } from "@/components/login-form"
import { AuthShell } from "@/components/auth-shell"

/**
 * Login Page - Server Component
 * Renders the login form inside the shared brand shell. The form itself is a
 * Client Component that handles authentication via Better Auth client.
 * Marked as dynamic because the auth client uses relative URLs.
 */
export const dynamic = 'force-dynamic'

export default function LoginPage() {
  return (
    <AuthShell
      heading="Welcome back"
      subheading="Sign in to run today's hisab — sales, refills, stock and dues, all in one place."
    >
      <LoginForm />
    </AuthShell>
  )
}
