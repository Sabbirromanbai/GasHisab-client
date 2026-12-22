"use client"

import * as React from "react"

/**
 * Lenis smooth scroll (lerp 0.09) for the marketing homepage only.
 * Native scroll stays underneath, so sticky headers/cards and anchors
 * keep working. Disabled for reduced-motion and coarse-pointer (touch)
 * devices — weak phones keep native physics. Anchor clicks route
 * through lenis.scrollTo with a sticky-header offset.
 * Also drives the card spotlight: one delegated pointermove writes
 * --gh-mx/--gh-my on the hovered .gh-card.
 */
export function SmoothScroll() {
  React.useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const card = (e.target as HTMLElement).closest<HTMLElement>(".gh-card")
      if (!card) return
      const r = card.getBoundingClientRect()
      card.style.setProperty("--gh-mx", `${e.clientX - r.left}px`)
      card.style.setProperty("--gh-my", `${e.clientY - r.top}px`)
    }
    window.addEventListener("pointermove", onMove, { passive: true })

    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      window.matchMedia("(pointer: coarse)").matches
    ) {
      return () => window.removeEventListener("pointermove", onMove)
    }

    let lenis: { raf: (t: number) => void; scrollTo: (t: string, o?: object) => void; destroy: () => void } | null = null
    let raf = 0
    let cancelled = false

    import("lenis").then(({ default: Lenis }) => {
      if (cancelled) return
      lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 1 })
      const loop = (time: number) => {
        lenis?.raf(time)
        raf = requestAnimationFrame(loop)
      }
      raf = requestAnimationFrame(loop)
    }).catch(() => { /* native scroll fallback */ })

    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]')
      if (!a || !lenis) return
      const id = a.getAttribute("href")
      if (!id || id === "#" || !document.querySelector(id)) return
      e.preventDefault()
      lenis.scrollTo(id, { offset: -84, duration: 1.25 })
      history.pushState(null, "", id)
    }
    document.addEventListener("click", onClick)

    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
      lenis?.destroy()
      document.removeEventListener("click", onClick)
      window.removeEventListener("pointermove", onMove)
    }
  }, [])

  return null
}
