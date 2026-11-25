import { getServerSession } from "@/lib/server-auth"
import { redirect } from "next/navigation"
import { ThemeProvider } from "@/components/theme-provider"
import { DashboardLayout } from "@/components/dashboard/layout"

/**
 * Dashboard Layout - Server Component
 * Validates session and redirects to login if not authenticated.
 * Wraps dashboard with ThemeProvider and DashboardLayout (client shell).
 * Marked as dynamic because it uses getServerSession.
 */
export const dynamic = 'force-dynamic'

export default async function DashboardLayoutWrapper({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await getServerSession()

  // Redirect to login if no valid session
  if (!session) {
    redirect("/login")
  }

  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <DashboardLayout>{children}</DashboardLayout>
    </ThemeProvider>
  )
}