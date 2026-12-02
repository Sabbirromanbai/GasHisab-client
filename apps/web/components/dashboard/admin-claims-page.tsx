"use client"

import * as React from "react"
import { Check, ClipboardCheck, Copy, History, Inbox } from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"
import {
  approveClaim,
  fetchAdminClaims,
  formatCount,
  formatTaka,
  rejectClaim,
  type AdminClaim,
} from "@/lib/api"
import { useToast } from "@/components/toast"
import { useDashboardLanguage } from "./language"
import { BKASH_LOGO_URI, NAGAD_LOGO_URI, ROCKET_LOGO_URI } from "./payment-logos"
import {
  ConfirmDialog,
  NotAuthorizedState,
  formatDateTime,
  useAdminData,
} from "./admin-bits"
import {
  BTN_PRIMARY,
  CARD_SHADOW,
  EmptyState,
  ErrorState,
  INPUT_CLASS,
  PageHeader,
  SkeletonRows,
  StatusBadge,
} from "./ui-bits"

const METHOD_LOGOS: Record<string, { logo: string; imgClass: string }> = {
  bkash: { logo: BKASH_LOGO_URI, imgClass: "h-7 w-auto" },
  nagad: { logo: NAGAD_LOGO_URI, imgClass: "h-7 w-auto" },
  rocket: { logo: ROCKET_LOGO_URI, imgClass: "h-9 w-9 rounded-[8px]" },
}

type ClaimsView = "pending" | "history"

/**
 * /admin/claims — the manual-payment verification queue. A dealer who
 * Send-Money'd the owner submits a TrxID claim from the billing page;
 * here the admin matches it against the wallet and approves (the plan
 * extends) or rejects it. History keeps the decided claims auditable.
 */
