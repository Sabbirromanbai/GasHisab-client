"use client"

import * as React from "react"

/**
 * Registers the GasHisab service worker (public/sw.js) — production
 * only, once per page load. The SW is deliberately conservative: it
 * precaches brand icons + an offline page and never touches /api/ or
 * auth traffic, so registration is safe on every route (landing, auth,
 * dashboard). Failures are silent: the site works identically without
 * the SW, it just isn't installable.
 */
export function PwaRegister() {
  React.useEffect(() => {
    if (process.env.NODE_ENV !== "production") return
    if (!("serviceWorker" in navigator)) return
    // A new deploy must never leave a dealer on an old bundle: check for
    // SW updates on load + every minute, and reload once when a new SW
    // takes control (guarded so it can never loop).
    const hadController = !!navigator.serviceWorker.controller
    let reloaded = false
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!hadController || reloaded || sessionStorage.getItem("gh-sw-reloaded")) return
      reloaded = true
      sessionStorage.setItem("gh-sw-reloaded", "1")
      window.location.reload()
    })
    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then((reg) => {
        reg.update().catch(() => {})
        setInterval(() => reg.update().catch(() => {}), 60_000)
      })
      .catch(() => {
        // Installability is a progressive enhancement — never surface.
      })
  }, [])

  return null
}
