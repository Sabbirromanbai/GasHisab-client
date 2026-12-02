import type { Metadata } from "next"
import { Archivo, Fraunces, Geist, Geist_Mono, Hind_Siliguri, Noto_Serif_Bengali } from "next/font/google"

import "@workspace/ui/globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { LOGO_DATA_URI } from "@/components/landing/logo-data"
import { cn } from "@workspace/ui/lib/utils";

const geist = Geist({subsets:['latin'],variable:'--font-sans'})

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
  metadataBase: new URL("https://gashisab.com.bd"),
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
    "LPG business software Chittagong",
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
    // Embedded logo (data URI) so the favicon works even where the public
    // JPG asset is absent. OG/Twitter images above keep the file path.
    icon: LOGO_DATA_URI,
    apple: LOGO_DATA_URI,
  },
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
        geist.variable,
        fraunces.variable,
        archivo.variable,
        notoSerifBengali.variable,
        hindSiliguri.variable
      )}
    >
      <body>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  )
}
