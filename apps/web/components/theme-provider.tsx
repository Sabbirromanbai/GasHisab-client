"use client"

import * as React from "react"

/**
 * Lightweight theme provider.
 *
 * `next-themes` renders an inline <script> from inside a Client Component,
 * which React 19 / Next.js 16 rejects with:
 * "Encountered a script tag while rendering React component."
 *
 * This provider keeps the same public surface (class on <html>, system
 * support, localStorage persistence) without rendering any script tag.
 */

type Theme = "light" | "dark" | "system"
type ResolvedTheme = "light" | "dark"

interface ThemeContextValue {
  theme: Theme
  resolvedTheme: ResolvedTheme
  setTheme: (theme: Theme) => void
}

interface ThemeProviderProps {
  children: React.ReactNode
  defaultTheme?: Theme
  /** Kept for API compatibility; this provider always uses the `dark` class. */
  attribute?: "class" | "data-theme"
  /** Kept for API compatibility; system preference is always supported. */
  enableSystem?: boolean
  /** Temporarily disables CSS transitions while switching themes. */
  disableTransitionOnChange?: boolean
}

const STORAGE_KEY = "theme"
const ThemeContext = React.createContext<ThemeContextValue | null>(null)

function getSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined") return "light"
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
}

/** Applies the resolved theme to <html> and returns it. */
function applyTheme(theme: Theme): ResolvedTheme {
  const resolved = theme === "system" ? getSystemTheme() : theme
  const root = document.documentElement

  root.classList.toggle("dark", resolved === "dark")
  root.style.colorScheme = resolved
  return resolved
}

/** Injects a temporary style tag that suppresses transitions during a theme switch. */
function withoutTransitions(callback: () => void) {
  const style = document.createElement("style")
  style.appendChild(
    document.createTextNode(
      "*,*::before,*::after{transition:none!important;animation:none!important}"
    )
  )
  document.head.appendChild(style)

  callback()

  // Let the browser paint once with transitions disabled, then clean up.
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => style.remove())
  })
}

export function ThemeProvider({
  children,
  defaultTheme = "system",
  disableTransitionOnChange = true,
}: ThemeProviderProps) {
  const [theme, setThemeState] = React.useState<Theme>(defaultTheme)
  const [resolvedTheme, setResolvedTheme] = React.useState<ResolvedTheme>("light")

  // Restore the saved preference on mount (no script tag needed).
  React.useEffect(() => {
    let stored: Theme | null = null
    try {
      const value = window.localStorage.getItem(STORAGE_KEY)
      if (value === "light" || value === "dark" || value === "system") stored = value
    } catch {
      // Storage may be unavailable (private mode); fall back to default.
    }

    const initial = stored ?? defaultTheme
    setThemeState(initial)
    setResolvedTheme(applyTheme(initial))
  }, [defaultTheme])

  // Follow OS changes only while the user is on "system".
  React.useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)")
    const onChange = () => {
      setThemeState((current) => {
        if (current === "system") setResolvedTheme(applyTheme("system"))
        return current
      })
    }
    media.addEventListener("change", onChange)
    return () => media.removeEventListener("change", onChange)
  }, [])

  const setTheme = React.useCallback(
    (next: Theme) => {
      const commit = () => {
        setThemeState(next)
        setResolvedTheme(applyTheme(next))
        try {
          window.localStorage.setItem(STORAGE_KEY, next)
        } catch {
          // Ignore storage failures.
        }
      }

      if (disableTransitionOnChange) withoutTransitions(commit)
      else commit()
    },
    [disableTransitionOnChange]
  )

  const value = React.useMemo(
    () => ({ theme, resolvedTheme, setTheme }),
    [theme, resolvedTheme, setTheme]
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const context = React.useContext(ThemeContext)
  if (!context) throw new Error("useTheme must be used inside <ThemeProvider>")
  return context
}
