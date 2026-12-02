import { ModuleShell } from "@/components/dashboard/module-shell"

export const dynamic = 'force-dynamic'

export default function ReportsPage() {
  return (
    <ModuleShell
      title="Reports"
      blurb="Daily, weekly and monthly reports for purchases, sales, refills, dues and stock."
      willInclude={["Date-range reports", "Customer & supplier due", "Month-end summary"]}
    />
  )
}
