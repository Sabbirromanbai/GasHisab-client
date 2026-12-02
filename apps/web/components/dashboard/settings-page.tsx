"use client"

import * as React from "react"
import { Building2, Moon, Sun, UserRound } from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"
import { fetchBusinessProfile } from "@/lib/api"
import { useSession } from "@/lib/auth-client"
import { useTheme } from "@/components/theme-provider"
import { useDashboardLanguage } from "./language"
import { DashboardLanguageToggle } from "./language"
import {
  CARD_SHADOW,
  ErrorState,
  PageHeader,
  SkeletonRows,
  StatusBadge,
  formatDate,
  useApiData,
} from "./ui-bits"

/**
 * Settings — only what the backend truly supports, shown honestly:
 * the businesses API has NO business PATCH, so the business profile
 * is read-only (no dead form); the account block reads the Better
 * Auth session; preferences wire the real language + theme controls.
 */
export function SettingsPage() {
  const { lang, t } = useDashboardLanguage()
  const { data: session } = useSession()
  const { resolvedTheme, setTheme } = useTheme()

  const { data: business, error, loading, reload } = useApiData(
    (signal) => fetchBusinessProfile(signal).catch(() => null),
    []
  )

  const user = session?.user as
    | { name?: string; email?: string; createdAt?: string }
    | undefined

  const addressLine = business?.address
    ? [
        business.address.addressLine1,
        business.address.addressLine2,
        business.address.city,
        business.address.region,
        business.address.postalCode,
        business.address.country,
      ]
        .filter(Boolean)
        .join(", ")
    : ""

  return (
    <div className="space-y-6">
      <PageHeader title={t.pages.settings.heading} sub={t.pages.settings.sub} />

      {loading && <SkeletonRows rows={3} />}
      {error && <ErrorState onRetry={reload} />}

      {!loading && (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className={cn("ghd-rise rounded-2xl border border-border/70 bg-card p-6", CARD_SHADOW)}>
            <h2 className="flex items-center gap-2.5 text-base font-bold tracking-tight">
              <span className="inline-flex rounded-xl bg-[#175c3a]/10 p-2 text-[#175c3a] ring-1 ring-inset ring-[#175c3a]/10 dark:bg-green-400/10 dark:text-green-400">
                <Building2 className="h-4 w-4" aria-hidden="true" />
              </span>
              {t.pages.settings.businessTitle}
            </h2>
            {business ? (
              <>
                <div className="mt-4 flex items-start justify-between gap-3">
                  <p className="text-xl font-black tracking-tight [font-family:var(--font-display)]">
                    {business.name}
                  </p>
                  {business.status && <StatusBadge status={business.status} />}
                </div>
                <dl className="mt-4 space-y-2.5 text-sm">
                  <ProfileRow label={t.pages.settings.roleLabel} value={business.role ?? "—"} />
                  <ProfileRow label={t.pages.settings.slugLabel} value={business.slug ?? "—"} />
                  <ProfileRow label={t.common.phone} value={business.contact?.phone || "—"} />
                  <ProfileRow label={t.common.email} value={business.contact?.email || "—"} />
                  <ProfileRow label={t.common.address} value={addressLine || "—"} />
                  <ProfileRow
                    label={t.pages.settings.createdLabel}
                    value={business.createdAt ? formatDate(business.createdAt, lang) : "—"}
                  />
                </dl>
                <p className="mt-5 rounded-xl border border-[#e9a13b]/45 bg-[#e9a13b]/10 px-4 py-3 text-xs leading-relaxed text-foreground/80 dark:border-amber-300/25 dark:bg-amber-300/[0.07]">
                  {t.pages.settings.businessReadOnly}
                </p>
              </>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">{t.pages.settings.noBusiness}</p>
            )}
          </section>

          <div className="space-y-4">
            <section
              className={cn("ghd-rise rounded-2xl border border-border/70 bg-card p-6", CARD_SHADOW)}
              style={{ animationDelay: "80ms" }}
            >
              <h2 className="flex items-center gap-2.5 text-base font-bold tracking-tight">
                <span className="inline-flex rounded-xl bg-[#e9a13b]/15 p-2 text-[#9a6a14] ring-1 ring-inset ring-[#e9a13b]/20 dark:text-amber-300">
                  <UserRound className="h-4 w-4" aria-hidden="true" />
                </span>
                {t.pages.settings.userTitle}
              </h2>
              <dl className="mt-4 space-y-2.5 text-sm">
                <ProfileRow label={t.common.name} value={user?.name || "—"} />
                <ProfileRow label={t.common.email} value={user?.email || "—"} />
              </dl>
            </section>

            <section
              className={cn("ghd-rise rounded-2xl border border-border/70 bg-card p-6", CARD_SHADOW)}
              style={{ animationDelay: "160ms" }}
            >
              <h2 className="text-base font-bold tracking-tight">{t.pages.settings.preferencesTitle}</h2>
              <div className="mt-4 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold">{t.pages.settings.languageLabel}</span>
                  <DashboardLanguageToggle />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold">{t.pages.settings.themeLabel}</span>
                  <div className="flex gap-1.5" role="group" aria-label={t.pages.settings.themeLabel}>
                    <button
                      type="button"
                      aria-pressed={resolvedTheme === "light"}
                      onClick={() => setTheme("light")}
                      className={cn(
                        "inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-bold transition-colors",
                        resolvedTheme === "light"
                          ? "bg-[#175c3a] text-white dark:bg-green-700"
                          : "border border-border bg-card text-muted-foreground hover:bg-accent"
                      )}
                    >
                      <Sun className="size-4" aria-hidden="true" />
                      {t.pages.settings.themeLight}
                    </button>
                    <button
                      type="button"
                      aria-pressed={resolvedTheme === "dark"}
                      onClick={() => setTheme("dark")}
                      className={cn(
                        "inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-bold transition-colors",
                        resolvedTheme === "dark"
                          ? "bg-[#175c3a] text-white dark:bg-green-700"
                          : "border border-border bg-card text-muted-foreground hover:bg-accent"
                      )}
                    >
                      <Moon className="size-4" aria-hidden="true" />
                      {t.pages.settings.themeDark}
                    </button>
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  )
}

function ProfileRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 truncate text-right font-semibold" title={value}>
        {value}
      </dd>
    </div>
  )
}
