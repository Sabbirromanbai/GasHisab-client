import { ModuleShell } from "@/components/dashboard/module-shell"

export const dynamic = 'force-dynamic'

export default function SalesPage() {
  return (
    <ModuleShell
      title="Sales"
      blurb="New-cylinder sales with your own prices, payments and dues — recorded as they happen."
      willInclude={["New sale entry", "Payments & partial dues", "Invoice history"]}
    />
  )
}
