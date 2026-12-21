"use client"

import { useEffect, useState } from "react"

/**
 * Opening splash — original GasHisab logo, short premium intro when a
 * visitor opens the site, then fades away to the site. Shows once per
 * browser session so returning dealers are never delayed.
 */
export function OpeningSplash() {
  const [phase, setPhase] = useState<"hidden" | "show" | "fade">("hidden")

  useEffect(() => {
    try {
      if (sessionStorage.getItem("gh-splash-seen")) return
      sessionStorage.setItem("gh-splash-seen", "1")
    } catch { /* private mode: still show once */ }
    setPhase("show")
    const fade = setTimeout(() => setPhase("fade"), 1500)
    const done = setTimeout(() => setPhase("hidden"), 2050)
    return () => { clearTimeout(fade); clearTimeout(done) }
  }, [])

  if (phase === "hidden") return null

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#160b2e] transition-opacity duration-500 ${phase === "fade" ? "pointer-events-none opacity-0" : "opacity-100"}`}
      style={{ backgroundImage: "radial-gradient(60% 50% at 50% 40%, rgba(124,58,237,.5), transparent 65%), radial-gradient(45% 40% at 85% 88%, rgba(16,185,129,.32), transparent 65%)" }}
    >
      <div className="gh-splash-logo relative">
        <span className="gh-splash-ring" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/gashisab-logo.jpg" alt="" className="size-32 rounded-[28px] object-cover shadow-[0_24px_60px_rgba(124,58,237,.65)] sm:size-36" />
        <i /><i /><i /><i />
      </div>
      <p className="gh-splash-name mt-6 text-3xl font-black tracking-tight text-white">
        Gas<span className="bg-gradient-to-r from-emerald-300 to-fuchsia-300 bg-clip-text text-transparent">Hisab</span>
      </p>
      <p className="gh-splash-tag mt-1.5 text-sm font-semibold text-violet-200/90">বাকির খাতা থেকে মুক্তি — one hisab</p>
      <span className="gh-splash-bar mt-7"><span /></span>
      <style>{`
        .gh-splash-logo{animation:gh-splash-pop .85s cubic-bezier(.22,1.4,.36,1) both}
        .gh-splash-ring{position:absolute;inset:-16px;border-radius:40px;border:2px solid rgba(167,139,250,.55);animation:gh-splash-ring 1.5s ease-out infinite}
        .gh-splash-logo i{position:absolute;width:7px;height:7px;border-radius:50%;opacity:0;animation:gh-splash-spark 1.3s ease-out infinite}
        .gh-splash-logo i:nth-of-type(1){left:-26px;top:24%;background:#34d399;box-shadow:0 0 12px #34d399}
        .gh-splash-logo i:nth-of-type(2){right:-26px;top:38%;background:#e879f9;box-shadow:0 0 12px #e879f9;animation-delay:.35s}
        .gh-splash-logo i:nth-of-type(3){left:-16px;bottom:14%;background:#fbbf24;box-shadow:0 0 12px #fbbf24;animation-delay:.7s}
        .gh-splash-logo i:nth-of-type(4){right:-16px;bottom:24%;background:#60a5fa;box-shadow:0 0 12px #60a5fa;animation-delay:1s}
        .gh-splash-name{animation:gh-splash-rise .7s .25s cubic-bezier(.22,1,.36,1) both}
        .gh-splash-tag{animation:gh-splash-rise .7s .42s cubic-bezier(.22,1,.36,1) both}
        .gh-splash-bar{display:block;width:150px;height:5px;border-radius:99px;background:rgba(255,255,255,.16);overflow:hidden;animation:gh-splash-rise .6s .55s both}
        .gh-splash-bar span{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#10b981,#7c3aed,#e879f9);animation:gh-splash-fill 1.35s .15s cubic-bezier(.65,0,.35,1) both}
        @keyframes gh-splash-pop{from{opacity:0;transform:scale(.72) translateY(26px)}to{opacity:1;transform:none}}
        @keyframes gh-splash-ring{0%{transform:scale(.92);opacity:.9}100%{transform:scale(1.22);opacity:0}}
        @keyframes gh-splash-spark{0%{transform:translateY(8px) scale(.6);opacity:0}40%{opacity:1}100%{transform:translateY(-22px) scale(1.15);opacity:0}}
        @keyframes gh-splash-rise{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}
        @keyframes gh-splash-fill{from{width:0}to{width:100%}}
        @media (prefers-reduced-motion:reduce){.gh-splash-logo,.gh-splash-name,.gh-splash-tag,.gh-splash-bar,.gh-splash-bar span{animation:none}}
      `}</style>
    </div>
  )
}
