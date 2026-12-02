"use client"

import * as React from "react"

import { formatNumber } from "@/components/landing/i18n"
import { useLanguage } from "@/components/landing/language"

/**
 * Tiny animated counter for the dashboard preview mock (example data only).
 * Animates once when scrolled into view, transform/opacity-free — it only
 * updates text — and jumps straight to the final value when the user
 * prefers reduced motion. The final value is rendered on the server,
 * so there is no layout shift and no-JS still shows the real example figure.
 */
export function CountUp({
  value,
  prefix = "",
  durationMs = 1100,
}: {
  value: number
  prefix?: string
  durationMs?: number
}) {
  const { lang } = useLanguage()
  const ref = React.useRef<HTMLSpanElement>(null)
  const [display, setDisplay] = React.useState(value)

  React.useEffect(() => {
    const node = ref.current
    if (!node) return

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setDisplay(value)
      return
    }

    let frame = 0
    let started = false

    const run = () => {
      const start = performance.now()
      const tick = (now: number) => {
        const progress = Math.min((now - start) / durationMs, 1)
        const eased = 1 - Math.pow(1 - progress, 3)
        setDisplay(Math.round(value * eased))
        if (progress < 1) frame = requestAnimationFrame(tick)
      }
      frame = requestAnimationFrame(tick)
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && !started) {
            started = true
            setDisplay(0)
            run()
            observer.disconnect()
          }
        }
      },
      { threshold: 0.4 }
    )

    observer.observe(node)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [value, durationMs])

  return (
    <span ref={ref}>
      {prefix}
      {formatNumber(display, lang)}
    </span>
  )
}
