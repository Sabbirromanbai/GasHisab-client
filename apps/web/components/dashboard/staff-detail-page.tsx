"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  ArrowLeft,
  BadgeCheck,
  CalendarDays,
  HandCoins,
  Mail,
  Phone,
  ShoppingCart,
  UserRound,
} from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"
import {
  fetchStaff,
  fetchStaffActivity,
  formatCount,
  formatTaka,
} from "@/lib/api"
import { useDashboardLanguage } from "./language"
import { StaffMonthlySection } from "./staff-monthly"
import {
  StaffActivityRow,
  StaffMemberActions,
  staffGradient,
} from "./staff-settings"
import {
  BTN_GHOST,
  CARD_SHADOW,
  EmptyState,
  ErrorState,
  SkeletonRows,
  formatDate,
  useApiData,
} from "./ui-bits"

/**
 * স্টাফ detail — one staff member's own page, reached by tapping his
 * serial row in the staff list. Big highlighted name in his own
 * colour, role / mobile / email / active status, today's sales +
 * collections, recent activity, and the same on/off, new-password
 * and remove actions the list carries (shared component, no drift).
 * Owner-only like the list: the layout guard and the backend both
 * enforce it. The serial is his position in the staff list, so the
 * colour here matches the row the owner tapped.
 */
