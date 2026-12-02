"use client"

import * as React from "react"
import { Building2, Moon, Sun, UserRound } from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"
import {
  ApiError,
  fetchBusinessProfile,
  updateBusinessProfile,
  type BusinessSummary,
} from "@/lib/api"
import { useSession } from "@/lib/auth-client"
import { useTheme } from "@/components/theme-provider"
import { useToast } from "@/components/toast"
import { useDashboardLanguage } from "./language"
import { DashboardLanguageToggle } from "./language"
import {
  BTN_PRIMARY,
  CARD_SHADOW,
  ErrorState,
  Field,
  INPUT_CLASS,
  PageHeader,
  SkeletonRows,
  StatusBadge,
  formatDate,
  useApiData,
} from "./ui-bits"

/**
 * Settings — the business profile is a real owner-only edit form
 * (PATCH /api/businesses/:id; the slug is permanent and shown
 * read-only with a note). Non-owners see the same fields locked,
 * with the honest reason — and a 403 from the API says the same.
 * The account block reads the Better Auth session; preferences wire
 * the real language + theme controls.
 */
export function SettingsPage() {
  const { t } = useDashboardLanguage()
  const { data: session } = useSession()
  const { resolvedTheme, setTheme } = useTheme()

  const { data: business, error, loading, reload } = useApiData(
    (signal) => fetchBusinessProfile(signal).catch(() => null),
    []
  )

  const user = session?.user as
    | { name?: string; email?: string; createdAt?: string }
    | undefined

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
              <BusinessProfileForm
                key={`${business._id}:${business.updatedAt ?? ""}`}
                business={business}
                onSaved={reload}
              />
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

function BusinessProfileForm({
  business,
  onSaved,
}: {
  business: BusinessSummary
  onSaved: () => void
}) {
  const { lang, t } = useDashboardLanguage()
  const toast = useToast()
  const isOwner = business.role === "owner"
  const [forbidden, setForbidden] = React.useState(false)
  const locked = !isOwner || forbidden

  const [name, setName] = React.useState(business.name ?? "")
  const [phone, setPhone] = React.useState(business.contact?.phone ?? "")
  const [email, setEmail] = React.useState(business.contact?.email ?? "")
  const [addressLine1, setAddressLine1] = React.useState(business.address?.addressLine1 ?? "")
  const [addressLine2, setAddressLine2] = React.useState(business.address?.addressLine2 ?? "")
  const [city, setCity] = React.useState(business.address?.city ?? "")
  const [region, setRegion] = React.useState(business.address?.region ?? "")
  const [postalCode, setPostalCode] = React.useState(business.address?.postalCode ?? "")
  const [country, setCountry] = React.useState(business.address?.country ?? "")
  const [busy, setBusy] = React.useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!name.trim()) {
      toast.error(t.common.somethingWrong)
      return
    }
    setBusy(true)
    try {
      await updateBusinessProfile({
        name: name.trim(),
        contact: { phone: phone.trim(), email: email.trim() },
        address: {
          addressLine1: addressLine1.trim(),
          addressLine2: addressLine2.trim(),
          city: city.trim(),
          region: region.trim(),
          postalCode: postalCode.trim(),
          country: country.trim(),
        },
      })
      toast.success(t.pages.settings.savedToast)
      onSaved()
    } catch (error) {
      if (error instanceof ApiError && error.status === 403) {
        setForbidden(true)
      }
      toast.error(t.common.somethingWrong)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="mt-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xl font-black tracking-tight [font-family:var(--font-display)]">
          {business.name}
        </p>
        {business.status && <StatusBadge status={business.status} />}
      </div>

      <div className="mt-4 space-y-3">
        <Field label={t.pages.settings.nameLabel}>
          <input className={INPUT_CLASS} value={name} onChange={(e) => setName(e.target.value)} disabled={locked} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t.common.phone}>
            <input className={INPUT_CLASS} value={phone} onChange={(e) => setPhone(e.target.value)} disabled={locked} />
          </Field>
          <Field label={t.common.email}>
            <input className={INPUT_CLASS} value={email} onChange={(e) => setEmail(e.target.value)} disabled={locked} />
          </Field>
        </div>
        <Field label={t.pages.settings.addressLine1Label}>
          <input className={INPUT_CLASS} value={addressLine1} onChange={(e) => setAddressLine1(e.target.value)} disabled={locked} />
        </Field>
        <Field label={t.pages.settings.addressLine2Label}>
          <input className={INPUT_CLASS} value={addressLine2} onChange={(e) => setAddressLine2(e.target.value)} disabled={locked} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t.pages.settings.cityLabel}>
            <input className={INPUT_CLASS} value={city} onChange={(e) => setCity(e.target.value)} disabled={locked} />
          </Field>
          <Field label={t.pages.settings.regionLabel}>
            <input className={INPUT_CLASS} value={region} onChange={(e) => setRegion(e.target.value)} disabled={locked} />
          </Field>
          <Field label={t.pages.settings.postalCodeLabel}>
            <input className={INPUT_CLASS} value={postalCode} onChange={(e) => setPostalCode(e.target.value)} disabled={locked} />
          </Field>
          <Field label={t.pages.settings.countryLabel}>
            <input className={INPUT_CLASS} value={country} onChange={(e) => setCountry(e.target.value)} disabled={locked} />
          </Field>
        </div>
      </div>

      <dl className="mt-5 space-y-2.5 border-t border-dashed border-border pt-4 text-sm">
        <ProfileRow label={t.pages.settings.roleLabel} value={business.role ?? "—"} />
        <ProfileRow label={t.pages.settings.slugLabel} value={business.slug ?? "—"} />
        <ProfileRow
          label={t.pages.settings.createdLabel}
          value={business.createdAt ? formatDate(business.createdAt, lang) : "—"}
        />
      </dl>
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{t.pages.settings.slugNote}</p>

      {locked ? (
        <p className="mt-5 rounded-xl border border-[#e9a13b]/45 bg-[#e9a13b]/10 px-4 py-3 text-xs leading-relaxed text-foreground/80 dark:border-amber-300/25 dark:bg-amber-300/[0.07]">
          {t.pages.settings.ownerOnlyNote}
        </p>
      ) : (
        <button type="submit" disabled={busy} className={cn(BTN_PRIMARY, "mt-5")}>
          {busy ? t.common.saving : t.common.save}
        </button>
      )}
    </form>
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
