"use client"

import * as React from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import {
  Ban,
  CalendarClock,
  Check,
  Clock,
  Copy,
  CreditCard,
  HandCoins,
  ReceiptText,
  ShieldCheck,
  Sparkles,
} from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"
import {
  ApiError,
  createCheckout,
  fetchSubscription,
  fetchSubscriptionPayments,
  formatCount,
  formatTaka,
  requestSubscriptionCancellation,
  submitPaymentClaim,
  withdrawSubscriptionCancellation,
  type ClaimMethod,
  type Subscription,
  type SubscriptionPayment,
} from "@/lib/api"
import { useToast } from "@/components/toast"
import { SubscriptionCelebration } from "./celebration"
import { useDashboardLanguage, type Lang } from "./language"
import { BKASH_LOGO_URI, NAGAD_LOGO_URI, ROCKET_LOGO_URI } from "./payment-logos"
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
  useApiData,
} from "./ui-bits"

/**
 * Manual-payment contact — the owner's own wallet number. bKash, Nagad
 * AND Rocket all receive on this one number; it is shown in the manual
 * panel and copied verbatim by the copy button.
 */
const PAYMENT_CONTACT = "01608941748"

/**
 * Display pricing — mirrors the landing page's single plan
 * (components/landing/pricing.tsx PRICING_CONFIG): ৳499/month, three
 * durations, 6 months −10%, 1 year −20%. Totals: ৳499 · ৳2,695 · ৳4,790.
 * The amount actually charged always comes from the backend's checkout
 * response; these figures are display + manual-panel only.
 */
const MONTHLY_PRICE_TAKA = 499
const PLAN_OPTIONS = [
  { months: 1, discount: 0 },
  { months: 6, discount: 0.1 },
  { months: 12, discount: 0.2 },
] as const

type PlanMonths = (typeof PLAN_OPTIONS)[number]["months"]

function planTotalPoisha(months: number, discount: number): number {
  return Math.round(MONTHLY_PRICE_TAKA * months * (1 - discount)) * 100
}

/** "01608 941748" — grouped for the eye; Bengali digits in Bangla mode.
 * The copy button always copies the raw PAYMENT_CONTACT digits. */
function displayPaymentNumber(lang: Lang): string {
  const grouped = `${PAYMENT_CONTACT.slice(0, 5)} ${PAYMENT_CONTACT.slice(5)}`
  if (lang !== "bn") return grouped
  const bnDigits = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"]
  return grouped.replace(/\d/g, (digit) => bnDigits[Number(digit)] ?? digit)
}

interface BillingData {
  subscription: Subscription
  payments: SubscriptionPayment[]
}