export function StaffDetailPage({ userId }: { userId: string }) {
  const { lang, t } = useDashboardLanguage()
  const router = useRouter()

  const { data, error, loading, reload } = useApiData(
    async (signal) => {
      const [staffResult, activityResult] = await Promise.allSettled([
        fetchStaff(signal),
        fetchStaffActivity(userId, signal),
      ])
      if (staffResult.status === "rejected") throw staffResult.reason
      const index = staffResult.value.findIndex((m) => m.userId === userId)
      return {
        member: index >= 0 ? staffResult.value[index]! : null,
        serial: index + 1,
        activity:
          activityResult.status === "fulfilled" ? activityResult.value : [],
      }
    },
    [userId]
  )

  const member = data?.member ?? null
  const isActive = member?.status === "active"
  const gradient = staffGradient(data?.serial || 1)

  return (
    <div className="space-y-6">
      <div className="ghd-rise">
        <Link href="/dashboard/staff" className={BTN_GHOST}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          {t.staff.backToStaff}
        </Link>
      </div>

      {loading && <SkeletonRows rows={3} />}
      {error && <ErrorState onRetry={reload} />}
      {data && !member && (
        <EmptyState
          icon={UserRound}
          title={t.staff.notFoundTitle}
          body={t.staff.notFoundBody}
          action={
            <Link href="/dashboard/staff" className={BTN_GHOST}>
              <ArrowLeft className="size-4" aria-hidden="true" />
              {t.staff.backToStaff}
            </Link>
          }
        />
      )}

      {data && member && (
        <>
          <section
            className={cn(
              "ghd-rise overflow-hidden rounded-3xl border border-border/70 bg-card",
              CARD_SHADOW
            )}
            aria-label={member.name}
          >
            <div className={cn("h-2 bg-gradient-to-r", gradient)} aria-hidden="true" />
            <div className="p-6 sm:p-8">
              <div className="flex flex-wrap items-center gap-4 sm:gap-5">
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex size-16 shrink-0 items-center justify-center rounded-3xl bg-gradient-to-br text-3xl font-black text-white tabular-nums shadow-xl sm:size-20 sm:text-4xl",
                    gradient
                  )}
                >
                  {formatCount(data.serial, lang)}
                </span>
                <div className="min-w-0 flex-1">
                  <h1
                    className={cn(
                      "bg-gradient-to-r bg-clip-text text-3xl leading-tight font-black tracking-tight break-words text-transparent sm:text-4xl",
                      gradient
                    )}
                  >
                    {member.name}
                  </h1>
                  <p className="mt-1 text-sm text-muted-foreground">{t.staff.detailSub}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <span className="inline-flex items-center rounded-full bg-violet-500/12 px-3 py-1 text-xs font-bold text-violet-600 ring-1 ring-inset ring-violet-500/25 dark:text-violet-300">
                      {t.staff.roleSalesman}
                    </span>
                    <span
                      className={cn(
                        "inline-flex items-center rounded-full px-3 py-1 text-xs font-bold ring-1 ring-inset",
                        isActive
                          ? "bg-[#175c3a]/12 text-[#175c3a] ring-[#175c3a]/20 dark:bg-green-400/10 dark:text-green-300 dark:ring-green-400/20"
                          : "bg-muted text-muted-foreground ring-border"
                      )}
                    >
                      {isActive ? t.staff.activeBadge : t.staff.suspendedBadge}
                    </span>
                  </div>
                </div>
              </div>

              <dl className="mt-7 grid gap-3 sm:grid-cols-2">
                {[
                  {
                    icon: Mail,
                    label: t.staff.emailLabel,
                    value: member.email,
                    href: `mailto:${member.email}`,
                  },
                  {
                    icon: Phone,
                    label: t.staff.mobileLabel,
                    value: member.phone || t.staff.noMobile,
                    href: member.phone ? `tel:${member.phone}` : undefined,
                  },
                  {
                    icon: BadgeCheck,
                    label: t.staff.roleLabel,
                    value: t.staff.roleSalesman,
                  },
                  {
                    icon: CalendarDays,
                    label: t.staff.joinedLabel,
                    value: formatDate(member.createdAt, lang),
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center gap-3 rounded-2xl border border-border/70 bg-background/60 px-4 py-3.5 dark:bg-white/[0.02]"
                  >
                    <span
                      className={cn(
                        "inline-flex shrink-0 rounded-xl bg-gradient-to-br p-2.5 text-white shadow-md",
                        gradient
                      )}
                    >
                      <item.icon className="size-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <dt className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
                        {item.label}
                      </dt>
                      <dd className="truncate text-[15px] font-bold">
                        {item.href ? (
                          <a href={item.href} className="hover:underline">
                            {item.value}
                          </a>
                        ) : (
                          item.value
                        )}
                      </dd>
                    </span>
                  </div>
                ))}
              </dl>

              <div className="mt-5 grid grid-cols-3 gap-2.5 sm:gap-3">
                {[
                  {
                    icon: ShoppingCart,
                    label: t.staff.todaySalesCount,
                    value: formatCount(member.todaySalesCount ?? 0, lang),
                  },
                  {
                    icon: ShoppingCart,
                    label: t.staff.todaySalesAmount,
                    value: formatTaka(member.todaySalesAmountPoisha ?? 0, lang),
                  },
                  {
                    icon: HandCoins,
                    label: t.staff.todayCollected,
                    value: formatTaka(member.todayCollectedPoisha ?? 0, lang),
                  },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-2xl border border-border/70 bg-background/60 px-3 py-4 text-center dark:bg-white/[0.02]"
                  >
                    <p
                      className={cn(
                        "bg-gradient-to-r bg-clip-text text-xl font-black tabular-nums text-transparent sm:text-2xl",
                        gradient
                      )}
                    >
                      {stat.value}
                    </p>
                    <p className="mt-1 text-xs font-bold text-muted-foreground">
                      {stat.label}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-2 border-t border-dashed border-border pt-2">
                <StaffMemberActions
                  member={member}
                  onChanged={reload}
                  onRemoved={() => router.push("/dashboard/staff")}
                />
              </div>
            </div>
          </section>

          <StaffMonthlySection userId={userId} gradient={gradient} />

          <section
            className={cn(
              "ghd-rise rounded-3xl border border-border/70 bg-card p-6 sm:p-8",
              CARD_SHADOW
            )}
            style={{ animationDelay: "80ms" }}
            aria-label={t.staff.activityTitle}
          >
            <h2 className="text-base font-bold tracking-tight">
              {t.staff.activityTitle}
            </h2>
            {data.activity.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">
                {t.staff.activityEmpty}
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-border/70" role="list">
                {data.activity.map((item, i) => (
                  <StaffActivityRow key={`${item.createdAt}-${i}`} item={item} />
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  )
}
