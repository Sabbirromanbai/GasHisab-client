"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowLeft, Boxes, Clock3, ReceiptText, ShoppingCart, Trash2, Users } from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"
import {
  adminApproveCancelRequest,
  adminCancelSubscription,
  adminDeleteDealer,
  adminDismissCancelRequest,
  adminExtendSubscription,
  fetchAdminBusiness,
  formatCount,
  formatTaka,
  type AdminBusinessDetail,
} from "@/lib/api"
import { useToast } from "@/components/toast"
import { useDashboardLanguage } from "./language"
import { PlanChip, PremiumCrown } from "./premium-badge"
import {
  ConfirmDialog,
  NotAuthorizedState,
  SubscriptionChip,
  formatDateTime,
  useAdminData,
} from "./admin-bits"
import {
  BTN_PRIMARY,
  CARD_SHADOW,
  EmptyState,
  ErrorState,
  Field,
  INPUT_CLASS,
  PageHeader,
  SkeletonRows,
  StatusBadge,
  formatDate,
} from "./ui-bits"

type ExtendMonths = 1 | 6 | 12

/**
 * /admin/dealers/[id] — one dealer in full: business + owner details,
 * the subscription as the backend keeps it, a manual extend form for
 * cash / offline payments, and the complete payment history (TrxID
 * claim fields included when a payment began as a claim).
 */
