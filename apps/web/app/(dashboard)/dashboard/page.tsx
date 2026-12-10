import { DashboardHome } from "@/components/dashboard/staff-home"

/**
 * Dashboard home page - Server Component.
 * DashboardHome picks the screen by the caller's role in the
 * business: the owner gets the full overview (real figures from
 * GET /api/reports/dashboard), a staff member gets his small
 * আজকের হিসাব screen. Marked dynamic because the dashboard uses
 * client-side auth hooks.
 */
export const dynamic = 'force-dynamic'

export default function DashboardPage() {
  return <DashboardHome />
}
