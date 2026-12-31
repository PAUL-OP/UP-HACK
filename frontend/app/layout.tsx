import type { Metadata, Viewport } from "next";
import { Playfair_Display, Plus_Jakarta_Sans, Noto_Sans_Devanagari } from "next/font/google";
import { OrderProvider } from "@/lib/order-context";
import "./globals.css";

const playfairDisplay = Playfair_Display({
  variable: "--font-playfair-display",
  subsets: ["latin"],
  style: ["normal", "italic"],
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const notoSansDevanagari = Noto_Sans_Devanagari({
  variable: "--font-noto-sans-devanagari",
  subsets: ["devanagari"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "KALASetu — Handwoven Carpet Designs from Your Motifs",
  description:
    "Turn a photo of a temple carving, block print, or motif into a weave-ready carpet chart with local Uttar Pradesh artisans.",
};

export const viewport: Viewport = {
  colorScheme: "only light",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${playfairDisplay.variable} ${plusJakartaSans.variable} ${notoSansDevanagari.variable} scroll-smooth`}
    >
      <body className="antialiased bg-parchment text-indigo font-body min-h-[100dvh] relative">
        {/* Subtle khadi paper grain texture across the whole canvas */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 bg-khadi-grain"
        />
        <div className="relative z-10 min-h-[100dvh]">
          <OrderProvider>{children}</OrderProvider>
        </div>
      </body>
    </html>
  );
}
