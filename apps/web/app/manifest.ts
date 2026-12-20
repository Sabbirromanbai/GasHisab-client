import type { MetadataRoute } from "next"

/**
 * Web app manifest — makes GasHisab installable ("Add to Home screen")
 * so dealers get a real app icon and a standalone, chrome-free window.
 * Brand colours come from the dashboard palette (dashboard.css):
 * deep bottle green #0c3527 is the brand anchor / splash background.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "GasHisab — LPG Dealer Management",
    short_name: "GasHisab",
    description:
      "LPG dealer management for Bangladesh: customer dues, refill/exchange workflow, cylinder stock, supplier dues, expenses and daily reports.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0c3527",
    theme_color: "#0c3527",
    categories: ["business", "productivity", "finance"],
    icons: [
      {
        src: "/icons/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icons/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
  }
}
