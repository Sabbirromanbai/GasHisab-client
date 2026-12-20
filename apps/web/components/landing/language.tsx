"use client"

import * as React from "react"

import { bn, en, type Dictionary } from "@/components/landing/i18n"
import { cn } from "@workspace/ui/lib/utils"

export type Lang = "en" | "bn"

const STORAGE_KEY = "gh-lang"

interface LanguageContextValue {
  lang: Lang
  setLang: (lang: Lang) => void
  t: Dictionary
}

const LanguageContext = React.createContext<LanguageContextValue>({
  lang: "en",
  setLang: () => {},
  t: en,
})

export function useLanguage() {
  return React.useContext(LanguageContext)
}

/**
 * Lean language state for the landing page — no i18n library.
 * English is the server-rendered default; a saved Bangla choice is
 * restored from localStorage after mount (no layout shift in the copy
 * block itself, the swap happens once on hydration).
 */
export function LanguageProvider({ children }: { children: React.ReactNode }) {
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

  const value = React.useMemo<LanguageContextValue>(
    () => ({ lang, setLang, t: lang === "bn" ? bn : en }),
    [lang, setLang]
  )

  return (
    <LanguageContext.Provider value={value}>
      <div data-lang={lang} lang={lang === "bn" ? "bn" : "en"} className="gh-landing">
        {children}
      </div>
    </LanguageContext.Provider>
  )
}

/** Segmented EN | বাং switch for the header. */
export function LanguageToggle() {
  const { lang, setLang } = useLanguage()

  return (
    <div
      role="group"
      aria-label="Language / ভাষা"
      className="relative grid grid-cols-2 rounded-full border border-violet-500/25 bg-white/60 p-0.5 backdrop-blur-md dark:border-white/15 dark:bg-white/10"
    >
      <span
        aria-hidden="true"
        className={cn(
          "absolute inset-y-0.5 left-0.5 w-[calc(50%-0.125rem)] rounded-full bg-gradient-to-r from-violet-600 to-emerald-500 shadow-[0_4px_16px_rgba(124,58,237,0.45)] transition-transform duration-300 ease-out",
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
            "relative z-10 flex min-h-9 items-center justify-center rounded-full px-2 text-xs font-bold transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:px-2.5",
            lang === option ? "text-white" : "text-muted-foreground hover:text-foreground"
          )}
        >
          {option === "en" ? "EN" : "বাং"}
        </button>
      ))}
    </div>
  )
}
