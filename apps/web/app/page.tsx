import "@/components/landing/landing.css"
import { SiteHeader } from "@/components/landing/site-header"
import { Hero } from "@/components/landing/hero"
import { Features, PainSolution } from "@/components/landing/sections"
import { HowItWorks, RefillWorkflow } from "@/components/landing/workflow"
import { Reports, WhyGasHisab } from "@/components/landing/reports-why"
import { Pricing } from "@/components/landing/pricing"
import { Reviews } from "@/components/landing/reviews"
import { AppDownload } from "@/components/landing/app-download"
import { StartCta, Faq, SiteFooter } from "@/components/landing/closing"
import { LanguageProvider } from "@/components/landing/language"
import { Reveal } from "@/components/landing/reveal"
import { SmoothScroll } from "@/components/landing/smooth-scroll"
import { PageChrome } from "@/components/landing/page-chrome"

export default function Page() {
  return (
    <LanguageProvider>
      <SmoothScroll />
      <PageChrome />
      <div className="min-h-svh bg-background text-foreground">
        <SiteHeader />
        <main>
          <Hero />
          <Reveal>
            <PainSolution />
          </Reveal>
          <Reveal>
            <Features />
          </Reveal>
          <Reveal>
            <HowItWorks />
          </Reveal>
          <Reveal>
            <RefillWorkflow />
          </Reveal>
          <Reveal>
            <Reports />
          </Reveal>
          <Reveal>
            <Reviews />
          </Reveal>
          <Reveal>
            <Pricing />
          </Reveal>
          <Reveal>
            <AppDownload />
          </Reveal>
          <Reveal>
            <WhyGasHisab />
          </Reveal>
          <Reveal>
            <StartCta />
          </Reveal>
          <Reveal>
            <Faq />
          </Reveal>
        </main>
        <Reveal>
          <SiteFooter />
        </Reveal>
      </div>
    </LanguageProvider>
  )
}
