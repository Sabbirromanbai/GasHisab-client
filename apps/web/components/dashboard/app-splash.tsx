"use client"

import * as React from "react"

/**
 * Branded opening splash for the INSTALLED app. Shows only when the
 * dashboard runs in standalone display mode (home-screen install /
 * APK wrapper) and only once per browser session — a dealer opening
 * the app cold gets the professional app-opening moment; in-app
 * navigation and plain browser tabs never see it.
 *
 * Pure CSS motion (dashboard.css .gh-splash*): logo mark fades/zooms
 * in, wordmark rises, then the whole overlay fades out. Hard cap
 * ~1.25s; prefers-reduced-motion renders it static and still
 * dismisses on the same schedule.
 */
const SESSION_KEY = "gh-splash-shown"

export function AppSplash() {
  const [phase, setPhase] = React.useState<"hidden" | "in" | "out">("hidden")

  React.useEffect(() => {
    let standalone = false
    try {
      standalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        (window.navigator as Navigator & { standalone?: boolean }).standalone === true
      if (!standalone) return
      if (window.sessionStorage.getItem(SESSION_KEY) === "1") return
      window.sessionStorage.setItem(SESSION_KEY, "1")
    } catch {
      return
    }

    setPhase("in")
    const fadeTimer = window.setTimeout(() => setPhase("out"), 950)
    const hideTimer = window.setTimeout(() => setPhase("hidden"), 1250)
    return () => {
      window.clearTimeout(fadeTimer)
      window.clearTimeout(hideTimer)
    }
  }, [])

  if (phase === "hidden") return null

  return (
    <div className={`gh-splash${phase === "out" ? " gh-splash-out" : ""}`} aria-hidden="true">
      <div className="gh-splash-mark">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/icon-192.png" alt="" width={96} height={96} />
      </div>
      <p className="gh-splash-word">
        Gas<span>Hisab</span>
      </p>
      <p className="gh-splash-tag">Manage Your LPG Business Smarter</p>
    </div>
  )
}
