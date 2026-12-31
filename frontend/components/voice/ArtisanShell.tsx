"use client";

import { ShoppingBag, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";

import { ArchEdge, HEADER_LINK, HeritageFooter } from "../ui/HeritageChrome";
import { Logo } from "../ui/Logo";
import { USE_MOCKS } from "./artisanApi";
import { LanguageButton, useLanguage } from "./language";
import { Loading } from "./ScreenParts";

const WIDE = ["/artisan", "/artisan/shop", "/artisan/products", "/artisan/workshops"]; // pages with cards side by side
const ICON_LINK = HEADER_LINK + " min-w-11 shrink-0 justify-center";

/** One thing at a time stays narrow. An order, the wool and the schemes use two columns on a laptop. */
function pageWidth(path: string): string {
  if (WIDE.includes(path)) return "max-w-6xl";
  return /\/(quote|profile)$/.test(path) ? "max-w-xl" : "max-w-xl lg:max-w-6xl";
}

/** The frame around every artisan screen: name, language, profile, customer side. */
export function ArtisanShell({ children }: { children: ReactNode }) {
  const { language, t } = useLanguage();
  const width = pageWidth(usePathname() ?? "");
  return (
    <div lang={language} className="flex min-h-dvh w-full flex-col bg-parchment text-indigo-ink [font-family:var(--font-noto-sans-devanagari),var(--font-plus-jakarta-sans),sans-serif]">
      <header className="sticky top-0 z-30 bg-indigo">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-1 px-2 sm:px-6 lg:px-0">
          <Link href="/artisan" className="inline-flex min-h-11 items-center rounded-lg px-1 sm:px-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marigold">
            <Logo onDark className="text-xl min-[360px]:text-2xl" />
          </Link>
          <div className="flex items-center gap-1">
            <LanguageButton />
            <Link href="/artisan/profile" aria-label={t("menuProfile")} className={ICON_LINK}>
              <UserRound aria-hidden="true" className="size-6" />
            </Link>
            <Link href="/" aria-label={t("menuCustomer")} className={ICON_LINK}>
              <ShoppingBag aria-hidden="true" className="size-6" />
              <span className="hidden sm:inline">{t("menuCustomer")}</span>
            </Link>
          </div>
        </div>
        <ArchEdge />
      </header>
      <div className={`mx-auto w-full px-4 pt-6 pb-12 sm:px-6 xl:px-0 ${width}`}>
        {USE_MOCKS && (
          <p className="mb-3 rounded-xl bg-marigold px-3 py-2 text-center font-semibold text-indigo-ink">
            {t("sampleNotice")}
          </p>
        )}
        <main>
          {/* Next.js needs this because the order id is only known in the browser. */}
          <Suspense fallback={<Loading />}>{children}</Suspense>
        </main>
      </div>
      <HeritageFooter />
    </div>
  );
}
