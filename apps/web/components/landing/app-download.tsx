"use client"

import * as React from "react"
import { Check, Download, Smartphone, X } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"
import { useLanguage } from "@/components/landing/language"

/**
 * Direct-download link for the Android APK (the Capacitor wrapper of
 * the live site). Leave EMPTY until the signed APK is hosted somewhere
 * stable (e.g. a GitHub release or file storage): while empty, the
 * button renders in its "Coming soon" disabled state so the option is
 * visible without pointing at a dead link. To go live, paste the full
 * https URL here — no other change is needed.
 */
export const APK_DOWNLOAD_URL = ""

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
 * The secondary action is the direct APK download (see
 * APK_DOWNLOAD_URL above).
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
            <p className="gh-rise-in text-sm font-bold tracking-wide text-[#175c3a] dark:text-green-400" style={{ "--gh-delay": "0s" } as React.CSSProperties}>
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
                  <span className="mt-0.5 inline-flex shrink-0 rounded-full bg-[#175c3a]/10 p-1 text-[#175c3a] dark:bg-green-400/10 dark:text-green-300">
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  {point}
                </li>
              ))}
            </ul>

            <div className="gh-rise-in mt-8 flex flex-wrap items-center gap-3" style={{ "--gh-delay": "0.42s" } as React.CSSProperties}>
              {installed ? (
                <p className="inline-flex items-center gap-2 rounded-full bg-[#175c3a]/10 px-4 py-2.5 text-sm font-bold text-[#175c3a] dark:bg-green-400/10 dark:text-green-300">
                  <Smartphone className="h-4 w-4" aria-hidden="true" />
                  {copy.installed}
                </p>
              ) : (
                <Button size="lg" className="gh-btn h-12 rounded-full px-6 text-base font-bold" onClick={onInstallClick}>
                  <Download className="h-5 w-5" aria-hidden="true" />
                  {copy.install}
                </Button>
              )}

              {APK_DOWNLOAD_URL ? (
                <a
                  href={APK_DOWNLOAD_URL}
                  download
                  className="gh-btn inline-flex h-12 items-center justify-center gap-2 rounded-full border border-input bg-background px-6 text-base font-bold whitespace-nowrap transition-colors hover:bg-accent hover:text-accent-foreground"
                >
                  <Smartphone className="h-5 w-5" aria-hidden="true" />
                  {copy.apk}
                </a>
              ) : (
                <span className="relative inline-flex">
                  <Button size="lg" variant="outline" disabled className="h-12 rounded-full px-6 text-base font-bold">
                    <Smartphone className="h-5 w-5" aria-hidden="true" />
                    {copy.apk}
                  </Button>
                  <span className="absolute -top-2.5 -right-2 rounded-full bg-[#e9a13b] px-2 py-0.5 text-[11px] font-black tracking-wide text-[#0c3527] shadow-sm">
                    {copy.apkSoon}
                  </span>
                </span>
              )}
            </div>
          </div>

          {/* Visual — the app icon on the brand field, gently floating.
              Auto animation (not hover), so it moves on mobile too. */}
          <div className="gh-rise-in" style={{ "--gh-delay": "0.15s" } as React.CSSProperties}>
            <div className="relative mx-auto max-w-md overflow-hidden rounded-[2rem] bg-[#0c3527] px-8 py-12 text-center shadow-[0_32px_64px_-28px_rgb(12_53_39/0.55)]">
              <div className="gh-animate-float-slow mx-auto w-fit">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/icons/icon.svg"
                  alt="GasHisab app icon"
                  width={168}
                  height={168}
                  className="h-36 w-36 rounded-[2rem] shadow-[0_24px_48px_-20px_rgb(0_0_0/0.6)] sm:h-44 sm:w-44"
                />
              </div>
              <p className="mt-7 text-3xl font-black tracking-tight text-[#8fd3ab] [font-family:var(--font-display)]">
                Gas<span className="text-[#e2574c]">Hisab</span>
              </p>
              <p className="mt-1.5 text-sm font-semibold tracking-wide text-[#e9a13b]">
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
                  <p className="text-sm font-black tracking-wide text-[#175c3a] dark:text-green-300">{group.title}</p>
                  <ol className="mt-2 space-y-2">
                    {group.steps.map((step, index) => (
                      <li key={step} className="flex items-start gap-3 text-sm">
                        <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#175c3a] text-[11px] font-black text-white dark:bg-green-700">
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
