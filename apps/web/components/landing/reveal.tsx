"use client"

import * as React from "react"

/**
 * The landing page's only scroll-animation client component.
 *
 * Progressive enhancement: content is VISIBLE by default (server HTML and
 * no-JavaScript visitors see everything). Only after hydration, and only
 * for wrappers still below the viewport, do we add `.gh-reveal-pending`
 * (the hidden pre-animation state) and let IntersectionObserver swap it
 * for `.is-visible` on entry. Wrappers already on screen are never
 * hidden, so there is no flash of disappearing content and no layout
 * shift (opacity/transform only). The animation itself is pure CSS in
 * landing.css; prefers-reduced-motion skips the pending state entirely.
 */
export function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: React.ReactNode
  /** Stagger delay in ms, applied as CSS transition-delay. */
  delay?: number
  className?: string
}) {
  const ref = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    const node = ref.current
    if (!node) return

    // No observer support or reduced motion: leave content visible.
    if (
      typeof IntersectionObserver === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      node.classList.add("is-visible")
      return
    }

    // Already in (or above) the viewport: never hide it — just mark it
    // visible so child stagger/shine animations can play.
    if (node.getBoundingClientRect().top < window.innerHeight) {
      node.classList.add("is-visible")
      return
    }

    node.classList.add("gh-reveal-pending")

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.remove("gh-reveal-pending")
            entry.target.classList.add("is-visible")
            observer.unobserve(entry.target)
          }
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -6% 0px" }
    )

    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  return (
    <div
      ref={ref}
      className={className ? `gh-reveal ${className}` : "gh-reveal"}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </div>
  )
}
