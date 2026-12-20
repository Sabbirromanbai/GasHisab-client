"use client"

import * as React from "react"
import { Check, Download, Smartphone, X } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"
import { useLanguage } from "@/components/landing/language"

/**
 * Direct-download link for the Android APK (the Capacitor wrapper of
 * the live site), hosted as a GitHub Release asset on GasHisab-client.
 */
export const APK_DOWNLOAD_URL =
  "https://github.com/Sabbirromanbai/GasHisab-client/releases/download/apk-v1.1/GasHisab.apk"

/** The part of the beforeinstallprompt event we actually use. */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>
}

/**
 * "Get the app" section — GasHisab is an installable PWA, so the
 * primary action drives the browser's real install flow:
 *  - Chrome/Android with a captured beforeinstallprompt: one tap
 *    opens the native install dialog.
 *  - Everywhere else (iOS Safari, already installed, desktop, prompt
 *    not fired yet): the tap opens a small instruction sheet with the
 *    manual Add-to-Home-Screen steps for Android and iPhone.
 */
export function AppDownload() {
  const { t } = useLanguage()
  const copy = t.app
  const promptRef = React.useRef<BeforeInstallPromptEvent | null>(null)
  const [canPrompt, setCanPrompt] = React.useState(false)
  const [installed, setInstalled] = React.useState(false)
  const [sheetOpen, setSheetOpen] = React.useState(false)

  React.useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true
    if (standalone) {
      setInstalled(true)
      return
    }
    const onPrompt = (event: Event) => {
      event.preventDefault()
      promptRef.current = event as BeforeInstallPromptEvent
      setCanPrompt(true)
    }
    const onInstalled = () => {
      promptRef.current = null
      setCanPrompt(false)
      setInstalled(true)
    }
    window.addEventListener("beforeinstallprompt", onPrompt)
    window.addEventListener("appinstalled", onInstalled)
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt)
      window.removeEventListener("appinstalled", onInstalled)
    }
  }, [])

  React.useEffect(() => {
    if (!sheetOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSheetOpen(false)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [sheetOpen])

  const onInstallClick = async () => {
    const deferred = promptRef.current
    if (canPrompt && deferred) {
      await deferred.prompt()
      const choice = await deferred.userChoice
      if (choice.outcome === "accepted") {
        promptRef.current = null
        setCanPrompt(false)
      }
      return
    }
    setSheetOpen(true)
  }

  return (
    <section id="app" aria-labelledby="app-heading" className="scroll-mt-20 border-b border-border">
      <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-14">
          {/* Copy + actions */}
          <div>
            <p className="gh-rise-in text-sm font-bold tracking-wide text-[#7c3aed] dark:text-emerald-300" style={{ "--gh-delay": "0s" } as React.CSSProperties}>
              {copy.label}
            </p>
            <h2 id="app-heading" className="gh-rise-in mt-2 text-4xl font-black tracking-tight text-balance sm:text-5xl" style={{ "--gh-delay": "0.07s" } as React.CSSProperties}>
              {copy.heading}
            </h2>
            <p className="gh-rise-in mt-3 max-w-xl text-muted-foreground" style={{ "--gh-delay": "0.14s" } as React.CSSProperties}>
              {copy.sub}
            </p>

            <ul className="mt-6 space-y-3">
              {copy.points.map((point, index) => (
                <li
                  key={point}
                  className="gh-rise-in flex items-start gap-3 text-[15px] font-medium"
                  style={{ "--gh-delay": `${0.2 + index * 0.07}s` } as React.CSSProperties}
                >
                  <span className="mt-0.5 inline-flex shrink-0 rounded-full bg-[#7c3aed]/10 p-1 text-[#7c3aed] dark:bg-emerald-400/10 dark:text-emerald-300">
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  {point}
                </li>
              ))}
            </ul>

            <div className="gh-rise-in mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center" style={{ "--gh-delay": "0.42s" } as React.CSSProperties}>
              {/* Primary download — auto sheen loop, expanding halo ring
                  and a bobbing icon, so the motion plays on mobile too,
                  not just on hover. */}
              <span className="relative inline-flex w-full sm:w-auto">
                <span aria-hidden="true" className="gh-btn-ring pointer-events-none absolute inset-0 rounded-full border-2 border-[#7c3aed]/50 dark:border-emerald-400/40" />
                <a
                  href={APK_DOWNLOAD_URL}
                  download
                  className="gh-btn gh-btn-auto inline-flex h-13 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#4c1d95] via-[#7c3aed] to-[#10b981] px-7 text-base font-bold whitespace-nowrap text-white shadow-[0_18px_36px_-12px_rgb(23_92_58/0.75)] sm:w-auto"
                >
                  <Smartphone className="gh-arrow-bob h-5 w-5" aria-hidden="true" />
                  {copy.apk}
                </a>
              </span>

              {installed ? (
                <p className="inline-flex items-center gap-2 rounded-full bg-[#7c3aed]/10 px-4 py-2.5 text-sm font-bold text-[#7c3aed] dark:bg-emerald-400/10 dark:text-emerald-300">
                  <Smartphone className="h-4 w-4" aria-hidden="true" />
                  {copy.installed}
                </p>
              ) : (
                <Button size="lg" variant="outline" className="gh-btn gh-btn-auto h-13 w-full rounded-full border-transparent bg-gradient-to-r from-[#34d399] to-[#e879f9] px-7 text-base font-bold text-[#3a2703] shadow-[0_18px_36px_-14px_rgb(224_123_42/0.8)] hover:text-[#3a2703] sm:w-auto" onClick={onInstallClick}>
                  <Download className="gh-arrow-bob h-5 w-5" style={{ animationDelay: "0.35s" }} aria-hidden="true" />
                  {copy.install}
                </Button>
              )}
            </div>
          </div>

          {/* Visual — Sabbir's GasHisab logo on the brand field: a white
              disc carrying the logo, wrapped in a slowly rotating dashed
              ring with soft halos expanding behind it, the whole badge
              gently floating. Auto animation (not hover), so it moves
              on mobile too. */}
          <div className="gh-rise-in" style={{ "--gh-delay": "0.15s" } as React.CSSProperties}>
            <div className="relative mx-auto max-w-md overflow-hidden rounded-[2rem] bg-[#1e0a45] px-8 py-12 text-center shadow-[0_32px_64px_-28px_rgb(12_53_39/0.55)]">
              {/* Ambient brand glows breathing behind the badge. */}
              <div aria-hidden="true" className="gh-animate-pulse-soft pointer-events-none absolute -top-16 -right-16 h-48 w-48 rounded-full bg-[#10b981]/20 blur-3xl" />
              <div aria-hidden="true" className="gh-animate-pulse-soft pointer-events-none absolute -bottom-20 -left-16 h-52 w-52 rounded-full bg-[#10b981]/25 blur-3xl" style={{ animationDelay: "1.2s" }} />

              <div className="gh-animate-float-slow relative mx-auto w-fit">
                {/* Expanding halos behind the badge. */}
                <span aria-hidden="true" className="gh-card-ring pointer-events-none absolute inset-0 rounded-full border-2 border-[#6ee7b7]/35" />
                <span aria-hidden="true" className="gh-card-ring pointer-events-none absolute inset-0 rounded-full border-2 border-[#10b981]/30" style={{ animationDelay: "1.7s" }} />
                {/* Slowly rotating dashed ring. */}
                <span aria-hidden="true" className="gh-spin-slow pointer-events-none absolute -inset-3 rounded-full border-2 border-dashed border-[#6ee7b7]/40" />
                <div className="relative rounded-full bg-white p-2.5 shadow-[0_24px_48px_-16px_rgb(0_0_0/0.65)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/gashisab-logo.jpg"
                    alt="GasHisab — Manage Your LPG Business Smarter"
                    width={224}
                    height={224}
                    className="h-48 w-48 rounded-full sm:h-56 sm:w-56"
                  />
                </div>
              </div>
              <p className="relative mt-8 text-sm font-semibold tracking-wide text-[#10b981]">
                Manage Your LPG Business Smarter
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Manual-install instructions — shown when the browser gives no
          one-tap prompt (iOS Safari, prompt already used, desktop). */}
      {sheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 sm:items-center sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={copy.sheetTitle}
          onClick={() => setSheetOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-t-3xl bg-card p-6 shadow-2xl sm:rounded-3xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <h3 className="text-xl font-black tracking-tight">{copy.sheetTitle}</h3>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                aria-label={copy.close}
                className="rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-1.5 text-sm text-muted-foreground">{copy.sheetIntro}</p>

            <div className="mt-5 space-y-5">
              {[
                { title: copy.androidTitle, steps: copy.androidSteps },
                { title: copy.iosTitle, steps: copy.iosSteps },
              ].map((group) => (
                <div key={group.title}>
                  <p className="text-sm font-black tracking-wide text-[#7c3aed] dark:text-emerald-300">{group.title}</p>
                  <ol className="mt-2 space-y-2">
                    {group.steps.map((step, index) => (
                      <li key={step} className="flex items-start gap-3 text-sm">
                        <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#7c3aed] text-[11px] font-black text-white dark:bg-violet-600">
                          {index + 1}
                        </span>
                        {step}
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
            </div>

            <Button className="gh-btn mt-6 h-11 w-full rounded-full font-bold" onClick={() => setSheetOpen(false)}>
              {copy.close}
            </Button>
          </div>
        </div>
      )}
    </section>
  )
}