export function AdminDealerDetailPage({ businessId }: { businessId: string }) {
  const { lang, t } = useDashboardLanguage()
  const toast = useToast()

  const { data, error, loading, reload } = useAdminData<AdminBusinessDetail>(
    (signal) => fetchAdminBusiness(businessId, signal),
    [businessId]
  )

  const [months, setMonths] = React.useState<ExtendMonths>(1)
  const [note, setNote] = React.useState("")
  const [confirming, setConfirming] = React.useState(false)
  const [extending, setExtending] = React.useState(false)
  const [confirmingCancel, setConfirmingCancel] = React.useState(false)
  const [cancelling, setCancelling] = React.useState(false)
  const [confirmingApprove, setConfirmingApprove] = React.useState(false)
  const [requestBusy, setRequestBusy] = React.useState(false)
  const [confirmingDelete, setConfirmingDelete] = React.useState(false)
  const [deleting, setDeleting] = React.useState(false)

  if (error === "forbidden") return <NotAuthorizedState />

  const business = data?.business
  const owner = data?.owner
  const subscription = data?.subscription
  const name = business?.name ?? ""

  const periodLabel = (m: ExtendMonths) =>
    m === 1
      ? t.pages.billing.durationOne
      : m === 6
        ? t.pages.billing.durationSix
        : t.pages.billing.durationYear

  const extend = async () => {
    setExtending(true)
    try {
      await adminExtendSubscription(businessId, months, note.trim() || undefined)
      toast.success(t.admin.detail.extendedToast)
      setConfirming(false)
      setNote("")
      reload()
    } catch {
      toast.error(t.admin.detail.extendFailed)
    } finally {
      setExtending(false)
    }
  }

  const cancel = async () => {
    setCancelling(true)
    try {
      await adminCancelSubscription(businessId)
      toast.success(t.admin.detail.cancelledToast)
      setConfirmingCancel(false)
      reload()
    } catch {
      toast.error(t.admin.detail.cancelFailed)
    } finally {
      setCancelling(false)
    }
  }

  const approveRequest = async () => {
    setRequestBusy(true)
    try {
      await adminApproveCancelRequest(businessId)
      toast.success(t.admin.detail.requestApprovedToast)
      setConfirmingApprove(false)
      reload()
    } catch {
      toast.error(t.admin.detail.requestActionFailed)
    } finally {
      setRequestBusy(false)
    }
  }

  const dismissRequest = async () => {
    setRequestBusy(true)
    try {
      await adminDismissCancelRequest(businessId)
      toast.success(t.admin.detail.requestDismissedToast)
      reload()
    } catch {
      toast.error(t.admin.detail.requestActionFailed)
    } finally {
      setRequestBusy(false)
    }
  }

  const deleteDealer = async () => {
    setDeleting(true)
    try {
      await adminDeleteDealer(businessId)
      toast.success(t.admin.detail.deletedToast)
      setConfirmingDelete(false)
      reload()
    } catch {
      toast.error(t.admin.detail.deleteFailed)
    } finally {
      setDeleting(false)
    }
  }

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
      <div className="ghd-rise">
        <Link
          href="/admin/dealers"
          className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[13px] font-bold text-[#175c3a] underline-offset-4 transition-colors hover:bg-[#175c3a]/[0.06] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:text-green-300 dark:hover:bg-green-400/10"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t.admin.detail.back}
        </Link>
      </div>

      <PageHeader
        title={name || t.admin.dealers.heading}
        sub={owner?.email ?? ""}
      />

      {loading && <SkeletonRows rows={4} />}
      {error === "failed" && <ErrorState onRetry={reload} />}

      {data && business && (
        <>
          {business.status === "deleted" && (
            <div
              className="ghd-rise flex items-start gap-3 rounded-2xl bg-[#b3271e]/10 px-5 py-4 ring-1 ring-inset ring-[#b3271e]/25 dark:bg-red-400/[0.08] dark:ring-red-400/25"
              role="alert"
            >
              <Trash2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#b3271e] dark:text-red-300" aria-hidden="true" />
              <p className="text-sm leading-relaxed font-semibold text-[#7a1610] dark:text-red-200">
                {t.admin.detail.deletedBanner}
              </p>
            </div>
          )}

          {/* Dealer activity: sales / stock / staff / last active */}
          {data.activity && (
            <section className="ghd-rise grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                {
                  icon: ShoppingCart,
                  grad: "from-violet-600 to-fuchsia-500",
                  label: lang === "bn" ? "মোট বিক্রি" : "Total sales",
                  value: formatTaka(data.activity.salesTotalPoisha, lang),
                  sub: `${formatCount(data.activity.salesCount, lang)} ${lang === "bn" ? "টি বিক্রি" : "sales"} · ${lang === "bn" ? "এই মাসে" : "this month"} ${formatTaka(data.activity.salesThisMonthPoisha, lang)}`,
                },
                {
                  icon: Boxes,
                  grad: "from-orange-500 to-amber-400",
                  label: lang === "bn" ? "স্টক (ভরা / খালি)" : "Stock (full / empty)",
                  value: `${formatCount(data.activity.stock.fullQty, lang)} / ${formatCount(data.activity.stock.emptyQty, lang)}`,
                  sub: `${lang === "bn" ? "নতুন" : "New"} ${formatCount(data.activity.stock.newQty, lang)} · ${lang === "bn" ? "নষ্ট" : "Damaged"} ${formatCount(data.activity.stock.damagedQty, lang)}`,
                },
                {
                  icon: Users,
                  grad: "from-sky-500 to-cyan-400",
                  label: lang === "bn" ? "স্টাফ / কাস্টমার" : "Staff / Customers",
                  value: `${formatCount(data.activity.staffCount, lang)} / ${formatCount(data.activity.customerCount, lang)}`,
                  sub: data.isDemo ? t.admin.overview.demoBadge : t.admin.overview.realBadge,
                },
                {
                  icon: Clock3,
                  grad: "from-emerald-600 to-teal-400",
                  label: lang === "bn" ? "শেষ সক্রিয়" : "Last active",
                  value: data.activity.lastActiveAt ? formatDate(data.activity.lastActiveAt, lang) : "—",
                  sub: `${lang === "bn" ? "বাকি" : "Due"} ${formatTaka(data.activity.salesDuePoisha, lang)}`,
                },
              ].map((card) => (
                <div key={card.label} className={cn("rounded-3xl border border-border/70 bg-card p-5", CARD_SHADOW)}>
                  <span className={cn("inline-grid size-11 place-items-center rounded-[14px] bg-gradient-to-br text-white shadow-lg", card.grad)}>
                    <card.icon className="h-5 w-5" />
                  </span>
                  <p className="mt-3 truncate text-[22px] leading-none font-black tracking-tight tabular-nums">{card.value}</p>
                  <p className="mt-1.5 text-[13px] font-bold text-foreground/80">{card.label}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{card.sub}</p>
                </div>
              ))}
            </section>
          )}


          {/* Live-use proof: online, last login, today entries, 7-day timeline */}
          {data.activity && (
            <section className={cn("ghd-rise rounded-3xl border border-border/70 bg-card p-6", CARD_SHADOW)}>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-black tracking-tight">
                  {lang === "bn" ? "ব্যবহারের প্রমাণ" : "Usage proof"}
                </h2>
                <span className={cn("flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-black text-white", data.activity.online ? "bg-emerald-600" : "bg-slate-500")}>
                  <span className={cn("size-2 rounded-full bg-white", data.activity.online && "animate-pulse")} />
                  {data.activity.online ? (lang === "bn" ? "এখন অনলাইন" : "Online now") : (lang === "bn" ? "অফলাইন" : "Offline")}
                </span>
                <span className={cn("rounded-full px-2.5 py-1 text-[11px] font-black text-white", data.activity.regular ? "bg-gradient-to-r from-violet-600 to-fuchsia-500" : "bg-amber-500")}>
                  {data.activity.regular
                    ? (lang === "bn" ? "নিয়মিত ব্যবহারকারী" : "Regular user")
                    : (lang === "bn" ? "মাঝে মাঝে আসে" : "Occasional")}
                </span>
                <span className="rounded-full bg-sky-500 px-2.5 py-1 text-[11px] font-black text-white">
                  {data.isDemo ? t.admin.overview.demoBadge : t.admin.overview.realBadge}
                </span>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: lang === "bn" ? "শেষ লগইন / ঢুকেছে" : "Last login", value: data.activity.lastLoginAt ? formatDate(data.activity.lastLoginAt, lang) : "—" },
                  { label: lang === "bn" ? "শেষ সক্রিয়" : "Last seen", value: data.activity.lastActiveAt ? formatDateTime(data.activity.lastActiveAt, lang) : "—" },
                  { label: lang === "bn" ? "আজকে এন্ট্রি" : "Entries today", value: formatCount(data.activity.entriesToday ?? 0, lang) },
                  { label: lang === "bn" ? "৭ দিনে সক্রিয় দিন" : "Active days (7d)", value: `${formatCount(data.activity.activeDays7 ?? 0, lang)} / ${formatCount(7, lang)}` },
                ].map((item) => (
                  <div key={item.label} className="rounded-2xl bg-muted/60 px-4 py-3 ring-1 ring-inset ring-border/50">
                    <p className="text-[11px] font-bold tracking-wide text-muted-foreground uppercase">{item.label}</p>
                    <p className="mt-1 truncate text-sm font-black tabular-nums">{item.value}</p>
                  </div>
                ))}
              </div>
              {(data.activity.last7Days?.length ?? 0) > 0 && (
                <div className="mt-5">
                  <p className="text-xs font-black tracking-wide text-muted-foreground uppercase">
                    {lang === "bn" ? "শেষ ৭ দিনের কার্যকলাপ" : "Last 7 days activity"}
                  </p>
                  <div className="mt-3 grid grid-cols-7 gap-2">
                    {data.activity.last7Days!.map((day) => (
                      <div
                        key={day.dateKey}
                        className={cn(
                          "rounded-2xl px-2 py-3 text-center ring-1",
                          day.present || day.entries > 0
                            ? "bg-gradient-to-b from-emerald-500/15 to-violet-500/10 ring-emerald-500/40"
                            : "bg-muted/50 ring-border/60 opacity-60"
                        )}
                      >
                        <p className="text-[10px] font-black text-muted-foreground">
                          {new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", { weekday: "short", timeZone: "Asia/Dhaka" }).format(new Date(`${day.dateKey}T12:00:00+06:00`))}
                        </p>
                        <p className="mt-1 text-lg leading-none font-black tabular-nums">
                          {formatCount(day.entries, lang)}
                        </p>
                        <p className="mt-1 text-[10px] font-bold text-muted-foreground">
                          {day.present ? (lang === "bn" ? "এসেছে" : "came") : (lang === "bn" ? "আসেনি" : "absent")}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            {/* Owner + business facts */}
            <section
              className={cn("ghd-rise rounded-3xl border border-border/70 bg-card p-6", CARD_SHADOW)}
              style={{ animationDelay: "60ms" }}
            >
              <h2 className="text-base font-bold tracking-tight">{t.admin.detail.ownerTitle}</h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="shrink-0 text-muted-foreground">{t.common.name}</dt>
                  <dd className="truncate font-semibold">{owner?.name || "—"}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="shrink-0 text-muted-foreground">{t.common.email}</dt>
                  <dd className="truncate font-semibold">{owner?.email || "—"}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="shrink-0 text-muted-foreground">{t.common.phone}</dt>
                  <dd className="font-semibold tabular-nums">{owner?.phone || business.contact?.phone || "—"}</dd>
                </div>
              </dl>

              <h2 className="mt-7 text-base font-bold tracking-tight">{t.admin.detail.businessTitle}</h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="shrink-0 text-muted-foreground">{t.common.name}</dt>
                  <dd className="truncate font-semibold">{business.name}</dd>
                </div>
                {business.slug && (
                  <div className="flex items-baseline justify-between gap-4">
                    <dt className="shrink-0 text-muted-foreground">{t.pages.settings.slugLabel}</dt>
                    <dd className="truncate font-mono text-[13px] font-semibold">{business.slug}</dd>
                  </div>
                )}
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="shrink-0 text-muted-foreground">{t.pages.settings.createdLabel}</dt>
                  <dd className="font-semibold">{formatDate(business.createdAt, lang)}</dd>
                </div>
                {addressLine && (
                  <div className="flex items-baseline justify-between gap-4">
                    <dt className="shrink-0 text-muted-foreground">{t.common.address}</dt>
                    <dd className="text-right font-semibold">{addressLine}</dd>
                  </div>
                )}
              </dl>
            </section>

            {/* Subscription + manual extend */}
            <section
              className={cn("ghd-rise rounded-3xl border border-border/70 bg-card p-6", CARD_SHADOW)}
              style={{ animationDelay: "120ms" }}
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-base font-bold tracking-tight">
                  {subscription?.status === "active" && <PremiumCrown className="h-5 w-5" />}
                  {t.admin.detail.subscriptionTitle}
                </h2>
                {subscription && (
                  <span className="flex items-center gap-1.5">
                    <SubscriptionChip status={subscription.status} isTrial={subscription.isTrial} />
                    <PlanChip status={subscription.status} />
                  </span>
                )}
              </div>

              {subscription ? (
                <>
                  <p className="mt-4 text-[26px] leading-none font-black tracking-tight">
                    {subscription.status === "expired"
                      ? t.billing.statusExpired
                      : subscription.status === "cancelled"
                        ? t.billing.statusCancelled
                        : t.admin.detail.daysLeft(
                            formatCount(Math.max(0, subscription.daysLeft), lang),
                            subscription.daysLeft === 1
                          )}
                  </p>
                  <dl className="mt-4 grid grid-cols-2 gap-3">
                    <div className="rounded-2xl bg-muted/60 px-4 py-3 ring-1 ring-inset ring-border/50">
                      <dt className="text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
                        {t.admin.detail.validUntil}
                      </dt>
                      <dd className="mt-1 text-sm font-black tabular-nums">
                        {formatDate(subscription.currentPeriodEnd, lang)}
                      </dd>
                    </div>
                    <div className="rounded-2xl bg-muted/60 px-4 py-3 ring-1 ring-inset ring-border/50">
                      <dt className="text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
                        {t.admin.detail.startedOn}
                      </dt>
                      <dd className="mt-1 text-sm font-black tabular-nums">
                        {formatDate(subscription.startedAt, lang)}
                      </dd>
                    </div>
                  </dl>
                </>
              ) : (
                <p className="mt-4 text-sm text-muted-foreground">{t.admin.dealers.noSubscription}</p>
              )}

              {/* A pending cancellation request from the dealer: the
                  admin decides — approve cancels now, dismiss clears. */}
              {subscription?.cancelRequest?.status === "pending" && business.status !== "deleted" && (
                <div className="mt-6 rounded-2xl border border-[#e9a13b]/50 bg-[#e9a13b]/10 px-5 py-4 dark:border-amber-300/25 dark:bg-amber-300/[0.07]">
                  <h3 className="text-sm font-black tracking-tight text-[#9a6a14] dark:text-amber-300">
                    {t.admin.detail.cancelRequestTitle}
                  </h3>
                  <dl className="mt-3 space-y-1.5 text-sm">
                    <div className="flex items-baseline justify-between gap-4">
                      <dt className="shrink-0 text-muted-foreground">{t.admin.detail.cancelRequestReasonLabel}</dt>
                      <dd className="text-right font-semibold">
                        {subscription.cancelRequest.reason || t.admin.detail.noReason}
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-4">
                      <dt className="shrink-0 text-muted-foreground">{t.admin.detail.cancelRequestAtLabel}</dt>
                      <dd className="font-semibold tabular-nums">
                        {formatDateTime(subscription.cancelRequest.requestedAt ?? undefined, lang)}
                      </dd>
                    </div>
                  </dl>
                  <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                    <button
                      type="button"
                      disabled={requestBusy}
                      onClick={() => setConfirmingApprove(true)}
                      className="inline-flex h-10 items-center justify-center rounded-full bg-[#b3271e] px-4 text-sm font-bold text-white shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#961d16] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:translate-y-0 disabled:opacity-60 dark:bg-red-700 dark:hover:bg-red-600"
                    >
                      {t.admin.detail.approveCancelButton}
                    </button>
                    <button
                      type="button"
                      disabled={requestBusy}
                      onClick={dismissRequest}
                      className="inline-flex h-10 items-center justify-center rounded-full border border-border bg-card px-4 text-sm font-semibold shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:bg-accent hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:translate-y-0 disabled:opacity-60"
                    >
                      {t.admin.detail.dismissRequestButton}
                    </button>
                  </div>
                </div>
              )}

              {business.status !== "deleted" && (
              <div className="mt-6 border-t border-dashed border-border pt-5">
                <h3 className="text-sm font-bold tracking-tight">{t.admin.detail.extendTitle}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  {t.admin.detail.extendBody}
                </p>
                <div className="mt-4 grid grid-cols-3 gap-2" role="radiogroup" aria-label={t.admin.detail.monthsLabel}>
                  {([1, 6, 12] as ExtendMonths[]).map((option) => (
                    <button
                      key={option}
                      type="button"
                      role="radio"
                      aria-checked={months === option}
                      onClick={() => setMonths(option)}
                      className={cn(
                        "rounded-xl border px-3 py-2.5 text-sm font-bold transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                        months === option
                          ? "border-[#175c3a] bg-[#175c3a]/[0.06] text-[#175c3a] shadow-[0_0_0_1px_#175c3a] dark:border-green-500 dark:bg-green-400/[0.08] dark:text-green-300 dark:shadow-[0_0_0_1px_var(--color-green-500)]"
                          : "border-border/70 bg-background hover:border-[#175c3a]/40"
                      )}
                    >
                      {periodLabel(option)}
                    </button>
                  ))}
                </div>
                <div className="mt-4">
                  <Field label={t.admin.detail.noteLabel}>
                    <input
                      className={INPUT_CLASS}
                      value={note}
                      onChange={(event) => setNote(event.target.value)}
                    />
                  </Field>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirming(true)}
                  className={cn(BTN_PRIMARY, "mt-5 w-full sm:w-auto")}
                >
                  {t.admin.detail.extendButton}
                </button>
              </div>
              )}

              {/* Immediate cancel — the admin's own decision, no
                  request needed. Hidden once already cancelled. */}
              {business.status !== "deleted" && subscription && subscription.status !== "cancelled" && (
                <div className="mt-6 border-t border-dashed border-border pt-5">
                  <h3 className="text-sm font-bold tracking-tight">{t.admin.detail.cancelTitle}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    {t.admin.detail.cancelBody}
                  </p>
                  <button
                    type="button"
                    onClick={() => setConfirmingCancel(true)}
                    className="mt-4 inline-flex h-10 items-center justify-center rounded-full border border-[#b3271e]/30 bg-card px-4 text-sm font-semibold text-[#b3271e] shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#b3271e]/[0.06] hover:shadow-md focus-visible:outline-2 focus-visible:outline-ring active:translate-y-0 dark:border-red-400/30 dark:text-red-300 dark:hover:bg-red-400/10"
                  >
                    {t.admin.detail.cancelButton}
                  </button>
                </div>
              )}

              {/* Danger zone: soft-delete the dealer (restorable). */}
              {business.status !== "deleted" && (
                <div className="mt-6 rounded-2xl border border-[#b3271e]/25 bg-[#b3271e]/[0.04] px-5 py-4 dark:border-red-400/25 dark:bg-red-400/[0.05]">
                  <h3 className="flex items-center gap-2 text-sm font-black tracking-tight text-[#b3271e] dark:text-red-300">
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    {t.admin.detail.deleteTitle}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    {t.admin.detail.deleteBody}
                  </p>
                  <button
                    type="button"
                    onClick={() => setConfirmingDelete(true)}
                    className="mt-4 inline-flex h-10 items-center justify-center rounded-full bg-[#b3271e] px-4 text-sm font-bold text-white shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#961d16] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:translate-y-0 dark:bg-red-700 dark:hover:bg-red-600"
                  >
                    {t.admin.detail.deleteButton}
                  </button>
                </div>
              )}
            </section>
          </div>

          {/* Payments history */}
          <section className="ghd-rise" style={{ animationDelay: "180ms" }}>
            <h2 className="mb-3 text-base font-bold tracking-tight">{t.admin.detail.paymentsTitle}</h2>
            {data.payments.length === 0 ? (
              <EmptyState
                icon={ReceiptText}
                title={t.admin.detail.noPayments}
                body=""
              />
            ) : (
              <ul
                className={cn(
                  "divide-y divide-border overflow-hidden rounded-3xl border border-border/70 bg-card",
                  CARD_SHADOW
                )}
              >
                {data.payments.map((payment, index) => {
                  const methodLabel =
                    (t.common.methods as Record<string, string>)[payment.method?.toLowerCase()] ??
                    payment.method
                  // Non-claim payments carry claimStatus "none" (truthy!);
                  // only a real claim status counts. A claim payment shows
                  // ONE badge — the claim badge, like the claims page —
                  // never the payment status alongside it.
                  const isClaim = Boolean(
                    payment.claimStatus && payment.claimStatus !== "none"
                  )
                  return (
                    <li key={payment._id ?? payment.paymentId ?? `${payment.createdAt}-${index}`} className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <span className="inline-flex shrink-0 rounded-xl bg-[#175c3a]/[0.07] p-2 text-[#175c3a] ring-1 ring-inset ring-[#175c3a]/10 dark:bg-green-400/10 dark:text-green-400 dark:ring-green-400/10">
                          <ReceiptText className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold">
                            {t.pages.billing.monthsLabel(
                              formatCount(payment.months, lang),
                              payment.months === 1
                            )}
                            {methodLabel ? ` · ${methodLabel}` : ""}
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {formatDate(payment.createdAt, lang)}
                          </p>
                        </div>
                        <span className="shrink-0 font-black tabular-nums">
                          {formatTaka(payment.amountPoisha, lang)}
                        </span>
                        {!isClaim && <StatusBadge status={payment.status} />}
                      </div>
                      {(payment.payerName || payment.trxId || payment.senderNumber || isClaim) && (
                        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 pl-11 text-xs text-muted-foreground">
                          {payment.payerName && (
                            <span>
                              {t.admin.detail.payerNameLabel}:{" "}
                              <span className="font-bold text-foreground">{payment.payerName}</span>
                            </span>
                          )}
                          {payment.trxId && (
                            <span>
                              {t.admin.detail.trxIdLabel}:{" "}
                              <span className="font-mono font-bold text-foreground">{payment.trxId}</span>
                            </span>
                          )}
                          {payment.senderNumber && (
                            <span>
                              {t.admin.detail.senderLabel}:{" "}
                              <span className="font-bold text-foreground tabular-nums">{payment.senderNumber}</span>
                            </span>
                          )}
                          {isClaim && payment.claimStatus && (
                            <StatusBadge status={payment.claimStatus} />
                          )}
                          {payment.note && <span className="italic">{payment.note}</span>}
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          <ConfirmDialog
            open={confirming}
            title={t.admin.detail.extendConfirmTitle}
            body={t.admin.detail.extendConfirmBody(name, periodLabel(months).toLowerCase())}
            confirmLabel={extending ? t.admin.detail.extending : t.admin.detail.extendButton}
            busy={extending}
            onConfirm={extend}
            onCancel={() => setConfirming(false)}
          />

          <ConfirmDialog
            open={confirmingCancel}
            title={t.admin.detail.cancelConfirmTitle}
            body={t.admin.detail.cancelConfirmBody(name)}
            confirmLabel={cancelling ? t.admin.detail.cancelling : t.admin.detail.cancelButton}
            danger
            busy={cancelling}
            onConfirm={cancel}
            onCancel={() => setConfirmingCancel(false)}
          />

          <ConfirmDialog
            open={confirmingApprove}
            title={t.admin.detail.cancelConfirmTitle}
            body={t.admin.detail.cancelConfirmBody(name)}
            confirmLabel={t.admin.detail.approveCancelButton}
            danger
            busy={requestBusy}
            onConfirm={approveRequest}
            onCancel={() => setConfirmingApprove(false)}
          />

          <ConfirmDialog
            open={confirmingDelete}
            title={t.admin.detail.deleteConfirmTitle}
            body={t.admin.detail.deleteConfirmBody(name)}
            confirmLabel={deleting ? t.admin.detail.deleting : t.admin.detail.deleteButton}
            danger
            busy={deleting}
            onConfirm={deleteDealer}
            onCancel={() => setConfirmingDelete(false)}
          />
        </>
      )}
    </div>
  )
}
