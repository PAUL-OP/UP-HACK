import type { MetadataRoute } from "next";

import { MARKET_ON } from "@/lib/market-on";
import en from "@/messages/en.json";

const icon = (src: string, sizes: string, purpose: "any" | "maskable" = "any") => ({ src: `/icons/${src}.png`, sizes, type: "image/png", purpose });

export default function manifest(): MetadataRoute.Manifest {
  const { pwa, nav } = en;
  return {
    id: "/", // never change this: phones know the installed app by it
    name: pwa.fullName,
    short_name: pwa.shortName,
    description: pwa.about,
    start_url: "/",
    scope: "/",
    display: "standalone",
    lang: "en-IN",
    dir: "ltr",
    background_color: "#FAF4E8",
    theme_color: "#1C1F4A",
    categories: ["shopping", "business"],
    icons: [icon("icon-192", "192x192"), icon("icon-512", "512x512"), icon("maskable-192", "192x192", "maskable"), icon("maskable-512", "512x512", "maskable")],
    shortcuts: [
      ...(MARKET_ON ? [{ name: nav.explore, url: "/market", icons: [icon("icon-192", "192x192")] }] : []),
      { name: nav.design, url: "/create", icons: [icon("icon-192", "192x192")] },
      { name: nav.artisanSide, url: "/artisan", icons: [icon("icon-192", "192x192")] },
    ],
  };
}
