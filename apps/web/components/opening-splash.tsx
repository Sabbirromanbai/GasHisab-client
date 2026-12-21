"use client"

import { useEffect, useState } from "react"

import { CylinderLoader } from "@/components/cylinder-loader"

/**
 * Opening splash — gorgeous LPG cylinder animation, big and clear
 * for ~3.5 seconds when a visitor opens the site, then fades away.
 * Tap anywhere to skip.
 */
export function OpeningSplash() {
  const [phase, setPhase] = useState<"show" | "fade" | "hidden">("show")

  useEffect(() => {
    const fade = setTimeout(() => setPhase("fade"), 2900)
    const done = setTimeout(() => setPhase("hidden"), 3500)
    return () => { clearTimeout(fade); clearTimeout(done) }
  }, [])

  if (phase === "hidden") return null

  return (
    <div
      aria-hidden="true"
      onClick={() => setPhase("hidden")}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#160b2e] px-6 transition-opacity duration-500 ${phase === "fade" ? "pointer-events-none opacity-0" : "opacity-100"}`}
      style={{ backgroundImage: "radial-gradient(65% 52% at 50% 38%, rgba(124,58,237,.55), transparent 68%), radial-gradient(48% 42% at 85% 90%, rgba(16,185,129,.35), transparent 68%), radial-gradient(40% 35% at 12% 85%, rgba(220,38,38,.22), transparent 68%)" }}
    >
      <div className="gh-splash-logo relative">
        <CylinderLoader size={230} />
      </div>
      <p className="gh-splash-name mt-7 text-4xl font-black tracking-tight text-white sm:text-5xl">
        Gas<span className="bg-gradient-to-r from-emerald-300 via-teal-200 to-fuchsia-300 bg-clip-text text-transparent">Hisab</span>
      </p>
      <p className="gh-splash-tag mt-2 text-base font-semibold text-violet-100">
        বাকির খাতা থেকে মুক্তি — one hisab
      </p>
      <span className="gh-splash-bar mt-8"><span /></span>
      <style>{`
        .gh-splash-logo{animation:gh-splash-pop 1s cubic-bezier(.22,1.35,.36,1) both,gh-splash-float 2.6s 1s ease-in-out infinite}
        .gh-splash-name{animation:gh-splash-rise .8s .35s cubic-bezier(.22,1,.36,1) both}
        .gh-splash-tag{animation:gh-splash-rise .8s .6s cubic-bezier(.22,1,.36,1) both}
        .gh-splash-bar{display:block;width:190px;height:6px;border-radius:99px;background:rgba(255,255,255,.16);overflow:hidden;animation:gh-splash-rise .7s .8s both}
        .gh-splash-bar span{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#10b981,#7c3aed,#e879f9);animation:gh-splash-fill 2.55s .25s cubic-bezier(.65,0,.35,1) both}
        @keyframes gh-splash-pop{from{opacity:0;transform:scale(.68) translateY(34px)}to{opacity:1;transform:none}}
        @keyframes gh-splash-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}
        @keyframes gh-splash-rise{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}
        @keyframes gh-splash-fill{from{width:0}to{width:100%}}
        @media (prefers-reduced-motion:reduce){.gh-splash-logo,.gh-splash-name,.gh-splash-tag,.gh-splash-bar,.gh-splash-bar span{animation:none}}
      `}</style>
    </div>
  )
}
