import { ModuleShell } from "@/components/dashboard/module-shell"
import { Package } from "lucide-react"

export const dynamic = 'force-dynamic'

export default function StockPage() {
  return (
    <ModuleShell
      title="Stock"
      blurb="Full, Empty, Damaged and Rejected cylinders — plus new-cylinder stock, kept separate."
      icon={Package}
      willInclude={["Stock by bucket", "Opening stock & adjustments", "Movement history"]}
    />
  )
}
