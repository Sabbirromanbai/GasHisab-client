"use client"

import type { CSSProperties } from "react"
import { BadgeCheck, Flame, Quote, Star } from "lucide-react"

import { useLanguage } from "@/components/landing/language"

const AVATAR_GRADIENTS = [
  "linear-gradient(135deg,#c026d3,#7c3aed)",
  "linear-gradient(135deg,#059669,#10b981)",
  "linear-gradient(135deg,#7c3aed,#2563eb)",
  "linear-gradient(135deg,#e11d48,#f59e0b)",
  "linear-gradient(135deg,#0891b2,#10b981)",
  "linear-gradient(135deg,#9333ea,#db2777)",
] as const

type Review = { name: string; initials: string; quote: string }

function Stars({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-0.5" role="img" aria-label={label}>
      {Array.from({ length: 5 }).map((_, i) => (
        <Star
          key={i}
          className="gh-review-star size-4 fill-amber-400 text-amber-400"
          style={{ "--gh-delay": `${i * 0.18}s` } as CSSProperties}
          aria-hidden="true"
        />
      ))}
    </div>
  )
}

function ReviewCard({ review, index, role, starLabel, ariaHidden }: {
  review: Review
  index: number
  role: string
  starLabel: string
  ariaHidden?: boolean
}) {
  return (
    <article
      aria-hidden={ariaHidden || undefined}
      className="gh-card group relative w-[300px] shrink-0 rounded-3xl border border-border bg-card p-6 shadow-sm sm:w-[380px]"
      style={{ "--gh-delay": `${(index % 3) * 0.7}s` } as CSSProperties}
    >
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1" style={{ background: AVATAR_GRADIENTS[index % AVATAR_GRADIENTS.length] }} />
      <Quote className="absolute top-5 right-5 size-8 text-[#c026d3]/15 transition-transform duration-500 group-hover:scale-125 group-hover:-rotate-6 dark:text-fuchsia-300/20" aria-hidden="true" />
      <div className="relative z-10">
        <Stars label={starLabel} />
        <blockquote className="mt-4 min-h-24 text-[15px] leading-relaxed text-foreground">
          “{review.quote}”
        </blockquote>
        <footer className="mt-5 flex items-center gap-3 border-t border-border/70 pt-4">
          <span className="relative shrink-0" aria-hidden="true">
            <span
              className="grid size-12 place-items-center rounded-full text-sm font-black tracking-wide text-white shadow-lg ring-2 ring-white/70 dark:ring-white/20"
              style={{ background: AVATAR_GRADIENTS[index % AVATAR_GRADIENTS.length] }}
            >
              {review.initials}
            </span>
            <span className="absolute -right-1 -bottom-1 grid size-5 place-items-center rounded-full bg-gradient-to-br from-rose-500 to-amber-500 text-white ring-2 ring-card">
              <Flame className="size-3" />
            </span>
          </span>
          <span className="min-w-0">
            <span className="flex items-center gap-1.5 font-bold text-card-foreground">
              <span className="truncate">{review.name}</span>
              <BadgeCheck className="size-4 shrink-0 text-emerald-500" aria-hidden="true" />
            </span>
            <span className="block text-xs font-medium text-muted-foreground">{role}</span>
          </span>
        </footer>
      </div>
    </article>
  )
}

function MarqueeRow({ reviews, reverse, role, starLabel }: {
  reviews: Review[]
  reverse?: boolean
  role: string
  starLabel: string
}) {
  // Four copies = two identical halves, so the -50% loop is seamless
  // even on wide screens.
  const loop = [...reviews, ...reviews, ...reviews, ...reviews]
  return (
    <div className="gh-review-mask overflow-hidden py-2">
      <div className={`gh-review-track flex w-max gap-5 pr-5 ${reverse ? "gh-review-reverse" : ""}`}>
        {loop.map((review, i) => (
          <ReviewCard
            key={`${review.name}-${i}`}
            review={review}
            index={reviews.indexOf(review)}
            role={role}
            starLabel={starLabel}
            ariaHidden={i >= reviews.length}
          />
        ))}
      </div>
    </div>
  )
}

export function Reviews() {
  const { t } = useLanguage()
  const rowOne = t.reviews.items.slice(0, 3)
  const rowTwo = t.reviews.items.slice(3, 6)

  return (
    <section id="reviews" aria-labelledby="reviews-heading" className="gh-aurora-section relative scroll-mt-20 overflow-hidden border-b border-border">
      <span
        aria-hidden="true"
        className="gh-outline-word pointer-events-none absolute -top-6 left-2 hidden text-[11rem] leading-none font-black select-none [font-family:var(--font-bn-display)] lg:block"
      >
        আস্থা
      </span>
      <div className="relative mx-auto w-full max-w-7xl px-4 pt-16 sm:px-6 sm:pt-24 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="gh-rise-in text-sm font-bold tracking-wide text-[#c026d3] dark:text-fuchsia-300">{t.reviews.label}</p>
          <h2 id="reviews-heading" className="gh-rise-in gh-heading-accent gh-heading-center mt-2 text-4xl font-black tracking-tight text-balance sm:text-5xl">
            {t.reviews.heading}
          </h2>
          <p className="gh-rise-in mt-4 leading-relaxed text-muted-foreground" style={{ "--gh-delay": "0.14s" } as CSSProperties}>
            {t.reviews.sub}
          </p>
          <div className="gh-rise-in mt-6 flex justify-center" style={{ "--gh-delay": "0.2s" } as CSSProperties}>
            <span className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#c026d3] via-[#7c3aed] to-emerald-500 px-5 py-2 text-sm font-black text-white shadow-lg shadow-[#7c3aed]/30">
              <Star className="size-4 fill-amber-300 text-amber-300" aria-hidden="true" />
              {t.reviews.badge}
            </span>
          </div>
          <div className="gh-rise-in mt-4 flex flex-wrap items-center justify-center gap-2" style={{ "--gh-delay": "0.24s" } as CSSProperties}>
            {t.reviews.items.map((item) => (
              <span key={item.name} className="rounded-full border border-border bg-card/80 px-3.5 py-1.5 text-xs font-bold text-foreground shadow-sm backdrop-blur">
                {item.name}
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className="gh-rise-in relative mt-10 space-y-3 pb-16 sm:pb-24" style={{ "--gh-delay": "0.3s" } as CSSProperties}>
        <MarqueeRow reviews={rowOne} role={t.reviews.role} starLabel={t.reviews.starLabel} />
        <MarqueeRow reviews={rowTwo} reverse role={t.reviews.role} starLabel={t.reviews.starLabel} />
      </div>
    </section>
  )
}
