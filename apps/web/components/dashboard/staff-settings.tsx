"use client"

import * as React from "react"
import { HandCoins, KeyRound, Plus, ShoppingCart, Trash2, UserRound, Users } from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"
import {
  ApiError,
  createStaff,
  fetchStaff,
  fetchStaffActivity,
  formatCount,
  formatTaka,
  removeStaff,
  resetStaffPassword,
  setStaffStatus,
  type StaffActivityItem,
  type StaffMember,
} from "@/lib/api"
import { useToast } from "@/components/toast"
import { useDashboardLanguage, type Lang } from "./language"
import {
  BTN_DANGER,
  BTN_GHOST,
  BTN_PRIMARY,
  CARD_SHADOW,
  EmptyState,
  ErrorState,
  Field,
  INPUT_CLASS,
  SkeletonRows,
  formatDate,
  useApiData,
} from "./ui-bits"

/** Same policy as backend Better Auth + staff service: 12-128 chars. */
const MIN_STAFF_PASSWORD_LENGTH = 12
const MAX_STAFF_PASSWORD_LENGTH = 128
const isValidStaffPassword = (value: string) =>
  value.length >= MIN_STAFF_PASSWORD_LENGTH &&
  value.length <= MAX_STAFF_PASSWORD_LENGTH

/**
 * Settings → স্টাফ (Staff) — owner only (the settings page renders
 * this section only for role "owner"; the backend enforces the same).
 *
 * The owner creates a login for his salesman here: name, email,
 * password, optional mobile. The helper line says it plainly — give
 * this email + password to the staff, he logs in with it. Below the
 * form: every staff member with today's sales + collections, an
 * on/off switch (suspended staff cannot log in), a new-password
 * reset, remove (with confirm), and the recent activity list so the
 * owner can see who sold and who collected.
 */
