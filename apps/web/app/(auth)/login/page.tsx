import { LoginForm } from "@/components/login-form"

/**
 * Login Page - Server Component
 * Renders the login form. The form itself is a Client Component
 * that handles authentication via Better Auth client.
 * Marked as dynamic because the auth client uses relative URLs.
 */
export const dynamic = 'force-dynamic'

export default function LoginPage() {
  return (
    <div className="min-h-svh flex items-center justify-center p-4 bg-background">
      <LoginForm />
    </div>
  )
}