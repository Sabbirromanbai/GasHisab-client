"use client"

import { BarChart3, Package, ShoppingCart, Users } from "lucide-react"

import { ModuleShell } from "./module-shell"
import { useDashboardLanguage } from "./language"
import type { DashboardModuleKey } from "./i18n"

const MODULE_ICONS = {
  customers: Users,
  sales: ShoppingCart,
  stock: Package,
  reports: BarChart3,
} as const

/**
 * Client wrapper for the module placeholder pages. The route pages stay
 * server components and pass only the module key (a string) across the
 * boundary; the title, blurb and feature chips come from the dashboard
 * dictionary in the active language.
 */
export function ModulePage({ module }: { module: DashboardModuleKey }) {
  const { t } = useDashboardLanguage()
  const copy = t.modules[module]
  return (
    <ModuleShell
      title={copy.title}
      blurb={copy.blurb}
      willInclude={copy.willInclude}
      icon={MODULE_ICONS[module]}
    />
  )
}