export function StaffSettingsSection() {
  const { lang, t } = useDashboardLanguage()
  const [formOpen, setFormOpen] = React.useState(false)

  const { data, error, loading, reload } = useApiData(async (signal) => {
    // Staff list is primary; activity degrades to empty on its own
    // failure instead of taking the whole section down with it.
    const [staffResult, activityResult] = await Promise.allSettled([
      fetchStaff(signal),
      fetchStaffActivity(undefined, signal),
    ])
    if (staffResult.status === "rejected") throw staffResult.reason
    return {
      staff: staffResult.value,
      activity: activityResult.status === "fulfilled" ? activityResult.value : [],
    }
  }, [])

  return (
    <section
      className={cn("ghd-rise rounded-2xl border border-border/70 bg-card p-6", CARD_SHADOW)}
      style={{ animationDelay: "80ms" }}
      aria-label={t.staff.sectionTitle}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2.5 text-base font-bold tracking-tight">
            <span className="inline-flex rounded-xl bg-[#175c3a]/10 p-2 text-[#175c3a] ring-1 ring-inset ring-[#175c3a]/10 dark:bg-green-400/10 dark:text-green-400">
              <Users className="h-4 w-4" aria-hidden="true" />
            </span>
            {t.staff.sectionTitle}
            {data && (
              <span className="inline-flex min-w-6 items-center justify-center rounded-full bg-gradient-to-r from-violet-500 to-emerald-500 px-2 py-0.5 text-xs font-black text-white tabular-nums">
                {formatCount(data.staff.length, lang)}
              </span>
            )}
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
            {t.staff.sectionSub}
          </p>
        </div>
        {!formOpen && (
          <button type="button" onClick={() => setFormOpen(true)} className={BTN_PRIMARY}>
            <Plus className="size-4" aria-hidden="true" />
            {t.staff.addButton}
          </button>
        )}
      </div>

      {formOpen && (
        <AddStaffForm
          onCancel={() => setFormOpen(false)}
          onDone={() => {
            setFormOpen(false)
            reload()
          }}
        />
      )}

      {data && (
        <div className="mt-5 grid grid-cols-3 gap-2.5" role="list" aria-label={t.staff.countLine(formatCount(data.staff.length, lang))}>
          {[
            { label: t.staff.totalLabel, value: data.staff.length, tone: "from-violet-500 to-fuchsia-500" },
            { label: t.staff.activeCountLabel, value: data.staff.filter((m) => m.status === "active").length, tone: "from-emerald-500 to-teal-500" },
            { label: t.staff.offCountLabel, value: data.staff.filter((m) => m.status !== "active").length, tone: "from-slate-500 to-slate-400" },
          ].map((chip) => (
            <div key={chip.label} role="listitem" className="rounded-2xl border border-border/70 bg-background/60 px-3 py-3 text-center dark:bg-white/[0.02]">
              <p className={cn("bg-gradient-to-r bg-clip-text text-2xl font-black tabular-nums text-transparent", chip.tone)}>
                {formatCount(chip.value, lang)}
              </p>
              <p className="mt-0.5 text-xs font-bold text-muted-foreground">{chip.label}</p>
            </div>
          ))}
        </div>
      )}

      <div className="mt-5">
        {loading && <SkeletonRows rows={2} />}
        {error && <ErrorState onRetry={reload} />}
        {data && data.staff.length === 0 && !formOpen && (
          <EmptyState
            icon={UserRound}
            title={t.staff.emptyTitle}
            body={t.staff.emptyBody}
            action={
              <button type="button" onClick={() => setFormOpen(true)} className={BTN_PRIMARY}>
                <Plus className="size-4" aria-hidden="true" />
                {t.staff.addButton}
              </button>
            }
          />
        )}
        {data && data.staff.length > 0 && (
          <ul className="space-y-3" role="list">
            {data.staff.map((member) => (
              <StaffRow key={member.userId} member={member} onChanged={reload} />
            ))}
          </ul>
        )}
      </div>

      {data && (
        <div className="mt-6 border-t border-dashed border-border pt-5">
          <h3 className="text-sm font-bold tracking-wide">{t.staff.activityTitle}</h3>
          {data.activity.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">{t.staff.activityEmpty}</p>
          ) : (
            <ul className="mt-2 divide-y divide-border/70" role="list">
              {data.activity.map((item, i) => (
                <ActivityRow key={`${item.createdAt}-${i}`} item={item} />
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  )
}

/** Is this failure the "email already has an account" case? */
function isDuplicateEmailError(error: unknown): boolean {
  if (!(error instanceof ApiError)) return false
  if (error.status === 409) return true
  const code = (error.code ?? "").toUpperCase()
  if (code.includes("DUPLICATE") || code.includes("CONFLICT") || code.includes("EMAIL")) {
    return true
  }
  return /email/i.test(error.message) && /already|exists|taken|used/i.test(error.message)
}

function AddStaffForm({ onCancel, onDone }: { onCancel: () => void; onDone: () => void }) {
  const { t } = useDashboardLanguage()
  const toast = useToast()
  const [name, setName] = React.useState("")
  const [email, setEmail] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [phone, setPhone] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  // Plain, stays-on-screen error (duplicate email above all) — a toast
  // alone is too easy to miss while looking at the form.
  const [formError, setFormError] = React.useState<string | null>(null)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setFormError(null)
    if (!name.trim()) {
      setFormError(t.staff.nameRequired)
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFormError(t.staff.emailInvalid)
      return
    }
    if (!isValidStaffPassword(password)) {
      setFormError(
        password.length > MAX_STAFF_PASSWORD_LENGTH
          ? t.staff.passwordLong
          : t.staff.passwordShort
      )
      return
    }
    setBusy(true)
    try {
      await createStaff({
        name: name.trim(),
        email: email.trim(),
        password,
        phone: phone.trim() || undefined,
      })
      toast.success(t.staff.createdToast)
      onDone()
    } catch (error) {
      const message = isDuplicateEmailError(error)
        ? t.staff.duplicateEmail
        : t.staff.createFailed
      setFormError(message)
      toast.error(message)
      setBusy(false)
    }
  }

  return (
    <form
      onSubmit={submit}
      className="mt-5 rounded-2xl border border-[#175c3a]/25 bg-[#175c3a]/[0.04] p-4 sm:p-5 dark:border-green-300/20 dark:bg-green-400/[0.04]"
    >
      <h3 className="text-base font-bold tracking-tight">{t.staff.addTitle}</h3>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Field label={t.staff.nameLabel}>
          <input
            className={INPUT_CLASS}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t.staff.namePlaceholder}
            autoComplete="off"
            autoFocus
          />
        </Field>
        <Field label={t.staff.phoneLabel}>
          <input
            className={INPUT_CLASS}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder={t.staff.phonePlaceholder}
            inputMode="tel"
            autoComplete="off"
          />
        </Field>
        <Field label={t.staff.emailLabel}>
          <input
            className={INPUT_CLASS}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t.staff.emailPlaceholder}
            inputMode="email"
            autoComplete="off"
          />
        </Field>
        {/* Plain text on purpose: the owner must read this password
            back to give it to his staff — hiding it helps nobody. */}
        <Field label={t.staff.passwordLabel} hint={t.staff.passwordHint}>
          <input
            className={INPUT_CLASS}
            type="text"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={t.staff.passwordPlaceholder}
            autoComplete="off"
            minLength={MIN_STAFF_PASSWORD_LENGTH}
            maxLength={MAX_STAFF_PASSWORD_LENGTH}
          />
        </Field>
      </div>

      {formError && (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-[#b3271e]/35 bg-[#b3271e]/[0.07] px-4 py-3 text-sm font-semibold text-[#b3271e] dark:text-red-300"
        >
          {formError}
        </p>
      )}

      <div className="mt-5 flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className={BTN_PRIMARY}>
          {busy ? t.staff.creating : t.staff.createButton}
        </button>
        <button type="button" onClick={onCancel} disabled={busy} className={BTN_GHOST}>
          {t.common.cancel}
        </button>
      </div>
    </form>
  )
}

function StaffRow({ member, onChanged }: { member: StaffMember; onChanged: () => void }) {
  const { lang, t } = useDashboardLanguage()
  const toast = useToast()
  const [busy, setBusy] = React.useState(false)
  const [confirmingRemove, setConfirmingRemove] = React.useState(false)
  const [resetOpen, setResetOpen] = React.useState(false)
  const [newPassword, setNewPassword] = React.useState("")
  const isActive = member.status === "active"

  const toggleStatus = async () => {
    setBusy(true)
    try {
      await setStaffStatus(member.userId, isActive ? "suspended" : "active")
      toast.success(isActive ? t.staff.suspendedToast : t.staff.activatedToast)
      onChanged()
    } catch {
      toast.error(t.staff.statusFailed)
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    setBusy(true)
    try {
      await removeStaff(member.userId)
      toast.success(t.staff.removedToast)
      onChanged()
    } catch {
      toast.error(t.staff.removeFailed)
      setBusy(false)
    }
  }

  const resetPassword = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!isValidStaffPassword(newPassword)) {
      toast.error(
        newPassword.length > MAX_STAFF_PASSWORD_LENGTH
          ? t.staff.passwordLong
          : t.staff.passwordShort
      )
      return
    }
    setBusy(true)
    try {
      await resetStaffPassword(member.userId, newPassword)
      toast.success(t.staff.resetPasswordDone)
      setNewPassword("")
      setResetOpen(false)
    } catch (error) {
      // Backend blocks the reset when the account also belongs to
      // another business (the login is global) — say so plainly
      // instead of the generic retry message.
      toast.error(
        error instanceof ApiError && error.code === "STAFF_PASSWORD_RESET_BLOCKED"
          ? t.staff.resetPasswordBlocked
          : t.staff.resetPasswordFailed
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="rounded-2xl border border-border/70 bg-background/60 p-4 dark:bg-white/[0.02]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[15px] font-bold">{member.name}</p>
          <p className="mt-0.5 truncate text-sm text-muted-foreground">
            {member.email}
            {member.phone ? ` · ${member.phone}` : ""}
          </p>
          <p className="mt-1.5 text-sm font-semibold tabular-nums">
            {t.staff.todayLine(
              formatCount(member.todaySalesCount ?? 0, lang),
              formatTaka(member.todaySalesAmountPoisha ?? 0, lang),
              formatTaka(member.todayCollectedPoisha ?? 0, lang)
            )}
          </p>
        </div>
        <span className="flex shrink-0 flex-col items-end gap-1.5">
        <span className="inline-flex items-center rounded-full bg-violet-500/12 px-2.5 py-1 text-[11px] font-bold text-violet-600 ring-1 ring-inset ring-violet-500/25 dark:text-violet-300">
          {t.staff.roleSalesman}
        </span>
        <span
          className={cn(
            "inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ring-inset",
            isActive
              ? "bg-[#175c3a]/12 text-[#175c3a] ring-[#175c3a]/20 dark:bg-green-400/10 dark:text-green-300 dark:ring-green-400/20"
              : "bg-muted text-muted-foreground ring-border"
          )}
        >
          {isActive ? t.staff.activeBadge : t.staff.suspendedBadge}
        </span>
        </span>
      </div>

      {confirmingRemove ? (
        <div className="mt-4 flex flex-col gap-3 rounded-xl border border-[#b3271e]/30 bg-[#b3271e]/[0.05] px-4 py-3 sm:flex-row sm:items-center">
          <p className="flex-1 text-sm font-semibold">{t.staff.removeConfirm(member.name)}</p>
          <div className="flex shrink-0 gap-2">
            <button type="button" disabled={busy} onClick={remove} className={BTN_DANGER}>
              {t.staff.removeYes}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirmingRemove(false)}
              className={BTN_GHOST}
            >
              {t.common.cancel}
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3.5 flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={toggleStatus} className={BTN_GHOST}>
            {isActive ? t.staff.suspendButton : t.staff.activateButton}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => setResetOpen((open) => !open)}
            className={BTN_GHOST}
            aria-expanded={resetOpen}
          >
            <KeyRound className="size-4" aria-hidden="true" />
            {t.staff.resetPasswordButton}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => setConfirmingRemove(true)}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold text-[#b3271e] transition-colors hover:bg-[#b3271e]/10 focus-visible:outline-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-60 dark:text-red-300"
          >
            <Trash2 className="size-4" aria-hidden="true" />
            {t.staff.removeButton}
          </button>
        </div>
      )}

      {resetOpen && !confirmingRemove && (
        <form
          onSubmit={resetPassword}
          className="mt-4 rounded-xl border border-border/70 bg-card p-4"
        >
          <Field label={t.staff.resetPasswordTitle(member.name)} hint={t.staff.resetPasswordHint}>
            <input
              className={INPUT_CLASS}
              type="text"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder={t.staff.passwordPlaceholder}
              autoComplete="off"
              minLength={MIN_STAFF_PASSWORD_LENGTH}
              maxLength={MAX_STAFF_PASSWORD_LENGTH}
              autoFocus
            />
          </Field>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="submit" disabled={busy} className={BTN_PRIMARY}>
              {busy ? t.common.saving : t.staff.resetPasswordSave}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setResetOpen(false)}
              className={BTN_GHOST}
            >
              {t.common.cancel}
            </button>
          </div>
        </form>
      )}
    </li>
  )
}

/** "12 Dec 2026 · 3:45 pm" in Dhaka time, Bangla digits in Bangla mode. */
function formatDateTime(iso: string, lang: Lang): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return formatDate(iso, lang)
  const time = new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Dhaka",
  }).format(date)
  return `${formatDate(iso, lang)} · ${time}`
}

