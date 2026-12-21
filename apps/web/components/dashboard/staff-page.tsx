"use client"

import { useDashboardLanguage } from "./language"
import { StaffSettingsSection } from "./staff-settings"
import { PageHeader } from "./ui-bits"

/**
 * স্টাফ (Staff) — the owner's own team screen, reached from the
 * More sheet's separate "আমার টিম" section. Same staff management
 * the Settings page carries (list with count, add/invite login,
 * role, on/off, password reset, remove, activity) — one component,
 * two doors, so nothing can drift apart. Owner-only: the layout's
 * staff route guard sends a salesman back to his home, and the
 * backend enforces the same on every staff endpoint.
 */
export function StaffPage() {
  const { t } = useDashboardLanguage()

  return (
    <div className="space-y-6">
      <PageHeader title={t.staff.sectionTitle} sub={t.staff.sectionSub} />
      <StaffSettingsSection />
    </div>
  )
}
