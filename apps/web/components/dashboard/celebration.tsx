"use client"

import * as React from "react"
import { PartyPopper } from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"
import {
  fetchBusinessProfile,
  fetchSubscription,
  fetchSubscriptionPayments,
  formatCount,
  type Subscription,
  type SubscriptionPayment,
} from "@/lib/api"
import { useDashboardLanguage } from "./language"
import { BTN_PRIMARY, CARD_SHADOW, formatDate } from "./ui-bits"

/**
 * The congratulations moment: when a subscription activation/extension
 * completes (in practice: the admin approves the dealer's payment
 * claim, a manual extend lands, or a gateway payment verifies), the
 * dealer is greeted ONCE per payment with a brand-coloured confetti
 * burst and the plan details. "Once" is tracked per business in
 * localStorage (`gh_celebrated_<businessId>` = the celebrated
 * payment's transactionId) and recorded on dismissal — a NEW purchase
 * celebrates again. A payment older than 30 days never triggers it,
 * so the first load after this feature ships doesn't replay history.
 * Mounted on the billing page and the dashboard overview; a dealer
 * who was locked (expired) and gets renewed meets it on the billing
 * page the moment access returns. Reduced motion: card, no confetti.
 */

const CELEBRATION_WINDOW_MS = 30 * 24 * 60 * 60 * 1000
const CONFETTI_COLORS = ["#b3271e", "#e05a4e", "#175c3a", "#2e9e63", "#e9a13b"]

interface CelebrationState {
  businessId: string
  businessName: string
  payment: SubscriptionPayment
  subscription: Subscription
}

export function SubscriptionCelebration() {
  const { lang, t } = useDashboardLanguage()
  const [celebration, setCelebration] = React.useState<CelebrationState | null>(null)
  const checkedRef = React.useRef(false)

  React.useEffect(() => {
    if (checkedRef.current) return
    checkedRef.current = true
    const controller = new AbortController()
    ;(async () => {
      try {
        const [subscription, payments, business] = await Promise.all([
          fetchSubscription(controller.signal).catch(() => null),
          fetchSubscriptionPayments(controller.signal).catch(() => [] as SubscriptionPayment[]),
          fetchBusinessProfile(controller.signal).catch(() => null),
        ])
        if (controller.signal.aborted || !subscription || !business) return
        if (subscription.status !== "active") return
        const latest = payments
          .filter((payment) => payment.status === "completed" && payment.transactionId)
          .sort((a, b) =>
            String(b.completedAt ?? b.createdAt).localeCompare(String(a.completedAt ?? a.createdAt))
          )[0]
        if (!latest?.transactionId) return
        const completedMs = new Date(latest.completedAt ?? latest.createdAt).getTime()
        if (!Number.isFinite(completedMs) || Date.now() - completedMs > CELEBRATION_WINDOW_MS) return
        let already = false
        try {
          already = window.localStorage.getItem(`gh_celebrated_${business._id}`) === latest.transactionId
        } catch {
          already = false
        }
        if (already) return
        setCelebration({
          businessId: business._id,
          businessName: business.name,
          payment: latest,
          subscription,
        })
      } catch {
        // A celebration must never break the page it decorates.
      }
    })()
    return () => controller.abort()
  }, [])

  if (!celebration) return null

  const { payment, subscription } = celebration
  const planLabel =
    payment.months === 1
      ? t.pages.billing.durationOne
      : payment.months === 6
        ? t.pages.billing.durationSix
        : payment.months === 12
          ? t.pages.billing.durationYear
          : t.pages.billing.monthsLabel(formatCount(payment.months, lang), payment.months === 1)

  const dismiss = () => {
    try {
      window.localStorage.setItem(
        `gh_celebrated_${celebration.businessId}`,
        celebration.payment.transactionId ?? ""
      )
    } catch {
      // Storage unavailable — the card still dismisses for this view.
    }
    setCelebration(null)
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={t.pages.billing.celebrateTitle(celebration.businessName)}
    >
      <ConfettiBurst />
      <div
        className={cn(
          "ghd-rise w-full max-w-md rounded-3xl border border-border/70 bg-card p-7 text-center sm:p-8",
          CARD_SHADOW
        )}
      >
        <span className="mx-auto inline-flex rounded-full bg-[#175c3a]/10 p-3.5 text-[#175c3a] ring-1 ring-inset ring-[#175c3a]/15 dark:bg-green-400/10 dark:text-green-300 dark:ring-green-400/15">
          <PartyPopper className="h-7 w-7" aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-xl leading-snug font-black tracking-tight">
          {t.pages.billing.celebrateTitle(celebration.businessName)}
        </h2>
        <p className="mt-2.5 text-sm leading-relaxed text-foreground/85">
          {t.pages.billing.celebrateBody(
            planLabel,
            formatDate(subscription.currentPeriodEnd, lang)
          )}
        </p>
        <button type="button" onClick={dismiss} className={cn(BTN_PRIMARY, "mt-6 w-full")}>
          {t.pages.billing.celebrateButton}
        </button>
      </div>
    </div>
  )
}

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  color: string
  rotation: number
  vr: number
  round: boolean
}

/**
 * A short, light canvas confetti burst in the brand palette — two
 * side cannons plus a centre shower, ~2.8 seconds, then gone. No
 * dependency; transforms are canvas draws, cleaned up on unmount.
 * Renders nothing at all under prefers-reduced-motion.
 */
function ConfettiBurst() {
  const canvasRef = React.useRef<HTMLCanvasElement>(null)

  React.useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    const dpr = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = window.innerWidth * dpr
    canvas.height = window.innerHeight * dpr
    ctx.scale(dpr, dpr)
    const width = window.innerWidth
    const height = window.innerHeight

    const particles: Particle[] = []
    const spawn = (originX: number, originY: number, angle: number, spread: number, count: number) => {
      for (let i = 0; i < count; i += 1) {
        const a = angle + (Math.random() - 0.5) * spread
        const speed = 6 + Math.random() * 9
        particles.push({
          x: originX,
          y: originY,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed - 4,
          size: 5 + Math.random() * 6,
          color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)] ?? "#e9a13b",
          rotation: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 0.3,
          round: Math.random() > 0.6,
        })
      }
    }
    spawn(width * 0.12, height * 0.92, -Math.PI / 3, 0.7, 45)
    spawn(width * 0.88, height * 0.92, (-2 * Math.PI) / 3, 0.7, 45)
    spawn(width * 0.5, height * 0.35, Math.PI / 2, 2.4, 40)

    let frame = 0
    let raf = 0
    const tick = () => {
      frame += 1
      ctx.clearRect(0, 0, width, height)
      for (const p of particles) {
        p.vy += 0.22
        p.vx *= 0.99
        p.x += p.vx
        p.y += p.vy
        p.rotation += p.vr
        const fade = Math.max(0, 1 - frame / 170)
        ctx.save()
        ctx.globalAlpha = fade
        ctx.translate(p.x, p.y)
        ctx.rotate(p.rotation)
        ctx.fillStyle = p.color
        if (p.round) {
          ctx.beginPath()
          ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2)
          ctx.fill()
        } else {
          ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2)
        }
        ctx.restore()
      }
      if (frame < 180) raf = requestAnimationFrame(tick)
      else ctx.clearRect(0, 0, width, height)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-[70] h-full w-full"
      aria-hidden="true"
    />
  )
}