export function BillingPage() {
  const { lang, t } = useDashboardLanguage()
  const toast = useToast()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const { data, error, loading, reload } = useApiData<BillingData>(
    async (signal) => {
      const subscription = await fetchSubscription(signal)
      // History is secondary: if it fails, the page still shows the plan.
      const payments = await fetchSubscriptionPayments(signal).catch(
        () => [] as SubscriptionPayment[]
      )
      return { subscription, payments }
    },
    []
  )

  // Payment-gateway return: ?payment=success|failed|cancelled. Toast the
  // outcome, refresh plan + history, then clean the URL so a refresh or
  // a language switch never replays the message.
  const returnHandledRef = React.useRef(false)
  React.useEffect(() => {
    if (returnHandledRef.current) return
    const result = searchParams.get("payment")
    if (!result) return
    returnHandledRef.current = true
    if (result === "success") toast.success(t.pages.billing.paymentSuccess)
    else if (result === "failed") toast.error(t.pages.billing.paymentFailed)
    else if (result === "cancelled") toast.info(t.pages.billing.paymentCancelled)
    router.replace(pathname, { scroll: false })
    reload()
  }, [searchParams, pathname, router, toast, t, reload])

  const [selected, setSelected] = React.useState<PlanMonths>(1)
  const [paying, setPaying] = React.useState(false)
  const [showManual, setShowManual] = React.useState(false)
  const manualRef = React.useRef<HTMLDivElement>(null)

  const selectedOption =
    PLAN_OPTIONS.find((option) => option.months === selected) ?? PLAN_OPTIONS[0]
  const selectedTotal = planTotalPoisha(selectedOption.months, selectedOption.discount)

  const revealManual = React.useCallback(() => {
    setShowManual(true)
    // Let the panel mount, then bring it into view.
    window.setTimeout(() => {
      manualRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" })
    }, 80)
  }, [])

  const pay = async () => {
    setPaying(true)
    try {
      const session = await createCheckout(selected)
      // Full navigation to the gateway — the plan updates when the
      // gateway sends the dealer back with ?payment=success.
      window.location.href = session.paymentUrl
    } catch (checkoutError) {
      setPaying(false)
      if (
        checkoutError instanceof ApiError &&
        (checkoutError.code === "PAYMENT_NOT_CONFIGURED" || checkoutError.status === 503)
      ) {
        // Gateway not configured server-side yet — manual bKash/Nagad/Rocket.
        revealManual()
      } else {
        toast.error(t.pages.billing.checkoutFailed)
      }
    }
  }

  return (
    <div className="space-y-6">
      {/* One-time congratulations when a payment activates/extends the
          plan (self-checking; renders nothing otherwise). */}
      <SubscriptionCelebration />
      <PageHeader title={t.pages.billing.heading} sub={t.pages.billing.sub} />

      {loading && <SkeletonRows rows={3} />}
      {error && <ErrorState onRetry={reload} />}

      {!loading && !error && data && (
        <>
          {(data.subscription.status === "expired" ||
            data.subscription.status === "cancelled") && (
            <LockedNotice subscription={data.subscription} />
          )}

          <StatusCard subscription={data.subscription} onChanged={reload} />

          <section
            className={cn("ghd-rise rounded-3xl border border-border/70 bg-card p-6 sm:p-7", CARD_SHADOW)}
            style={{ animationDelay: "90ms" }}
          >
            <h2 className="text-base font-bold tracking-tight">{t.pages.billing.renewTitle}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t.pages.billing.renewSub}</p>

            <div className="mt-5 grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label={t.pages.billing.renewTitle}>
              {PLAN_OPTIONS.map((option) => (
                <DurationCard
                  key={option.months}
                  months={option.months}
                  discount={option.discount}
                  selected={selected === option.months}
                  onSelect={() => setSelected(option.months)}
                />
              ))}
            </div>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="inline-flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
                <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9a6a14] dark:text-amber-300" aria-hidden="true" />
                {t.pages.billing.firstMonthFreeNote}
              </p>
              <button
                type="button"
                onClick={pay}
                disabled={paying}
                className={cn(
                  BTN_PRIMARY,
                  "shrink-0",
                  (data?.subscription.status === "expired" ||
                    data?.subscription.status === "cancelled") &&
                    "ghd-cta-pulse"
                )}
              >
                <CreditCard className="size-4" aria-hidden="true" />
                {paying
                  ? t.pages.billing.paying
                  : t.pages.billing.payButton(formatTaka(selectedTotal, lang))}
              </button>
            </div>

            <div className="mt-4 flex justify-center sm:justify-end">
              <button
                type="button"
                onClick={() => (showManual ? setShowManual(false) : revealManual())}
                aria-expanded={showManual}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-bold text-[#175c3a] underline-offset-4 transition-colors hover:bg-[#175c3a]/[0.06] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:text-green-300 dark:hover:bg-green-400/10"
              >
                <HandCoins className="h-4 w-4" aria-hidden="true" />
                {showManual ? t.pages.billing.hideManual : t.pages.billing.payManually}
              </button>
            </div>

            {showManual && (
              <div ref={manualRef} className="ghd-rise">
                {PAYMENT_CONTACT ? (
                  <ManualPaymentPanel
                    totalPoisha={selectedTotal}
                    months={selected}
                    onClaimSubmitted={reload}
                  />
                ) : (
                  <div className="mt-5 rounded-2xl border border-[#e9a13b]/45 bg-[#e9a13b]/10 px-5 py-4 dark:border-amber-300/25 dark:bg-amber-300/[0.07]">
                    <h3 className="text-sm font-bold">{t.pages.billing.manualTitle}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-foreground/85">
                      {t.pages.billing.manualBody}
                    </p>
                    <p className="mt-3 text-base font-black tabular-nums">
                      {t.pages.billing.manualAmount(formatTaka(selectedTotal, lang))}
                    </p>
                    <p className="mt-1 text-sm font-semibold">{t.pages.billing.manualSupport}</p>
                  </div>
                )}
              </div>
            )}
          </section>

          <section className="ghd-rise" style={{ animationDelay: "180ms" }}>
            <h2 className="mb-3 text-base font-bold tracking-tight">
              {t.pages.billing.historyTitle}
            </h2>
            {data.payments.length === 0 ? (
              <EmptyState
                icon={ReceiptText}
                title={t.pages.billing.historyEmptyTitle}
                body={t.pages.billing.historyEmptyBody}
              />
            ) : (
              <ul className={cn("divide-y divide-border overflow-hidden rounded-3xl border border-border/70 bg-card", CARD_SHADOW)}>
                {data.payments.map((payment, index) => (
                  <PaymentRow key={`${payment.createdAt}-${index}`} payment={payment} />
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  )
}

/**
 * The manual-payment card — the primary way dealers pay until a gateway
 * is configured: the three genuine wallet logos on white tiles, the
 * owner's number big with one-tap copy, the exact amount for the chosen
 * duration, and three honest steps (activation is by hand, after the
 * owner verifies the TrxID).
 */
function ManualPaymentPanel({
  totalPoisha,
  months,
  onClaimSubmitted,
}: {
  totalPoisha: number
  months: PlanMonths
  onClaimSubmitted: () => void
}) {
  const { lang, t } = useDashboardLanguage()
  const toast = useToast()
  const [copied, setCopied] = React.useState(false)

  const methods = [
    { key: "bkash", logo: BKASH_LOGO_URI, imgClass: "h-8 w-auto sm:h-9" },
    { key: "nagad", logo: NAGAD_LOGO_URI, imgClass: "h-8 w-auto sm:h-9" },
    { key: "rocket", logo: ROCKET_LOGO_URI, imgClass: "h-10 w-10 rounded-[10px] sm:h-11 sm:w-11" },
  ] as const

  const copyNumber = async () => {
    try {
      await navigator.clipboard.writeText(PAYMENT_CONTACT)
    } catch {
      // Clipboard API unavailable (older browser / permissions) — fall
      // back to the classic selection trick so the tap still works.
      const area = document.createElement("textarea")
      area.value = PAYMENT_CONTACT
      area.style.position = "fixed"
      area.style.opacity = "0"
      document.body.appendChild(area)
      area.select()
      try {
        document.execCommand("copy")
      } catch {
        /* the number is on screen to copy by hand */
      }
      area.remove()
    }
    setCopied(true)
    toast.success(t.pages.billing.copiedToast)
    window.setTimeout(() => setCopied(false), 2200)
  }

  const steps = [
    t.pages.billing.manualSteps.step1(formatTaka(totalPoisha, lang)),
    t.pages.billing.manualSteps.step2,
    t.pages.billing.manualSteps.step3,
  ]

  return (
    <div className="mt-5 overflow-hidden rounded-3xl border border-[#e9a13b]/50 bg-[#e9a13b]/[0.08] shadow-[0_1px_2px_rgb(12_53_39/0.05),0_20px_40px_-20px_rgb(154_106_20/0.45)] dark:border-amber-300/25 dark:bg-amber-300/[0.06] dark:shadow-[0_1px_2px_rgb(0_0_0/0.4),0_20px_40px_-20px_rgb(0_0_0/0.8)]">
      <div className="px-5 pt-5 sm:px-7 sm:pt-6">
        <h3 className="text-center text-base font-black tracking-tight sm:text-left">
          {t.pages.billing.manualTitle}
        </h3>
        <p className="mx-auto mt-1.5 max-w-lg text-center text-sm leading-relaxed text-foreground/80 sm:mx-0 sm:text-left">
          {t.pages.billing.manualBody}
        </p>

        <p className="mt-5 text-center text-[11px] font-black tracking-[0.14em] text-foreground/60 uppercase sm:text-left">
          {t.pages.billing.methodsLabel}
        </p>
        <div className="mt-2.5 grid grid-cols-3 gap-2.5 sm:gap-3" role="list" aria-label={t.pages.billing.methodsLabel}>
          {methods.map((method) => {
            const label = (t.common.methods as Record<string, string>)[method.key] ?? method.key
            return (
              <div key={method.key} role="listitem" className="flex flex-col items-center gap-1.5">
                <div className="flex h-16 w-full items-center justify-center rounded-2xl bg-white px-2 shadow-[0_1px_2px_rgb(12_53_39/0.08),0_12px_26px_-14px_rgb(12_53_39/0.4)] ring-1 ring-black/[0.06] sm:px-3">
                  {/* Genuine brand artwork (payment-logos.ts) — white tile
                      keeps it true in both themes. */}
                  <img src={method.logo} alt={label} className={method.imgClass} loading="lazy" />
                </div>
                <span className="text-[11px] font-bold text-foreground/65">{label}</span>
              </div>
            )
          })}
        </div>
      </div>

      <div className="mt-6 border-t border-dashed border-[#9a6a14]/25 bg-card/60 px-5 py-5 sm:px-7 dark:border-amber-300/20">
        <p className="text-center text-[11px] font-black tracking-[0.14em] text-muted-foreground uppercase">
          {t.pages.billing.manualNumberLabel}
        </p>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-3">
          <p className="text-[32px] leading-none font-black tracking-[0.06em] tabular-nums min-[420px]:text-[40px]">
            {displayPaymentNumber(lang)}
          </p>
          <button
            type="button"
            onClick={copyNumber}
            className={cn(
              "inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold shadow-sm transition-all duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:translate-y-0",
              copied
                ? "bg-[#175c3a] text-white shadow-[0_10px_24px_-10px_rgb(23_92_58/0.65)] dark:bg-green-700"
                : "border border-border bg-card hover:-translate-y-0.5 hover:bg-accent hover:shadow-md"
            )}
            aria-label={t.pages.billing.copyNumber}
          >
            {copied ? (
              <Check className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4" aria-hidden="true" />
            )}
            {t.pages.billing.copyNumber}
          </button>
        </div>
        <p className="mt-3 text-center text-lg font-black tabular-nums">
          {t.pages.billing.manualAmount(formatTaka(totalPoisha, lang))}
        </p>

        <ol className="mx-auto mt-5 max-w-xl space-y-3">
          {steps.map((step, index) => (
            <li key={index} className="flex items-start gap-3 text-left">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#175c3a] text-[12px] font-black text-white shadow-sm dark:bg-green-700">
                {formatCount(index + 1, lang)}
              </span>
              <span className="text-sm leading-relaxed text-foreground/85">{step}</span>
            </li>
          ))}
        </ol>

        <ClaimForm months={months} onSubmitted={onClaimSubmitted} />
      </div>
    </div>
  )
}

/**
 * The TrxID claim form — step 3 of the manual panel, as a real form.
 * The dealer reports the Send Money they just made (method, TrxID,
 * the number it came from, for the duration picked above); the claim
 * lands in the payment history as "Pending verification" and the plan
 * extends only when the admin approves it. A TrxID submitted twice is
 * a 409 from the backend and gets its own, calmer message.
 */
function ClaimForm({
  months,
  onSubmitted,
}: {
  months: PlanMonths
  onSubmitted: () => void
}) {
  const { t } = useDashboardLanguage()
  const toast = useToast()
  const [method, setMethod] = React.useState<ClaimMethod>("bkash")
  const [payerName, setPayerName] = React.useState("")
  const [trxId, setTrxId] = React.useState("")
  const [senderNumber, setSenderNumber] = React.useState("")
  const [invalid, setInvalid] = React.useState(false)
  const [busy, setBusy] = React.useState(false)

  const methodOptions: { key: ClaimMethod; logo: string; imgClass: string }[] = [
    { key: "bkash", logo: BKASH_LOGO_URI, imgClass: "h-7 w-auto" },
    { key: "nagad", logo: NAGAD_LOGO_URI, imgClass: "h-7 w-auto" },
    { key: "rocket", logo: ROCKET_LOGO_URI, imgClass: "h-9 w-9 rounded-[8px]" },
  ]

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const name = payerName.trim()
    const trx = trxId.trim()
    const sender = senderNumber.replace(/[\s-]/g, "")
    if (!name || trx.length < 6 || !/^01\d{9}$/.test(sender)) {
      setInvalid(true)
      return
    }
    setInvalid(false)
    setBusy(true)
    try {
      await submitPaymentClaim({ months, method, payerName: name, trxId: trx, senderNumber: sender })
      toast.success(t.pages.billing.claimSubmittedToast)
      setPayerName("")
      setTrxId("")
      setSenderNumber("")
      onSubmitted()
    } catch (claimError) {
      if (
        claimError instanceof ApiError &&
        (claimError.status === 409 || claimError.code === "CLAIM_DUPLICATE")
      ) {
        toast.error(t.pages.billing.claimDuplicateToast)
      } else {
        toast.error(t.pages.billing.claimFailedToast)
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      onSubmit={submit}
      className="mx-auto mt-7 max-w-xl border-t border-dashed border-[#9a6a14]/25 pt-6 dark:border-amber-300/20"
    >
      <h4 className="text-center text-sm font-black tracking-tight sm:text-left">
        {t.pages.billing.claimTitle}
      </h4>
      <p className="mx-auto mt-1.5 text-center text-sm leading-relaxed text-foreground/80 sm:mx-0 sm:text-left">
        {t.pages.billing.claimBody}
      </p>

      {/* The payer's NAME comes first — it is the first thing the
          owner matches against the wallet, before the TrxID. */}
      <div className="mt-5 text-left">
        <Field label={t.pages.billing.payerNameLabel}>
          <input
            className={cn(INPUT_CLASS, "bg-card")}
            value={payerName}
            onChange={(event) => setPayerName(event.target.value)}
            placeholder={t.pages.billing.payerNamePlaceholder}
            autoComplete="name"
            maxLength={80}
            aria-invalid={invalid}
          />
        </Field>
      </div>

      <p className="mt-5 text-[13px] font-semibold text-foreground/85">
        {t.pages.billing.claimMethodLabel}
      </p>
      <div className="mt-2 grid grid-cols-3 gap-2.5" role="radiogroup" aria-label={t.pages.billing.claimMethodLabel}>
        {methodOptions.map((option) => {
          const label = (t.common.methods as Record<string, string>)[option.key] ?? option.key
          const isSelected = method === option.key
          return (
            <button
              key={option.key}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => setMethod(option.key)}
              className={cn(
                "flex flex-col items-center gap-1.5 rounded-2xl p-2 transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                isSelected
                  ? "bg-white shadow-[0_0_0_2px_#175c3a,0_12px_26px_-14px_rgb(12_53_39/0.45)] dark:shadow-[0_0_0_2px_var(--color-green-500),0_12px_26px_-14px_rgb(0_0_0/0.8)]"
                  : "bg-white/70 ring-1 ring-black/[0.06] hover:bg-white hover:shadow-md"
              )}
            >
              <span className="flex h-10 items-center justify-center">
                <img src={option.logo} alt={label} className={option.imgClass} loading="lazy" />
              </span>
              <span className="text-[11px] font-bold text-[#221a08]">{label}</span>
            </button>
          )
        })}
      </div>

      <div className="mt-4 grid gap-3 text-left sm:grid-cols-2">
        <Field label={t.pages.billing.trxIdLabel}>
          <input
            className={cn(INPUT_CLASS, "bg-card font-mono tracking-wide")}
            value={trxId}
            onChange={(event) => setTrxId(event.target.value)}
            placeholder={t.pages.billing.trxIdPlaceholder}
            autoComplete="off"
            aria-invalid={invalid}
          />
        </Field>
        <Field label={t.pages.billing.senderLabel}>
          <input
            className={cn(INPUT_CLASS, "bg-card tabular-nums")}
            value={senderNumber}
            onChange={(event) => setSenderNumber(event.target.value)}
            placeholder={t.pages.billing.senderPlaceholder}
            inputMode="tel"
            autoComplete="tel"
            aria-invalid={invalid}
          />
        </Field>
      </div>

      {invalid && (
        <p className="mt-3 text-left text-xs font-semibold text-[#b3271e] dark:text-red-300">
          {t.pages.billing.claimInvalid}
        </p>
      )}

      <button type="submit" disabled={busy} className={cn(BTN_PRIMARY, "mt-5 w-full")}>
        {busy ? t.pages.billing.claimSubmitting : t.pages.billing.claimSubmit}
      </button>
    </form>
  )
}

/**
 * The locked-state notice — shown ONLY when the plan has expired or
 * was admin-cancelled (the state where every other screen is frozen).
 * A designed card, not a system banner: a brand-toned shimmer rides
 * the top edge, the clock/ban icon breathes in a pulse ring, and the
 * copy settles in line by line — the honest message being "paused,
 * not lost": the date it ended, the reassurance that every record is
 * safe, and the way back (renew below, or call/WhatsApp the owner).
 * The date always comes from the subscription DTO, never hard-coded.
 */
function LockedNotice({ subscription }: { subscription: Subscription }) {
  const { lang, t } = useDashboardLanguage()
  const cancelled = subscription.status === "cancelled"
  const endDate = formatDate(subscription.currentPeriodEnd, lang)
  const Icon = cancelled ? Ban : Clock

  return (
    <section
      className="ghd-rise relative overflow-hidden rounded-3xl border border-[#e9a13b]/55 bg-[#e9a13b]/[0.08] shadow-[0_1px_2px_rgb(12_53_39/0.05),0_24px_48px_-24px_rgb(154_106_20/0.55)] dark:border-amber-300/30 dark:bg-amber-300/[0.06] dark:shadow-[0_1px_2px_rgb(0_0_0/0.4),0_24px_48px_-24px_rgb(0_0_0/0.8)]"
      role="alert"
    >
      <div className="ghd-lock-shimmer h-1.5 w-full" aria-hidden="true" />
      <div className="p-6 sm:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <span className="ghd-lock-pulse inline-flex shrink-0 self-start rounded-full bg-[#b3271e]/10 p-3 text-[#b3271e] ring-1 ring-inset ring-[#b3271e]/20 dark:bg-red-400/10 dark:text-red-300 dark:ring-red-400/25">
            <Icon className="h-6 w-6" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2
              className="ghd-lock-line text-lg font-black tracking-tight sm:text-xl"
              style={{ animationDelay: "80ms" }}
            >
              {cancelled ? t.pages.billing.lockedCancelledTitle : t.pages.billing.lockedExpiredTitle}
            </h2>
            <p
              className="ghd-lock-line mt-2 text-sm leading-relaxed text-foreground/85"
              style={{ animationDelay: "180ms" }}
            >
              {cancelled
                ? t.pages.billing.lockedCancelledBody(endDate)
                : t.pages.billing.lockedExpiredBody(endDate)}
            </p>
            <p
              className="ghd-lock-line mt-3 flex items-start gap-2 text-sm leading-relaxed font-semibold text-[#175c3a] dark:text-green-300"
              style={{ animationDelay: "280ms" }}
            >
              <ShieldCheck className="mt-0.5 h-4.5 w-4.5 shrink-0" aria-hidden="true" />
              {t.pages.billing.lockedDataSafe}
            </p>
            <p
              className="ghd-lock-line mt-2 text-sm leading-relaxed text-foreground/85"
              style={{ animationDelay: "360ms" }}
            >
              {cancelled ? t.pages.billing.lockedCancelledRenewLine : t.pages.billing.lockedRenewLine}
            </p>
            <p
              className="ghd-lock-line mt-3 text-sm font-bold tabular-nums"
              style={{ animationDelay: "440ms" }}
            >
              {t.pages.billing.lockedHelp(displayPaymentNumber(lang))}
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

function StatusCard({
  subscription,
  onChanged,
}: {
  subscription: Subscription
  onChanged: () => void
}) {
  const { lang, t } = useDashboardLanguage()
  const toast = useToast()
  const expired = subscription.status === "expired"
  const cancelled = subscription.status === "cancelled"
  const locked = expired || cancelled
  const trial = subscription.isTrial || subscription.status === "trial"

  // Progress through the current period, from the backend's own dates.
  const startMs = new Date(subscription.startedAt).getTime()
  const endMs = new Date(subscription.currentPeriodEnd).getTime()
  const totalDays =
    Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs
      ? Math.max(1, Math.round((endMs - startMs) / 86_400_000))
      : Math.max(1, subscription.daysLeft)
  const fraction = locked
    ? 0
    : Math.min(1, Math.max(0, subscription.daysLeft / totalDays))

  // Ring geometry — the arc sweeps from empty to `fraction` on mount
  // (dashboard.css .ghd-ring-arc, driven by the two custom properties).
  const RING_R = 52
  const RING_C = 2 * Math.PI * RING_R
  const ringStroke = locked || subscription.daysLeft <= 1
    ? "stroke-[#b3271e] dark:stroke-red-400"
    : subscription.daysLeft <= 4
      ? "stroke-[#e9a13b]"
      : "stroke-[#175c3a] dark:stroke-green-400"

  // Cancellation-request state (dealer asks; the platform owner decides).
  const [confirmingCancel, setConfirmingCancel] = React.useState(false)
  const [cancelReason, setCancelReason] = React.useState("")
  const [requesting, setRequesting] = React.useState(false)
  const [withdrawing, setWithdrawing] = React.useState(false)

  const sendCancelRequest = async () => {
    setRequesting(true)
    try {
      await requestSubscriptionCancellation(cancelReason.trim() || undefined)
      toast.success(t.pages.billing.requestCancelSentToast)
      setConfirmingCancel(false)
      setCancelReason("")
      onChanged()
    } catch {
      toast.error(t.pages.billing.requestCancelFailedToast)
    } finally {
      setRequesting(false)
    }
  }

  const withdraw = async () => {
    setWithdrawing(true)
    try {
      await withdrawSubscriptionCancellation()
      toast.success(t.pages.billing.withdrawnToast)
      onChanged()
    } catch {
      toast.error(t.pages.billing.withdrawFailedToast)
    } finally {
      setWithdrawing(false)
    }
  }

  return (
    <section
      className={cn(
        "ghd-rise rounded-3xl border border-border/70 bg-card p-6 shadow-[0_1px_2px_rgb(12_53_39/0.05),0_24px_48px_-20px_rgb(12_53_39/0.3)] sm:p-8 dark:shadow-[0_1px_2px_rgb(0_0_0/0.4),0_24px_48px_-20px_rgb(0_0_0/0.75)]"
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 className="flex items-center gap-2.5 text-base font-bold tracking-tight">
          <span className="inline-flex rounded-xl bg-[#175c3a]/10 p-2 text-[#175c3a] ring-1 ring-inset ring-[#175c3a]/10 dark:bg-green-400/10 dark:text-green-400">
            <CalendarClock className="h-4 w-4" aria-hidden="true" />
          </span>
          {t.pages.billing.statusTitle}
        </h2>
        {trial ? (
          <span className="ghd-shine inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#e9a13b]/15 px-3 py-1.5 text-[11px] font-black tracking-wide text-[#9a6a14] ring-1 ring-inset ring-[#e9a13b]/30 dark:text-amber-300 dark:ring-amber-300/25">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {t.pages.billing.trialBadge}
          </span>
        ) : cancelled ? (
          <span className="inline-flex shrink-0 items-center rounded-full bg-[#b3271e]/10 px-3 py-1.5 text-[11px] font-black tracking-wide text-[#b3271e] ring-1 ring-inset ring-[#b3271e]/20 dark:bg-red-400/10 dark:text-red-300 dark:ring-red-400/20">
            {t.billing.statusCancelled}
          </span>
        ) : expired ? (
          <span className="inline-flex shrink-0 items-center rounded-full bg-[#b3271e]/10 px-3 py-1.5 text-[11px] font-black tracking-wide text-[#b3271e] ring-1 ring-inset ring-[#b3271e]/20 dark:bg-red-400/10 dark:text-red-300 dark:ring-red-400/20">
            {t.billing.statusExpired}
          </span>
        ) : (
          <span className="inline-flex shrink-0 items-center rounded-full bg-[#175c3a]/12 px-3 py-1.5 text-[11px] font-black tracking-wide text-[#175c3a] ring-1 ring-inset ring-[#175c3a]/20 dark:bg-green-400/10 dark:text-green-300 dark:ring-green-400/20">
            {t.billing.statusActive}
          </span>
        )}
      </div>

      <div className="mt-6 flex flex-col items-center gap-6 text-center sm:flex-row sm:gap-8 sm:text-left">
        <div
          className="relative h-32 w-32 shrink-0"
          role="progressbar"
          aria-valuenow={Math.round(fraction * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={t.pages.billing.statusTitle}
        >
          <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90">
            <circle
              cx="64"
              cy="64"
              r={RING_R}
              fill="none"
              strokeWidth="10"
              className="stroke-[#e9e2cd] dark:stroke-white/10"
            />
            <circle
              cx="64"
              cy="64"
              r={RING_R}
              fill="none"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={RING_C}
              className={cn("ghd-ring-arc", ringStroke)}
              style={
                {
                  "--ring-circ": RING_C,
                  "--ring-offset": RING_C * (1 - fraction),
                  strokeDashoffset: RING_C * (1 - fraction),
                } as React.CSSProperties
              }
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            {locked ? (
              <span className="px-3 text-sm leading-tight font-black text-[#b3271e] dark:text-red-300">
                {cancelled ? t.billing.statusCancelled : t.billing.statusExpired}
              </span>
            ) : (
              <>
                <span className="text-[34px] leading-none font-black tracking-tight tabular-nums">
                  {formatCount(Math.max(0, subscription.daysLeft), lang)}
                </span>
                <span className="mt-1 text-[11px] font-bold tracking-wide text-muted-foreground">
                  {t.billing.daysLabel("", subscription.daysLeft === 1).trim() ||
                    t.pages.billing.daysRemaining(
                      formatCount(Math.max(0, subscription.daysLeft), lang),
                      subscription.daysLeft === 1
                    )}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-[24px] leading-snug font-black tracking-tight sm:text-[28px]">
            {cancelled
              ? t.billing.statusCancelled
              : expired
                ? t.billing.statusExpired
                : t.pages.billing.daysRemaining(
                    formatCount(Math.max(0, subscription.daysLeft), lang),
                    subscription.daysLeft === 1
                  )}
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground sm:mx-0">
            {cancelled
              ? t.pages.billing.statusCancelledNote
              : expired
                ? t.pages.billing.expiredNote
                : trial
                  ? t.pages.billing.trialNote
                  : t.pages.billing.activeNote}
          </p>
          <dl className="mx-auto mt-5 grid max-w-md grid-cols-2 gap-3 sm:mx-0">
            <div className="rounded-2xl bg-muted/60 px-4 py-3 ring-1 ring-inset ring-border/50">
              <dt className="text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
                {t.pages.billing.validUntil}
              </dt>
              <dd className="mt-1 text-sm font-black tabular-nums">
                {formatDate(subscription.currentPeriodEnd, lang)}
              </dd>
            </div>
            <div className="rounded-2xl bg-muted/60 px-4 py-3 ring-1 ring-inset ring-border/50">
              <dt className="text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
                {t.pages.billing.startedOn}
              </dt>
              <dd className="mt-1 text-sm font-black tabular-nums">
                {formatDate(subscription.startedAt, lang)}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Cancellation is the platform owner's decision, never the
          dealer's: a running plan offers a REQUEST (with an optional
          reason); a pending request shows its state with a way back. */}
      {!locked &&
        (subscription.cancelRequest?.status === "pending" ? (
          <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-[#e9a13b]/45 bg-[#e9a13b]/10 px-5 py-4 sm:flex-row sm:items-center dark:border-amber-300/25 dark:bg-amber-300/[0.07]">
            <div className="min-w-0 flex-1">
              <span className="inline-flex items-center rounded-full bg-[#e9a13b]/20 px-2.5 py-1 text-[11px] font-black tracking-wide text-[#9a6a14] ring-1 ring-inset ring-[#e9a13b]/35 dark:text-amber-300 dark:ring-amber-300/25">
                {t.pages.billing.cancelPendingChip}
              </span>
              <p className="mt-2 text-sm leading-relaxed text-foreground/85">
                {t.pages.billing.cancelPendingNote}
              </p>
            </div>
            <button
              type="button"
              disabled={withdrawing}
              onClick={withdraw}
              className="inline-flex h-10 shrink-0 items-center justify-center rounded-full border border-border bg-card px-4 text-sm font-semibold shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:bg-accent hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:translate-y-0 disabled:opacity-60"
            >
              {t.pages.billing.withdrawCancel}
            </button>
          </div>
        ) : confirmingCancel ? (
          <div className="ghd-rise mt-6 rounded-2xl border border-[#b3271e]/25 bg-[#b3271e]/[0.05] px-5 py-4 dark:border-red-400/25 dark:bg-red-400/[0.06]">
            <h3 className="text-sm font-black tracking-tight">{t.pages.billing.requestCancelTitle}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-foreground/85">
              {t.pages.billing.requestCancelBody}
            </p>
            <div className="mt-4 text-left">
              <Field label={t.pages.billing.requestCancelReasonLabel}>
                <input
                  className={cn(INPUT_CLASS, "bg-card")}
                  value={cancelReason}
                  onChange={(event) => setCancelReason(event.target.value)}
                  placeholder={t.pages.billing.requestCancelReasonPlaceholder}
                  maxLength={200}
                />
              </Field>
            </div>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setConfirmingCancel(false)}
                className="inline-flex h-10 items-center justify-center rounded-full px-4 text-sm font-semibold transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
              >
                {t.billing.dismiss}
              </button>
              <button
                type="button"
                disabled={requesting}
                onClick={sendCancelRequest}
                className="inline-flex h-10 items-center justify-center rounded-full bg-[#b3271e] px-4 text-sm font-bold text-white shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#961d16] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:translate-y-0 disabled:opacity-60 dark:bg-red-700 dark:hover:bg-red-600"
              >
                {requesting ? t.pages.billing.requestCancelSubmitting : t.pages.billing.requestCancelSubmit}
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-6 border-t border-dashed border-border pt-4 text-center sm:text-right">
            <button
              type="button"
              onClick={() => setConfirmingCancel(true)}
              className="inline-flex items-center rounded-full px-3 py-1.5 text-[13px] font-bold text-[#b3271e] underline-offset-4 transition-colors hover:bg-[#b3271e]/[0.06] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:text-red-300 dark:hover:bg-red-400/10"
            >
              {t.pages.billing.requestCancel}
            </button>
          </div>
        ))}
    </section>
  )
}

function DurationCard({
  months,
  discount,
  selected,
  onSelect,
}: {
  months: PlanMonths
  discount: number
  selected: boolean
  onSelect: () => void
}) {
  const { lang, t } = useDashboardLanguage()
  const total = planTotalPoisha(months, discount)
  const perMonth = Math.round(total / months)
  const label =
    months === 1
      ? t.pages.billing.durationOne
      : months === 6
        ? t.pages.billing.durationSix
        : t.pages.billing.durationYear

  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        "relative rounded-2xl border p-4 text-left transition-all duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        selected
          ? "-translate-y-0.5 border-[#175c3a] bg-[#175c3a]/[0.05] shadow-[0_0_0_1px_#175c3a,0_18px_36px_-16px_rgb(12_53_39/0.45)] dark:border-green-500 dark:bg-green-400/[0.06] dark:shadow-[0_0_0_1px_var(--color-green-500),0_18px_36px_-16px_rgb(0_0_0/0.7)]"
          : "border-border/70 bg-background hover:-translate-y-0.5 hover:border-[#175c3a]/40 hover:shadow-md"
      )}
    >
      {selected && (
        <span className="absolute -top-2.5 left-3 inline-flex items-center gap-1 rounded-full bg-[#175c3a] px-2 py-0.5 text-[10px] font-black tracking-wide text-white shadow-sm dark:bg-green-600">
          <Check className="h-3 w-3" aria-hidden="true" />
          {t.pages.billing.selectedLabel}
        </span>
      )}
      {months === 12 && (
        <span className="absolute -top-2.5 right-3 rounded-full bg-[#e9a13b] px-2.5 py-0.5 text-[10px] font-black tracking-wide text-[#221a08] shadow-sm">
          {t.pages.billing.bestValue}
        </span>
      )}
      <span className="flex items-center justify-between gap-2">
        <span className="text-sm font-bold">{label}</span>
        {discount > 0 && (
          <span className="rounded-full bg-[#b3271e]/10 px-2 py-0.5 text-[11px] font-black text-[#b3271e] ring-1 ring-inset ring-[#b3271e]/20 dark:bg-red-400/10 dark:text-red-300 dark:ring-red-400/20">
            {t.pages.billing.saveBadge(`${formatCount(Math.round(discount * 100), lang)}%`)}
          </span>
        )}
      </span>
      <span className="mt-3 block text-[24px] leading-none font-black tracking-tight tabular-nums">
        {formatTaka(total, lang)}
      </span>
      <span className="mt-1.5 block text-xs text-muted-foreground">
        {t.pages.billing.perMonth(formatTaka(perMonth, lang))}
      </span>
    </button>
  )
}

const METHOD_DOTS: Record<string, string> = {
  bkash: "#e2136e",
  nagad: "#f6921e",
  rocket: "#8c3494",
}

function PaymentRow({ payment }: { payment: SubscriptionPayment }) {
  const { lang, t } = useDashboardLanguage()
  const methodKey = payment.method.toLowerCase()
  const methodLabel =
    (t.common.methods as Record<string, string>)[methodKey] ?? payment.method
  const dot = METHOD_DOTS[methodKey]
  return (
    <li className="flex items-center gap-3 px-5 py-4 transition-colors duration-200 hover:bg-accent/40">
      <span className="inline-flex shrink-0 rounded-xl bg-[#175c3a]/[0.07] p-2 text-[#175c3a] ring-1 ring-inset ring-[#175c3a]/10 dark:bg-green-400/10 dark:text-green-400 dark:ring-green-400/10">
        <ReceiptText className="h-4 w-4" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold">
          {t.pages.billing.monthsLabel(
            formatCount(payment.months, lang),
            payment.months === 1
          )}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {formatDate(payment.createdAt, lang)}
        </p>
        {payment.claimStatus === "pending" && (
          <span className="mt-1.5 inline-flex items-center rounded-full bg-[#e9a13b]/15 px-2 py-0.5 text-[10px] font-black tracking-wide text-[#9a6a14] ring-1 ring-inset ring-[#e9a13b]/30 dark:bg-amber-300/10 dark:text-amber-300 dark:ring-amber-300/25">
            {t.pages.billing.claimPendingChip}
          </span>
        )}
        {payment.claimStatus === "rejected" && (
          <span className="mt-1.5 inline-flex items-center rounded-full bg-[#b3271e]/10 px-2 py-0.5 text-[10px] font-black tracking-wide text-[#b3271e] ring-1 ring-inset ring-[#b3271e]/20 dark:bg-red-400/10 dark:text-red-300 dark:ring-red-400/20">
            {t.pages.billing.claimRejectedChip}
          </span>
        )}
      </div>
      <span className="hidden shrink-0 items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-[11px] font-bold text-foreground/70 ring-1 ring-inset ring-border min-[480px]:inline-flex">
        {dot && (
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: dot }}
            aria-hidden="true"
          />
        )}
        {methodLabel}
      </span>
      <span className="shrink-0 font-black tabular-nums">
        {formatTaka(payment.amountPoisha, lang)}
      </span>
      <StatusBadge status={payment.status} />
    </li>
  )
}
