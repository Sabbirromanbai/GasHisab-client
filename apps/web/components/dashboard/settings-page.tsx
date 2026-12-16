"use client"

import * as React from "react"
import { Building2, Camera, Moon, Sun, Trash2, UserRound } from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"
import {
  ApiError,
  fetchBusinessProfile,
  updateBusinessProfile,
  type BusinessSummary,
} from "@/lib/api"
import { authClient, useSession } from "@/lib/auth-client"
import { Avatar } from "@/components/ui/avatar"
import { useTheme } from "@/components/theme-provider"
import { useToast } from "@/components/toast"
import { useDashboardLanguage } from "./language"
import { useBusinessRole } from "./business-role"
import { StaffSettingsSection } from "./staff-settings"
import { DashboardLanguageToggle } from "./language"
import {
  BTN_GHOST,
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
 * The profile block at the top edits the signed-in user through
 * Better Auth's update-user endpoint (name + image; the photo is a
 * small data-URI JPEG stored in user.image — no backend change, no
 * upload service). Preferences wire the real language + theme controls.
 */
export function SettingsPage() {
  const { t } = useDashboardLanguage()
  const { isOwner } = useBusinessRole()
  const { resolvedTheme, setTheme } = useTheme()

  const { data: business, error, loading, reload } = useApiData(
    (signal) => fetchBusinessProfile(signal).catch(() => null),
    []
  )

  return (
    <div className="space-y-6">
      <PageHeader title={t.pages.settings.heading} sub={t.pages.settings.sub} />

      {/* The dealer's own profile — name + photo, saved through Better
          Auth's update-user endpoint. Independent of the business fetch
          below, so it renders (and works) even if that fetch fails. */}
      <ProfileForm />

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

      {/* স্টাফ (Staff) — owner only. Staff accounts, today's numbers
          per salesman, on/off, password reset and recent activity. */}
      {(isOwner || business?.role === "owner") && <StaffSettingsSection />}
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
  // One simple address field for the dealer. The structured fields
  // stay in the database: an untouched address is sent back exactly
  // as stored; an edited one is saved whole into addressLine1.
  const originalAddress = business.address ?? {}
  const joinedAddress = [
    originalAddress.addressLine1,
    originalAddress.addressLine2,
    originalAddress.city,
    originalAddress.region,
    originalAddress.postalCode,
    originalAddress.country,
  ]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(", ")
  const [address, setAddress] = React.useState(joinedAddress)
  // Dealer settings — also changeable by telling the AI assistant in Bangla.
  const [deliveryCharge, setDeliveryCharge] = React.useState(
    String(Math.round((business.settings?.deliveryChargePoisha ?? 0) / 100))
  )
  const [lowStockThreshold, setLowStockThreshold] = React.useState(
    String(business.settings?.lowStockThreshold ?? 10)
  )
  const [offerNote, setOfferNote] = React.useState(business.settings?.offerNote ?? "")
  const [busy, setBusy] = React.useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!name.trim()) {
      toast.error(t.common.somethingWrong)
      return
    }
    setBusy(true)
    try {
      const chargeTaka = Number(deliveryCharge)
      const threshold = Number(lowStockThreshold)
      if (!Number.isFinite(chargeTaka) || chargeTaka < 0 || !Number.isInteger(threshold) || threshold < 1 || threshold > 1000) {
        toast.error(t.common.somethingWrong)
        return
      }
      await updateBusinessProfile({
        name: name.trim(),
        settings: {
          deliveryChargePoisha: Math.round(chargeTaka * 100),
          lowStockThreshold: threshold,
          offerNote: offerNote.trim().slice(0, 200),
        },
        contact: { phone: phone.trim(), email: email.trim() },
        address:
          address.trim() === joinedAddress
            ? {
                addressLine1: originalAddress.addressLine1 ?? "",
                addressLine2: originalAddress.addressLine2 ?? "",
                city: originalAddress.city ?? "",
                region: originalAddress.region ?? "",
                postalCode: originalAddress.postalCode ?? "",
                country: originalAddress.country ?? "",
              }
            : {
                addressLine1: address.trim(),
                addressLine2: "",
                city: "",
                region: "",
                postalCode: "",
                country: "",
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
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Delivery charge (টাকা)" hint="AI-কে বললেও বদলাবে: “delivery charge 60 টাকা”">
            <input className={INPUT_CLASS} type="number" min="0" inputMode="numeric" value={deliveryCharge} onChange={(e) => setDeliveryCharge(e.target.value)} disabled={locked} />
          </Field>
          <Field label="কম stock সীমা (টা)" hint="এর কম হলে সতর্ক করবে">
            <input className={INPUT_CLASS} type="number" min="1" max="1000" inputMode="numeric" value={lowStockThreshold} onChange={(e) => setLowStockThreshold(e.target.value)} disabled={locked} />
          </Field>
        </div>
        <Field label="Offer note" hint="যেমন: 2টা নিলে delivery free">
          <input className={INPUT_CLASS} value={offerNote} maxLength={200} onChange={(e) => setOfferNote(e.target.value)} disabled={locked} placeholder="2টা নিলে delivery free" />
        </Field>
        <Field label={t.pages.settings.addressLabel} hint={t.pages.settings.addressHint}>
          <input
            className={INPUT_CLASS}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            disabled={locked}
            placeholder="মোহাম্মদ নগর, বায়েজিদ, চট্টগ্রাম"
          />
        </Field>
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

/**
 * Load an image file, centre-crop it to a square and encode it as a
 * small JPEG data URI for user.image. 256×256 at q0.85 lands well
 * under ~60KB for real photos; the step-down passes are a safety net
 * for unusually noisy images so the stored string stays < ~150KB.
 */
async function fileToSquareJpegDataUri(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error("image load failed"))
      el.src = url
    })
    const side = Math.min(img.naturalWidth, img.naturalHeight)
    if (!side) throw new Error("empty image")
    const sx = (img.naturalWidth - side) / 2
    const sy = (img.naturalHeight - side) / 2
    const render = (size: number, quality: number): string => {
      const canvas = document.createElement("canvas")
      canvas.width = size
      canvas.height = size
      const ctx = canvas.getContext("2d")
      if (!ctx) throw new Error("no 2d context")
      ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size)
      return canvas.toDataURL("image/jpeg", quality)
    }
    let uri = render(256, 0.85)
    if (uri.length > 150_000) uri = render(192, 0.8)
    if (uri.length > 150_000) uri = render(128, 0.75)
    return uri
  } finally {
    URL.revokeObjectURL(url)
  }
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "U"
  return parts
    .map((p) => p[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)
}

/**
 * Profile — the signed-in dealer's own name + photo. Saves through
 * authClient.updateUser (POST /api/auth/update-user), which also
 * refreshes the session cookie; the explicit refetch makes the
 * topbar avatar/name update in place. The photo draft is only sent
 * when it was actually changed, so a name-only save never rewrites
 * (or wipes) the stored image.
 */
function ProfileForm() {
  const { t } = useDashboardLanguage()
  const toast = useToast()
  const { data: session, refetch } = useSession()
  const user = session?.user as
    | { name?: string; email?: string; image?: string | null }
    | undefined

  const [name, setName] = React.useState("")
  const [draftImage, setDraftImage] = React.useState<string | null>(null)
  const [imageTouched, setImageTouched] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const [processing, setProcessing] = React.useState(false)
  const fileRef = React.useRef<HTMLInputElement>(null)
  const seededForRef = React.useRef<string | null>(null)

  // Seed the form from the session once it arrives. Keyed by email so
  // the post-save refetch (same user, new name/photo) never clobbers
  // what is already on screen — local state already matches it.
  React.useEffect(() => {
    if (!user) return
    const key = user.email ?? ""
    if (seededForRef.current === key) return
    seededForRef.current = key
    setName(user.name ?? "")
    setDraftImage(user.image ?? null)
    setImageTouched(false)
  }, [user])

  const onPickFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    // Reset so picking the same file twice still fires onChange.
    event.target.value = ""
    if (!file) return
    if (!file.type.startsWith("image/")) {
      toast.error(t.pages.settings.photoInvalid)
      return
    }
    setProcessing(true)
    try {
      const uri = await fileToSquareJpegDataUri(file)
      setDraftImage(uri)
      setImageTouched(true)
    } catch {
      toast.error(t.common.somethingWrong)
    } finally {
      setProcessing(false)
    }
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) {
      toast.error(t.common.somethingWrong)
      return
    }
    setBusy(true)
    try {
      const { error } = await authClient.updateUser({
        name: trimmed,
        ...(imageTouched ? { image: draftImage } : {}),
      })
      if (error) throw error
      toast.success(t.pages.settings.profileSavedToast)
      setImageTouched(false)
      await refetch()
    } catch {
      toast.error(t.common.somethingWrong)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section
      className={cn("ghd-rise rounded-2xl border border-border/70 bg-card p-6", CARD_SHADOW)}
      style={{ animationDelay: "40ms" }}
    >
      <h2 className="flex items-center gap-2.5 text-base font-bold tracking-tight">
        <span className="inline-flex rounded-xl bg-[#e9a13b]/15 p-2 text-[#9a6a14] ring-1 ring-inset ring-[#e9a13b]/20 dark:text-amber-300">
          <UserRound className="h-4 w-4" aria-hidden="true" />
        </span>
        {t.pages.settings.profileTitle}
      </h2>

      <form onSubmit={submit} className="mt-5 flex flex-col gap-6 sm:flex-row">
        <div className="flex shrink-0 flex-col items-center gap-3">
          <Avatar
            key={draftImage ?? "no-photo"}
            className="h-20 w-20 ring-2 ring-[#175c3a]/25 ring-offset-2 ring-offset-background [&>span]:text-[26px] [&>span]:font-bold dark:ring-[#e9a13b]/30"
            src={draftImage ?? undefined}
            fallback={initialsOf(name || user?.name || "")}
            alt={user?.name || t.pages.settings.profileTitle}
          />
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={onPickFile}
          />
          <div className="flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={processing || busy}
              className={cn(BTN_GHOST, "h-9 px-3.5 text-[13px]")}
            >
              <Camera className="size-4" aria-hidden="true" />
              {processing ? t.common.loading : t.pages.settings.changePhoto}
            </button>
            {draftImage && (
              <button
                type="button"
                onClick={() => {
                  setDraftImage(null)
                  setImageTouched(true)
                }}
                disabled={processing || busy}
                className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-destructive transition-colors hover:bg-destructive/10 focus-visible:outline-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-60"
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
                {t.pages.settings.removePhoto}
              </button>
            )}
          </div>
        </div>

        <div className="min-w-0 flex-1 space-y-3">
          <Field label={t.common.name}>
            <input
              className={INPUT_CLASS}
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
            />
          </Field>
          <Field label={t.common.email}>
            <input className={INPUT_CLASS} value={user?.email ?? ""} readOnly disabled />
          </Field>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {t.pages.settings.photoHint}
          </p>
          <button type="submit" disabled={busy || processing} className={cn(BTN_PRIMARY, "mt-1")}>
            {busy ? t.common.saving : t.common.save}
          </button>
        </div>
      </form>
    </section>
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