export function AdminClaimsPage() {
  const { lang, t } = useDashboardLanguage()
  const toast = useToast()
  const [view, setView] = React.useState<ClaimsView>("pending")

  const { data, error, loading, reload } = useAdminData<AdminClaim[]>(
    async (signal) => {
      if (view === "pending") return fetchAdminClaims("pending", signal)
      const [approved, rejected] = await Promise.all([
        fetchAdminClaims("approved", signal).catch(() => [] as AdminClaim[]),
        fetchAdminClaims("rejected", signal).catch(() => [] as AdminClaim[]),
      ])
      const withStatus = [
        ...approved.map((claim) => ({ ...claim, claimStatus: claim.claimStatus ?? "approved" })),
        ...rejected.map((claim) => ({ ...claim, claimStatus: claim.claimStatus ?? "rejected" })),
      ]
      return withStatus.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    },
    [view]
  )

  const [dialogClaim, setDialogClaim] = React.useState<AdminClaim | null>(null)
  const [dialogKind, setDialogKind] = React.useState<"approve" | "reject" | null>(null)
  const [rejectNote, setRejectNote] = React.useState("")
  const [acting, setActing] = React.useState(false)

  if (error === "forbidden") return <NotAuthorizedState />

  const openDialog = (claim: AdminClaim, kind: "approve" | "reject") => {
    setDialogClaim(claim)
    setDialogKind(kind)
    setRejectNote("")
  }

  const closeDialog = () => {
    setDialogClaim(null)
    setDialogKind(null)
  }

  const act = async () => {
    if (!dialogClaim || !dialogKind) return
    setActing(true)
    try {
      if (dialogKind === "approve") {
        await approveClaim(dialogClaim.paymentId)
        toast.success(t.admin.claims.approvedToast)
      } else {
        await rejectClaim(dialogClaim.paymentId, rejectNote.trim() || undefined)
        toast.success(t.admin.claims.rejectedToast)
      }
      closeDialog()
      reload()
    } catch {
      toast.error(t.admin.claims.actionFailed)
    } finally {
      setActing(false)
    }
  }

  const tabs: { key: ClaimsView; label: string; icon: typeof Inbox }[] = [
    { key: "pending", label: t.admin.claims.pendingTab, icon: Inbox },
    { key: "history", label: t.admin.claims.historyTab, icon: History },
  ]

  return (
    <div className="space-y-6">
      <PageHeader title={t.admin.claims.heading} sub={t.admin.claims.sub} />

      <div
        className="ghd-rise inline-flex rounded-full border border-border bg-card p-1"
        role="tablist"
        aria-label={t.admin.claims.heading}
      >
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={view === tab.key}
            onClick={() => setView(tab.key)}
            className={cn(
              "inline-flex h-9 items-center gap-2 rounded-full px-4 text-sm font-bold transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              view === tab.key
                ? "bg-[#175c3a] text-white shadow-[0_8px_20px_-8px_rgb(23_92_58/0.7)] dark:bg-green-700"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <tab.icon className="h-4 w-4" aria-hidden="true" />
            {tab.label}
          </button>
        ))}
      </div>

      {loading && <SkeletonRows rows={3} />}
      {error === "failed" && <ErrorState onRetry={reload} />}

      {data && data.length === 0 && (
        <EmptyState
          icon={ClipboardCheck}
          title={view === "pending" ? t.admin.claims.emptyTitle : t.admin.claims.historyEmptyTitle}
          body={view === "pending" ? t.admin.claims.emptyBody : t.admin.claims.historyEmptyBody}
        />
      )}

      {data && data.length > 0 && (
        <ul className="space-y-4" role="list">
          {data.map((claim, index) => (
            <ClaimCard
              key={claim.paymentId}
              claim={claim}
              index={index}
              actionable={view === "pending"}
              onApprove={() => openDialog(claim, "approve")}
              onReject={() => openDialog(claim, "reject")}
            />
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={dialogClaim !== null && dialogKind === "approve"}
        title={t.admin.claims.approveConfirmTitle}
        body={
          dialogClaim
            ? t.admin.claims.approveConfirmBody(
                dialogClaim.businessName,
                formatTaka(dialogClaim.amountPoisha, lang),
                t.pages.billing.monthsLabel(
                  formatCount(dialogClaim.months, lang),
                  dialogClaim.months === 1
                )
              )
            : undefined
        }
        confirmLabel={t.admin.claims.approve}
        busy={acting}
        onConfirm={act}
        onCancel={closeDialog}
      />

      <ConfirmDialog
        open={dialogClaim !== null && dialogKind === "reject"}
        title={t.admin.claims.rejectTitle}
        body={t.admin.claims.rejectBody}
        confirmLabel={t.admin.claims.rejectConfirm}
        danger
        busy={acting}
        onConfirm={act}
        onCancel={closeDialog}
      >
        <div className="mt-4">
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-semibold text-foreground/85">
              {t.admin.claims.rejectNoteLabel}
            </span>
            <input
              className={INPUT_CLASS}
              value={rejectNote}
              onChange={(event) => setRejectNote(event.target.value)}
            />
          </label>
        </div>
      </ConfirmDialog>
    </div>
  )
}

function ClaimCard({
  claim,
  index,
  actionable,
  onApprove,
  onReject,
}: {
  claim: AdminClaim
  index: number
  actionable: boolean
  onApprove: () => void
  onReject: () => void
}) {
  const { lang, t } = useDashboardLanguage()
  const toast = useToast()
  const [copied, setCopied] = React.useState(false)

  const methodKey = claim.method?.toLowerCase()
  const methodArt = METHOD_LOGOS[methodKey]
  const methodLabel =
    (t.common.methods as Record<string, string>)[methodKey] ?? claim.method

  const copyTrxId = async () => {
    try {
      await navigator.clipboard.writeText(claim.trxId)
    } catch {
      const area = document.createElement("textarea")
      area.value = claim.trxId
      area.style.position = "fixed"
      area.style.opacity = "0"
      document.body.appendChild(area)
      area.select()
      try {
        document.execCommand("copy")
      } catch {
        /* the TrxID is on screen to copy by hand */
      }
      area.remove()
    }
    setCopied(true)
    toast.success(t.pages.billing.copiedToast)
    window.setTimeout(() => setCopied(false), 2200)
  }

  const details: { label: string; value: React.ReactNode }[] = [
    {
      // The payer's name leads — it is the first thing matched
      // against the wallet, ahead of the TrxID itself.
      label: t.admin.detail.payerNameLabel,
      value: <span className="text-[15px] font-black">{claim.payerName || "—"}</span>,
    },
    {
      label: t.pages.billing.claimMethodLabel,
      value: methodArt ? (
        <span className="inline-flex items-center gap-2">
          <span className="inline-flex h-9 items-center justify-center rounded-lg bg-white px-2 ring-1 ring-black/[0.06]">
            <img src={methodArt.logo} alt={methodLabel} className={methodArt.imgClass} loading="lazy" />
          </span>
          <span className="font-bold">{methodLabel}</span>
        </span>
      ) : (
        <span className="font-bold">{methodLabel}</span>
      ),
    },
    {
      label: t.admin.detail.trxIdLabel,
      value: (
        <span className="inline-flex items-center gap-2">
          <span className="font-mono text-[15px] font-black tracking-wide">{claim.trxId}</span>
          <button
            type="button"
            onClick={copyTrxId}
            aria-label={t.pages.billing.copyNumber}
            className={cn(
              "inline-flex h-7 w-7 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-ring",
              copied ? "bg-[#175c3a] text-white dark:bg-green-700" : "bg-muted hover:bg-accent"
            )}
          >
            {copied ? (
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </span>
      ),
    },
    {
      label: t.admin.detail.senderLabel,
      value: <span className="font-bold tabular-nums">{claim.senderNumber}</span>,
    },
    {
      label: t.admin.detail.monthsLabel,
      value: (
        <span className="font-bold">
          {t.pages.billing.monthsLabel(formatCount(claim.months, lang), claim.months === 1)}
        </span>
      ),
    },
    {
      label: t.admin.claims.submittedLabel,
      value: <span className="font-bold">{formatDateTime(claim.createdAt, lang)}</span>,
    },
  ]

  return (
    <li
      className={cn("ghd-rise rounded-3xl border border-border/70 bg-card p-5 sm:p-6", CARD_SHADOW)}
      style={{ animationDelay: `${Math.min(index, 5) * 60}ms` }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-base font-black tracking-tight">{claim.businessName}</h3>
          <p className="mt-0.5 truncate text-sm text-muted-foreground">
            {claim.ownerName}
            {claim.ownerPhone ? ` · ${claim.ownerPhone}` : ""}
            {` · ${claim.ownerEmail}`}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2.5">
          {!actionable && claim.claimStatus && <StatusBadge status={claim.claimStatus} />}
          <span className="text-xl font-black tracking-tight tabular-nums">
            {formatTaka(claim.amountPoisha, lang)}
          </span>
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        {details.map((detail) => (
          <div key={detail.label} className="rounded-2xl bg-muted/50 px-3.5 py-3 dark:bg-white/[0.04]">
            <dt className="text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
              {detail.label}
            </dt>
            <dd className="mt-1.5 flex min-h-9 items-center text-sm">{detail.value}</dd>
          </div>
        ))}
      </dl>

      {claim.note && (
        <p className="mt-3 text-sm text-muted-foreground italic">{claim.note}</p>
      )}

      {actionable && (
        <div className="mt-5 flex flex-col gap-2 border-t border-dashed border-border pt-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onReject}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-[#b3271e]/30 bg-card px-4 text-sm font-semibold text-[#b3271e] shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#b3271e]/[0.06] hover:shadow-md focus-visible:outline-2 focus-visible:outline-ring active:translate-y-0 dark:border-red-400/30 dark:text-red-300 dark:hover:bg-red-400/10"
          >
            {t.admin.claims.rejecting}
          </button>
          <button type="button" onClick={onApprove} className={BTN_PRIMARY}>
            <Check className="h-4 w-4" aria-hidden="true" />
            {t.admin.claims.approve}
          </button>
        </div>
      )}
    </li>
  )
}
