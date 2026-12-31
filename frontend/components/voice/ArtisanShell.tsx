"use client";

import { ShoppingBag, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";

import { LotusGlyph } from "../ui/HeritageChrome";
import { USE_MOCKS } from "./artisanApi";
import { LanguageButton, useLanguage } from "./language";
import { Loading } from "./ScreenParts";

const WIDE = ["/artisan", "/artisan/shop", "/artisan/products", "/artisan/workshops"]; // pages with cards side by side
const ICON_LINK = "flex size-11 shrink-0 items-center justify-center rounded-full text-indigo-ink hover:bg-sand-wash";

/** The frame around every artisan screen: name, language, profile, customer side. */
export function ArtisanShell({ children }: { children: ReactNode }) {
  const { language, t } = useLanguage();
  const width = WIDE.includes(usePathname() ?? "") ? "max-w-5xl" : "max-w-xl";
  return (
    <div lang={language} className="min-h-dvh w-full bg-parchment text-indigo-ink [font-family:var(--font-noto-sans-devanagari),var(--font-plus-jakarta-sans),sans-serif]">
      <header className="border-b border-sand-border bg-ivory">
        <div aria-hidden="true" className="weave-stripe h-1.5" />
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-1 px-3 py-2 sm:px-4">
          <Link href="/artisan" className="flex min-h-11 items-center gap-1.5">
            <LotusGlyph className="hidden size-6 min-[360px]:block" />
            <span className="font-display text-xl font-bold text-[var(--color-terracotta-dark)]">{t("appName")}</span>
          </Link>
          <div className="flex items-center gap-1">
            <LanguageButton />
            <Link href="/artisan/profile" aria-label={t("menuProfile")} className={ICON_LINK}>
              <UserRound aria-hidden="true" className="size-6" />
            </Link>
            <Link href="/" aria-label={t("menuCustomer")} className={`${ICON_LINK} sm:w-auto sm:gap-2 sm:px-3`}>
              <ShoppingBag aria-hidden="true" className="size-6" />
              <span className="hidden font-semibold sm:inline">{t("menuCustomer")}</span>
            </Link>
          </div>
        </div>
      </header>
      <div className={`mx-auto px-4 pt-3 pb-12 ${width}`}>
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
    </div>
  );
}
