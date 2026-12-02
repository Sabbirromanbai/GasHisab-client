import { ModuleShell } from "@/components/dashboard/module-shell"
import { BarChart3 } from "lucide-react"

export const dynamic = 'force-dynamic'

export default function ReportsPage() {
  return (
    <ModuleShell
      title="Reports"
      blurb="Daily, weekly and monthly reports for purchases, sales, refills, dues and stock."
      icon={BarChart3}
      willInclude={["Date-range reports", "Customer & supplier due", "Month-end summary"]}
    />
  )
}
