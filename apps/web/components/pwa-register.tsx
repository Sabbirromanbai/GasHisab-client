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
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // Installability is a progressive enhancement — never surface.
    })
  }, [])

  return null
}
