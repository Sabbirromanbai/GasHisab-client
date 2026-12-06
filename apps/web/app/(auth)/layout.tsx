import { getServerSession } from "@/lib/server-auth"
import { redirect } from "next/navigation"
import { ThemeProvider } from "@/components/theme-provider"
import { ToastProvider } from "@/components/toast"
import { AuthLanguageProvider } from "@/components/auth-language"

/**
 * Auth Layout - Server Component
 * Redirects authenticated users to /dashboard.
 * Wraps children with ThemeProvider for consistent theming.
 * Marked as dynamic because it uses getServerSession.
 */
export const dynamic = 'force-dynamic'

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await getServerSession()

  // If user has a valid session, redirect to dashboard
  if (session) {
    redirect("/dashboard")
  }

  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <ToastProvider>
        <AuthLanguageProvider>{children}</AuthLanguageProvider>
      </ToastProvider>
    </ThemeProvider>
  )
}