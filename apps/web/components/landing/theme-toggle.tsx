"use client"

import { Moon, Sun } from "lucide-react"

import { useTheme } from "@/components/theme-provider"

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme()

  return (
    <button
      type="button"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      aria-label="Toggle light and dark theme"
      className="inline-flex size-9 items-center justify-center rounded-full border border-violet-500/25 bg-white/60 text-violet-700 backdrop-blur-md transition-all duration-300 hover:rotate-12 hover:bg-violet-500/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:border-white/15 dark:bg-white/10 dark:text-amber-300"
    >
      <Sun className="size-4.5 dark:hidden" aria-hidden="true" />
      <Moon className="hidden size-4.5 dark:block" aria-hidden="true" />
    </button>
  )
}
