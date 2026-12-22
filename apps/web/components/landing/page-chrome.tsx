"use client"
import * as React from "react"
import Link from "next/link"
import { ArrowUp, MessageCircle, Play } from "lucide-react"
import { useLanguage } from "@/components/landing/language"
import { signInToDemo } from "@/lib/demo-login"

/** Scroll progress + sticky mobile CTA + back-to-top. Transform/opacity only. */
export function PageChrome() {
  const { lang } = useLanguage()
  const bn = lang === "bn"
  const [progress, setProgress] = React.useState(0)
  const [show, setShow] = React.useState(false)
  const busy = React.useRef(false)
  React.useEffect(() => {
    let raf = 0
    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const max = document.documentElement.scrollHeight - innerHeight
        setProgress(max > 0 ? Math.min(1, scrollY / max) : 0)
        setShow(scrollY > innerHeight * 0.85)
      })
    }
    onScroll()
    addEventListener("scroll", onScroll, { passive: true })
    return () => { removeEventListener("scroll", onScroll); cancelAnimationFrame(raf) }
  }, [])
  const demo = async () => {
    if (busy.current) return
    busy.current = true
    if (await signInToDemo()) location.href = "/dashboard"
    busy.current = false
  }
  return (
    <>
      <div aria-hidden="true" className="gh-scroll-progress" style={{ transform: `scaleX(${progress})` }} />
      <div className={`gh-sticky-cta ${show ? "is-show" : ""}`}>
        <button type="button" onClick={demo} className="gh-sticky-demo">
          <Play className="size-4" aria-hidden="true" />{bn ? "ডেমো দেখুন" : "View demo"}
        </button>
        <Link href="/signup" className="gh-sticky-start">{bn ? "প্রথম মাস FREE" : "First month FREE"}</Link>
        <a href="https://wa.me/8801608941748" target="_blank" rel="noreferrer" aria-label="WhatsApp" className="gh-sticky-wa">
          <MessageCircle className="size-5" aria-hidden="true" />
        </a>
      </div>
      <button type="button" aria-label={bn ? "উপরে যান" : "Back to top"}
        onClick={() => scrollTo({ top: 0, behavior: "smooth" })}
        className={`gh-back-top ${show ? "is-show" : ""}`}>
        <svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="19" className="gh-ring-bg" />
          <circle cx="22" cy="22" r="19" className="gh-ring-fg" strokeDasharray={119.4} strokeDashoffset={119.4 * (1 - progress)} /></svg>
        <ArrowUp className="size-5" aria-hidden="true" />
      </button>
    </>
  )
}
