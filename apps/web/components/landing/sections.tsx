"use client"

import { useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react"

import {
  AlertTriangle,
  Banknote,
  BarChart3,
  BookOpen,
  Boxes,
  ClipboardList,
  Receipt,
  RefreshCw,
  TrendingUp,
  Users,
  Wallet,
  X,
  Check,
  ChevronDown,
  MoveHorizontal,
} from "lucide-react"

import { useLanguage } from "@/components/landing/language"
import { Reveal } from "@/components/landing/reveal"
import { CountUp } from "@/components/landing/count-up"

const PAIN_ICONS = [BookOpen, AlertTriangle, RefreshCw, Wallet] as const
const FEATURE_ICONS = [Users, RefreshCw, Banknote, ClipboardList, Boxes, Receipt, BarChart3, TrendingUp] as const
const NUMERALS = {
  en: ["01", "02", "03", "04", "05", "06", "07", "08"],
  bn: ["০১", "০২", "০৩", "০৪", "০৫", "০৬", "০৭", "০৮"],
} as const

const TIMELINE = {
  bn: [
    { time: "সকাল ৮টা", title: "গোডাউন খুললেন", body: "মোবাইলেই কোন brand কয়টা ভরা — গোনা ছাড়াই স্টক পরিষ্কার।" },
    { time: "দুপুর ১টা", title: "বিক্রি আর বাকি", body: "হোটেলে ১০টা সিলিন্ডার, অর্ধেক বাকি — এক tap-এ হিসাব লেখা।" },
    { time: "বিকাল ৫টা", title: "রিফিল challan", body: "খালি ২০টা প্ল্যান্টে গেল, ভরা এলো ২০টা — challan ধরে সব মিলল।" },
    { time: "রাত ১০টা", title: "দিনের report", body: "আজকের বিক্রি, বাকি, লাভ — ঘুমানোর আগেই পুরো দিন পরিষ্কার।" },
  ],
  en: [
    { time: "8 AM", title: "Godown opens", body: "Full stock by brand on your phone — clear before you count." },
    { time: "1 PM", title: "Sale & due", body: "10 cylinders to a hotel, half on due — logged in one tap." },
    { time: "5 PM", title: "Refill challan", body: "20 empties to the plant, 20 full back — matched by challan." },
    { time: "10 PM", title: "Day report", body: "Sales, dues and profit — the whole day clear before bed." },
  ],
} as const

export function PainSolution() {
  const { t, lang } = useLanguage()
  const bn = lang === "bn"
  const [open, setOpen] = useState(0)
  const [pos, setPos] = useState(55)
  const [touched, setTouched] = useState(false)
  const dragging = useRef(false)

  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    setPos(Math.max(10, Math.min(90, ((e.clientX - r.left) / r.width) * 100)))
  }
  const kpis = [
    { label: bn ? "আজকের বিক্রি" : "Today's sales", value: 56910, prefix: "৳" },
    { label: bn ? "মোট বাকি" : "Total due", value: 54472, prefix: "৳" },
    { label: bn ? "ভরা সিলিন্ডার" : "Full cylinders", value: 294, prefix: "" },
    { label: bn ? "আজকের রিফিল" : "Refills today", value: 74, prefix: "" },
  ]

  return (
    <section aria-labelledby="pain-heading" className="gh-paper gh-aurora-section border-b border-border">
      <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:flex-wrap sm:items-end sm:justify-between sm:text-left">
          <div className="max-w-2xl">
            <p className="gh-rise-in text-sm font-bold tracking-wide text-[#c026d3] dark:text-fuchsia-300">{t.pain.label}</p>
            <h2 id="pain-heading" className="gh-rise-in gh-heading-accent mt-2 text-4xl font-black tracking-tight text-balance sm:text-5xl" style={{ "--gh-delay": "0.08s" } as CSSProperties}>
              {t.pain.heading}
            </h2>
          </div>
          <p className="gh-rise-in max-w-sm text-sm leading-relaxed text-muted-foreground" style={{ "--gh-delay": "0.16s" } as CSSProperties}>{t.pain.side}</p>
        </div>

        {/* Idea 1 — Before / After draggable slider */}
        <Reveal delay={120} className="mt-10">
          <div
            role="slider" aria-label={bn ? "আগে-পরে তুলনা টানুন" : "Drag to compare before and after"}
            aria-valuenow={Math.round(pos)} aria-valuemin={10} aria-valuemax={90} tabIndex={0}
            onKeyDown={(e) => { if (e.key === "ArrowLeft") setPos((v) => Math.max(10, v - 4)); if (e.key === "ArrowRight") setPos((v) => Math.min(90, v + 4)) }}
            onPointerDown={(e) => { dragging.current = true; setTouched(true); e.currentTarget.setPointerCapture(e.pointerId); move(e) }}
            onPointerMove={(e) => { if (dragging.current) move(e) }}
            onPointerUp={() => { dragging.current = false }}
            className={`gh-ba gh-scrub-tilt relative h-[400px] touch-none overflow-hidden rounded-[1.75rem] border border-border shadow-2xl shadow-[#1e0a45]/20 select-none sm:h-[350px] ${touched ? "" : "gh-ba-hint"}`}
            style={{ "--gh-ba-x": `${pos}%` } as CSSProperties}
          >
            <div className="gh-ba-before absolute inset-0 p-5 sm:p-8">
              <span className="inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-black text-amber-800">{bn ? "আগে · কাগজের খাতা" : "Before · paper khata"}</span>
              <ul className="mt-6 max-w-[54%] space-y-3.5 text-[13px] leading-snug font-medium text-[#6b5d2e] sm:text-[15px]">
                {t.pain.items.map((item) => (
                  <li key={item.pain} className="flex gap-2"><X className="mt-0.5 size-4 shrink-0 text-red-500" aria-hidden="true" />{item.pain}</li>
                ))}
              </ul>
            </div>
            <div className="gh-ba-after absolute inset-0 p-5 text-white sm:p-8">
              <div className="ml-auto w-[40%] sm:w-[42%]">
                <span className="inline-block rounded-full bg-emerald-500 px-3 py-1 text-xs font-black">{bn ? "পরে · GasHisab" : "After · GasHisab"}</span>
                <div className="mt-4 grid gap-2.5">
                  {kpis.map((kpi) => (
                    <div key={kpi.label} className="rounded-2xl border border-white/20 bg-white/10 px-3.5 py-2.5 backdrop-blur-sm">
                      <span className="block text-[11px] opacity-75">{kpi.label}</span>
                      <b className="text-base leading-tight whitespace-nowrap sm:text-2xl"><CountUp value={kpi.value} prefix={kpi.prefix} durationMs={1600} /></b>
                    </div>
                  ))}
                </div>
                <p className="mt-2 text-[10px] opacity-60">{bn ? "উদাহরণের হিসাব" : "Example figures"}</p>
              </div>
            </div>
            <span className="gh-ba-handle" aria-hidden="true">
              <span className="grid size-12 place-items-center rounded-full bg-white text-[#7c3aed] shadow-xl ring-1 ring-black/10">
                <MoveHorizontal className="size-5" />
              </span>
            </span>
          </div>
          <p className="mt-3 text-center text-xs font-semibold text-muted-foreground">{bn ? "← handle টেনে আগে-পরে দেখুন →" : "← Drag the handle to compare →"}</p>
        </Reveal>

        {/* Idea 2 — Pain cards, tap to open the solution */}
        <div className="mt-10 grid items-start gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {t.pain.items.map((item, index) => {
            const Icon = PAIN_ICONS[index] ?? BookOpen
            const isOpen = open === index
            return (
              <Reveal key={item.pain} delay={index * 130} className={index % 2 === 1 ? "lg:mt-6" : undefined}>
                <article
                  onClick={() => setOpen(isOpen ? -1 : index)}
                  className={`gh-pain-card group relative cursor-pointer overflow-hidden rounded-3xl border bg-card p-6 text-center shadow-sm transition-colors sm:text-left ${isOpen ? "border-emerald-400/70 shadow-lg shadow-emerald-500/10" : "border-border"}`}
                  style={{ "--gh-tilt": index % 2 === 1 ? "0.7deg" : "-0.7deg", "--gh-delay": `${index * 0.45}s` } as CSSProperties}
                >
                  <span className="gh-pain-bar" aria-hidden="true" />
                  <div className="relative flex items-start justify-center sm:justify-between">
                    <span className="gh-pain-icon inline-flex rounded-2xl bg-gradient-to-br from-[#c026d3]/15 via-[#c026d3]/8 to-[#7c3aed]/12 p-3 ring-1 ring-[#c026d3]/15 dark:from-fuchsia-400/15 dark:to-emerald-400/10 dark:ring-fuchsia-400/20">
                      <Icon className="size-6 text-[#c026d3] dark:text-fuchsia-300" aria-hidden="true" />
                    </span>
                    <span className="gh-pain-num hidden font-mono text-sm font-black text-muted-foreground/70 sm:block" aria-hidden="true">{NUMERALS[lang][index]}</span>
                  </div>
                  <h3 className="relative mt-4 font-semibold text-card-foreground">{item.pain}</h3>
                  <div className={`gh-sol ${isOpen ? "gh-sol-open" : ""}`}>
                    <div className="overflow-hidden">
                      <p className="relative mt-3 flex gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-left text-sm leading-relaxed text-emerald-950 dark:border-emerald-400/25 dark:bg-emerald-400/10 dark:text-emerald-50">
                        <Check className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-300" aria-hidden="true" />
                        <span><b className="text-emerald-700 dark:text-emerald-300">{bn ? "GasHisab সমাধান: " : "GasHisab fix: "}</b>{item.solution}</span>
                      </p>
                    </div>
                  </div>
                  <p className="relative mt-3 flex items-center justify-center gap-1 text-xs font-bold text-[#7c3aed] sm:justify-start dark:text-emerald-300">
                    {isOpen ? (bn ? "বন্ধ করুন" : "Close") : (bn ? "সমাধান দেখুন" : "See the fix")}
                    <ChevronDown className={`size-4 transition-transform duration-500 ${isOpen ? "rotate-180" : "gh-arrow-bob"}`} aria-hidden="true" />
                  </p>
                </article>
              </Reveal>
            )
          })}
        </div>

        {/* Idea 3 — Dealer's day timeline */}
        <div className="mt-14">
          <h3 className="gh-rise-in text-center text-2xl font-black tracking-tight sm:text-3xl">
            {bn ? <>সকাল থেকে রাত, <span className="text-[#c026d3] dark:text-fuchsia-300">এক হিসাবেই</span></> : <>Morning to night, <span className="text-[#c026d3] dark:text-fuchsia-300">one hisab</span></>}
          </h3>
          <ol className="gh-timeline relative mt-8 grid gap-5 pl-10 md:grid-cols-4 md:pl-0">
            {TIMELINE[lang].map((step, index) => (
              <li key={step.time} className="gh-rise-in gh-card relative rounded-3xl border border-border bg-card p-5 shadow-sm" style={{ "--gh-delay": `${index * 0.18}s` } as CSSProperties}>
                <span className="gh-timeline-dot" style={{ "--gh-delay": `${index * 0.5}s` } as CSSProperties} aria-hidden="true" />
                <p className="text-xs font-black tracking-wide text-[#c026d3] dark:text-fuchsia-300">{step.time}</p>
                <h4 className="mt-1.5 font-bold text-card-foreground">{step.title}</h4>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}

export function Features() {
  const { t, lang } = useLanguage()

  return (
    <section id="features" aria-labelledby="features-heading" className="gh-aurora-section scroll-mt-20 border-b border-border">
      <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
        <div className="mx-auto max-w-2xl text-center sm:mx-0 sm:text-left">
          <p className="gh-rise-in text-sm font-bold tracking-wide text-[#7c3aed] dark:text-emerald-300">{t.features.label}</p>
          <h2 id="features-heading" className="gh-rise-in gh-heading-accent mt-2 text-4xl font-black tracking-tight text-balance sm:text-5xl">
            {t.features.heading}
          </h2>
          <p className="gh-rise-in mt-3 text-muted-foreground" style={{ "--gh-delay": "0.14s" } as CSSProperties}>{t.features.sub}</p>
        </div>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {t.features.items.map((feature, index) => {
            const Icon = FEATURE_ICONS[index] ?? Boxes
            return (
              <Reveal key={feature.title} delay={index * 70} className={`h-full ${[0,5,6,7].includes(index) ? "sm:col-span-2 lg:col-span-2" : ""} ${index>=6 ? "sm:col-span-1" : ""}`}>
                <article
                  className="gh-card group h-full rounded-2xl border border-border bg-card p-5 text-center shadow-sm hover:border-[#7c3aed]/60 sm:text-left hover:shadow-xl hover:shadow-[#1e0a45]/10 dark:hover:border-emerald-400/50 dark:hover:shadow-violet-500/5"
                  style={{ "--gh-delay": `${index * 0.4}s` } as CSSProperties}
                >
                  <div className="flex items-start justify-center sm:justify-between">
                    <div className="gh-live-icon inline-flex rounded-xl bg-[#7c3aed]/10 p-2.5 dark:bg-emerald-400/10" style={{ "--gh-delay": `${index * 0.35}s` } as CSSProperties}>
                      <Icon className="size-5.5 text-[#7c3aed] dark:text-emerald-300" aria-hidden="true" />
                    </div>
                    <span className="hidden font-mono text-xs font-bold text-muted-foreground sm:block" aria-hidden="true">
                      {NUMERALS[lang][index]}
                    </span>
                  </div>
                  <h3 className="mt-4 font-semibold text-card-foreground">{feature.title}</h3>
                  <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">{feature.description}</p>
                  {[0,5,6,7].includes(index) ? (
                    <span className="gh-bento-bars mt-5 hidden items-end gap-1.5 sm:flex" aria-hidden="true">
                      {[38,62,45,80,56,95,70].map((h,i)=>(
                        <span key={i} style={{height:`${h*0.42}px`,"--gh-delay":`${i*0.22+index*0.1}s`} as CSSProperties} />
                      ))}
                    </span>
                  ) : null}
                </article>
              </Reveal>
            )
          })}
        </div>

        <div className="gh-brand-mask mt-12 overflow-hidden" aria-hidden="true">
          <div className="gh-marquee-track flex w-max gap-3 pr-3">
            {[...t.marquee, ...t.marquee].map((word, i) => (
              <span key={i} className="shrink-0 rounded-full border border-[#7c3aed]/25 bg-card/80 px-4 py-2 text-sm font-bold whitespace-nowrap text-[#7c3aed] shadow-sm dark:border-emerald-400/25 dark:text-emerald-300">{word}</span>
            ))}
          </div>
          <div className="gh-marquee-track gh-marquee-reverse mt-3 flex w-max gap-3 pr-3">
            {[...t.marquee].reverse().concat([...t.marquee].reverse()).map((word, i) => (
              <span key={i} className="shrink-0 rounded-full border border-[#c026d3]/25 bg-card/60 px-4 py-2 text-sm font-bold whitespace-nowrap text-[#c026d3] shadow-sm dark:border-fuchsia-400/25 dark:text-fuchsia-300">{word}</span>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
