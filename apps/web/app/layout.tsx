import type { Metadata, Viewport } from "next"
import { Archivo, Fraunces, Geist_Mono, Hind_Siliguri, Inter, Noto_Serif_Bengali } from "next/font/google"

import "@workspace/ui/globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { PwaRegister } from "@/components/pwa-register"
import { OpeningSplash } from "@/components/opening-splash"
import { cn } from "@workspace/ui/lib/utils";

/* Glass Neon redesign: Inter is the Latin UI face everywhere (dashboard
   + auth), Hind Siliguri below carries every Bangla glyph. */
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
})

const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
})

/* Landing typography — editorial, anti-generic (see components/landing/landing.css).
   English display: Fraunces · English body: Archivo
   Bangla display: Noto Serif Bengali · Bangla body/UI: Hind Siliguri */
const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
  weight: ["600", "700", "900"],
})

const archivo = Archivo({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
})

const notoSerifBengali = Noto_Serif_Bengali({
  subsets: ["bengali"],
  variable: "--font-bn-display",
  display: "swap",
  weight: ["600", "700", "800"],
})

const hindSiliguri = Hind_Siliguri({
  subsets: ["bengali"],
  variable: "--font-bn-body",
  display: "swap",
  weight: ["400", "500", "600", "700"],
})

const SITE_DESCRIPTION =
  "GasHisab is the LPG dealer management SaaS built for Bangladesh: customer due tracking, refill/exchange workflow, cylinder stock, supplier due, expenses and daily reports — accurate to the last poisha."

export const metadata: Metadata = {
  metadataBase: new URL("https://gashisab-web.sabbirbai811.workers.dev"),
  title: {
    default: "GasHisab — LPG Dealer Management Software for Bangladesh",
    template: "%s | GasHisab",
  },
  description: SITE_DESCRIPTION,
  keywords: [
    "LPG dealer software Bangladesh",
    "gas dealer hisab",
    "LPG cylinder stock management",
    "refill management software",
    "dealer due tracking",
    "GasHisab",
    "LPG business software Bangladesh",
  ],
  authors: [{ name: "GasHisab" }],
  creator: "GasHisab",
  publisher: "GasHisab",
  applicationName: "GasHisab",
  category: "Business",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    siteName: "GasHisab",
    title: "GasHisab — Manage Your LPG Business Smarter",
    description: SITE_DESCRIPTION,
    images: [
      {
        url: "/gashisab-logo.jpg",
        width: 1254,
        height: 1254,
        alt: "GasHisab — Bangladesh's LPG Dealer SaaS",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "GasHisab — Manage Your LPG Business Smarter",
    description: SITE_DESCRIPTION,
    images: ["/gashisab-logo.jpg"],
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    // App icon: the cylinder + flame mark on the brand-green field
    // (public/icons/icon.svg). The manifest route (app/manifest.ts)
    // references the same file for installability. PNG raster icons
    // (incl. an Apple touch icon) can replace this later without any
    // other change.
    icon: [{ url: "/icons/icon.svg", type: "image/svg+xml" }],
    shortcut: "/icons/icon.svg",
  },
}

export const viewport: Viewport = {
  // Browser chrome + installed-app status bar in the brand's deep
  // bottle green; cover lets the app draw under notches, with
  // safe-area insets handled in the dashboard shell CSS.
  themeColor: "#0c3527",
  viewportFit: "cover",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(
        "antialiased",
        fontMono.variable,
        "font-sans",
        inter.variable,
        fraunces.variable,
        archivo.variable,
        notoSerifBengali.variable,
        hindSiliguri.variable
      )}
    >
      <body>
        <OpeningSplash />
        <ThemeProvider defaultTheme="dark">{children}</ThemeProvider>
        <PwaRegister />
      </body>
    </html>
  )
}
