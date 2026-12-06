"use client"

import * as React from "react"

import { bn, en, type Dictionary } from "@/components/landing/i18n"
import { cn } from "@workspace/ui/lib/utils"

export type Lang = "en" | "bn"

/**
 * Language state for the auth pages (login / sign-up / forgot
 * password). Shares the site-wide "gh-lang" localStorage key with the
 * landing page and the dashboard, so a dealer's Bangla choice follows
 * them across the whole product. Unlike the landing provider this one
 * renders NO wrapper element — the auth shell owns its own layout.
 */
const STORAGE_KEY = "gh-lang"

interface AuthLanguageValue {
  lang: Lang
  setLang: (lang: Lang) => void
  t: Dictionary
}

const AuthLanguageContext = React.createContext<AuthLanguageValue>({
  lang: "en",
  setLang: () => {},
  t: en,
})

export function useAuthLanguage() {
  return React.useContext(AuthLanguageContext)
}

export function AuthLanguageProvider({ children }: { children: React.ReactNode }) {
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

  const value = React.useMemo<AuthLanguageValue>(
    () => ({ lang, setLang, t: lang === "bn" ? bn : en }),
    [lang, setLang]
  )

  return <AuthLanguageContext.Provider value={value}>{children}</AuthLanguageContext.Provider>
}

/** Segmented EN | বাং switch, same look as the landing page toggle. */
export function AuthLanguageToggle() {
  const { lang, setLang } = useAuthLanguage()

  return (
    <div
      role="group"
      aria-label="Language / ভাষা"
      className="relative grid grid-cols-2 rounded-full border border-border bg-card p-0.5"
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
