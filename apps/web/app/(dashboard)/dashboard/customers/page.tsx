import { ModuleShell } from "@/components/dashboard/module-shell"
import { Users } from "lucide-react"

export const dynamic = 'force-dynamic'

export default function CustomersPage() {
  return (
    <ModuleShell
      title="Customers"
      blurb="Every customer, their sales and payments, and exactly what they owe you."
      icon={Users}
      willInclude={["Customer list & search", "Due per customer", "Sales & payment history"]}
    />
  )
}