function ActivityRow({ item }: { item: StaffActivityItem }) {
  const { lang, t } = useDashboardLanguage()
  const isSale = item.type === "sale"
  const details = [
    item.customerName ? t.staff.activityCustomer(item.customerName) : null,
    item.invoiceNumber ? t.staff.activityInvoice(item.invoiceNumber) : null,
    formatDateTime(item.createdAt, lang),
  ]
    .filter(Boolean)
    .join(" · ")

  return (
    <li className="flex items-center gap-3 py-3">
      <span
        className={cn(
          "inline-flex shrink-0 rounded-xl p-2 ring-1 ring-inset",
          isSale
            ? "bg-[#175c3a]/10 text-[#175c3a] ring-[#175c3a]/10 dark:bg-green-400/10 dark:text-green-400"
            : "bg-[#e9a13b]/15 text-[#9a6a14] ring-[#e9a13b]/25 dark:text-amber-300"
        )}
      >
        {isSale ? (
          <ShoppingCart className="h-4 w-4" aria-hidden="true" />
        ) : (
          <HandCoins className="h-4 w-4" aria-hidden="true" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold">
          {isSale ? t.staff.activitySale(item.staffName) : t.staff.activityCollection(item.staffName)}
        </span>
        <span className="block truncate text-xs text-muted-foreground">{details}</span>
      </span>
      <span className="shrink-0 text-sm font-black tabular-nums">
        {formatTaka(item.amountPoisha ?? 0, lang)}
      </span>
    </li>
  )
}
