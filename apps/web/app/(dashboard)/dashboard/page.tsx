import { DashboardOverview } from "@/components/dashboard/overview"

/**
 * Dashboard Overview Page - Server Component
 * Renders the main dashboard with KPIs, recent transactions, and stock alerts.
 * All data is demo/placeholder — no API integration.
 * Marked as dynamic because the dashboard uses client-side auth hooks.
 */
export const dynamic = 'force-dynamic'

export default function DashboardPage() {
  return <DashboardOverview />
}