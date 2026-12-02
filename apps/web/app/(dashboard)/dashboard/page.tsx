import { DashboardOverview } from "@/components/dashboard/overview"

/**
 * Dashboard Overview Page - Server Component
 * Renders the main dashboard; DashboardOverview fetches the tenant's real
 * figures from GET /api/reports/dashboard (see lib/api.ts) and shows an
 * honest empty state when no backend is connected.
 * Marked as dynamic because the dashboard uses client-side auth hooks.
 */
export const dynamic = 'force-dynamic'

export default function DashboardPage() {
  return <DashboardOverview />
}