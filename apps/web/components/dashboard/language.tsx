"use client"

import * as React from "react"

import { bn, en, type DashboardDictionary } from "@/components/dashboard/i18n"
import { cn } from "@workspace/ui/lib/utils"

export type Lang = "en" | "bn"

/**
 * SAME storage key as the landing page (components/landing/language.tsx),
 * so a language chosen on the landing page carries straight into the
 * dashboard — and a choice made here applies back on the landing page.
 */
const STORAGE_KEY = "gh-lang"

interface DashboardLanguageContextValue {
  lang: Lang
  setLang: (lang: Lang) => void
  t: DashboardDictionary
}

const DashboardLanguageContext = React.createContext<DashboardLanguageContextValue>({
  lang: "en",
  setLang: () => {},
  t: en,
})

export function useDashboardLanguage() {
  return React.useContext(DashboardLanguageContext)
}

/**
 * Dashboard-scoped language state, following the landing provider's exact
 * pattern (no i18n library): English is the server-rendered default and a
 * saved Bangla choice is restored from localStorage after mount. The
 * provider renders no wrapper of its own — the dashboard shell root in
 * layout.tsx carries the data-lang attribute that dashboard.css keys the
 * Bangla fonts off, mirroring .gh-landing[data-lang="bn"] on the landing.
 */
export function DashboardLanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = React.useState<Lang>("en")

  React.useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY)
      if (stored === "bn" || stored === "en") setLangState(stored)
    } catch {
      // Storage unavailable — stay on English.
    }
  }, [])

  const setLang = React.useCallback((next: Lang) => {
    setLangState(next)
    try {
      window.localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Ignore storage failures.
    }
  }, [])

  const value = React.useMemo<DashboardLanguageContextValue>(
    () => ({ lang, setLang, t: lang === "bn" ? bn : en }),
    [lang, setLang]
  )

  return (
    <DashboardLanguageContext.Provider value={value}>{children}</DashboardLanguageContext.Provider>
  )
}

/**
 * Segmented EN | বাং switch for the dashboard topbar — the landing toggle's
 * design (sliding brand-green pill), sized for the topbar: each option is a
 * 36px-tall tap target and the control stays compact enough for a 360px
 * phone next to the bell, theme toggle and avatar.
 */
export function DashboardLanguageToggle() {
  const { lang, setLang } = useDashboardLanguage()

  return (
    <div
      role="group"
      aria-label="Language / ভাষা"
      className="relative grid shrink-0 grid-cols-2 rounded-full border border-border bg-card p-0.5"
    >
      <span
        aria-hidden="true"
        className={cn(
          "absolute inset-y-0.5 left-0.5 w-[calc(50%-0.125rem)] rounded-full bg-[#175c3a] transition-transform duration-300 ease-out dark:bg-green-700",
          lang === "bn" && "translate-x-full"
        )}
      />
      {(["en", "bn"] as const).map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={lang === option}
          onClick={() => setLang(option)}
          className={cn(
            "relative z-10 flex min-h-9 items-center justify-center rounded-full px-2 text-xs font-bold transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
            lang === option ? "text-white" : "text-muted-foreground hover:text-foreground"
          )}
        >
          {option === "en" ? "EN" : "বাং"}
        </button>
      ))}
    </div>
  )
}
