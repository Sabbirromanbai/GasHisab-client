"use client"

/**
 * Gorgeous LPG cylinder loading — small real cylinder bouncing softly
 * over a glowing ring with rising sparkles (CareNova-style premium).
 * Used in login/demo buttons and full-page loading screens.
 */
export function CylinderLoader({ size = 44, label }: { size?: number; label?: string }) {
  return (
    <span className="gh-cyl-loader" role="status" aria-label={label ?? "Loading"}>
      <span className="gh-cyl-stage" style={{ width: size, height: size }}>
        <span className="gh-cyl-ring" aria-hidden="true" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/real-cylinder.png" alt="" aria-hidden="true" className="gh-cyl-img" />
        <i aria-hidden="true" /><i aria-hidden="true" /><i aria-hidden="true" />
      </span>
      {label && <span className="gh-cyl-label">{label}</span>}
      <style>{`
        .gh-cyl-loader{display:inline-flex;flex-direction:column;align-items:center;gap:10px}
        .gh-cyl-stage{position:relative;display:inline-block}
        .gh-cyl-img{position:absolute;inset:8% 22%;width:56%;height:84%;object-fit:contain;filter:drop-shadow(0 6px 14px rgba(220,38,38,.45));animation:gh-cyl-bounce 1.15s cubic-bezier(.34,1.56,.64,1) infinite;transform-origin:50% 100%}
        .gh-cyl-ring{position:absolute;left:50%;bottom:-4%;width:88%;height:26%;transform:translateX(-50%);border-radius:50%;background:radial-gradient(ellipse at center,rgba(16,185,129,.55),rgba(124,58,237,.25) 55%,transparent 72%);animation:gh-cyl-ring 1.15s ease-in-out infinite}
        .gh-cyl-stage i{position:absolute;width:5px;height:5px;border-radius:50%;background:#34d399;box-shadow:0 0 8px #34d399;opacity:0;animation:gh-cyl-spark 1.4s ease-out infinite}
        .gh-cyl-stage i:nth-of-type(1){left:8%;bottom:30%}
        .gh-cyl-stage i:nth-of-type(2){right:8%;bottom:42%;animation-delay:.45s;background:#e879f9;box-shadow:0 0 8px #e879f9}
        .gh-cyl-stage i:nth-of-type(3){left:46%;bottom:66%;animation-delay:.9s;background:#fbbf24;box-shadow:0 0 8px #fbbf24}
        .gh-cyl-label{font-weight:800;font-size:15px;letter-spacing:.02em;animation:gh-cyl-pulse 1.4s ease-in-out infinite}
        @keyframes gh-cyl-bounce{0%,100%{transform:translateY(0) scale(1,1)}30%{transform:translateY(-16%) scale(.96,1.05)}55%{transform:translateY(0) scale(1.06,.92)}72%{transform:translateY(-6%) scale(.99,1.02)}}
        @keyframes gh-cyl-ring{0%,100%{transform:translateX(-50%) scaleX(1);opacity:.9}30%{transform:translateX(-50%) scaleX(.72);opacity:.5}55%{transform:translateX(-50%) scaleX(1.14);opacity:1}}
        @keyframes gh-cyl-spark{0%{transform:translateY(0) scale(.6);opacity:0}35%{opacity:1}100%{transform:translateY(-26px) scale(1.15);opacity:0}}
        @keyframes gh-cyl-pulse{0%,100%{opacity:.65}50%{opacity:1}}
        @media (prefers-reduced-motion:reduce){.gh-cyl-img,.gh-cyl-ring,.gh-cyl-stage i,.gh-cyl-label{animation:none}}
      `}</style>
    </span>
  )
}

/** Full-screen premium loading with big cylinder + brand name. */
export function CylinderLoadingScreen({ label = "GasHisab খুলছে…" }: { label?: string }) {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-2 bg-[#160b2e] text-white [background-image:radial-gradient(60%_50%_at_50%_38%,rgba(124,58,237,.45),transparent_65%),radial-gradient(45%_40%_at_82%_85%,rgba(16,185,129,.3),transparent_65%)]">
      <CylinderLoader size={120} label={label} />
    </div>
  )
}
