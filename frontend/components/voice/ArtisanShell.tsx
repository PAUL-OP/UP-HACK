"use client";

import { Suspense, type ReactNode } from "react";

import { USE_MOCKS } from "./artisanApi";
import { LanguageProvider, useLanguage } from "./language";
import { Loading } from "./ScreenParts";

/** The frame around every artisan screen: name, language button, sample notice. */
export function ArtisanShell({ children }: { children: ReactNode }) {
  return (
    <LanguageProvider>
      <Frame>{children}</Frame>
    </LanguageProvider>
  );
}

function Frame({ children }: { children: ReactNode }) {
  const { language, setLanguage, t } = useLanguage();
  const other = language === "hi" ? "en" : "hi";
  return (
    <div lang={language} className="min-h-dvh w-full bg-parchment text-indigo-ink [font-family:var(--font-noto-sans-devanagari),var(--font-plus-jakarta-sans),sans-serif]">
      <div className="mx-auto max-w-md px-4 pb-10">
        <header className="flex items-center justify-between py-3">
          <span className="text-xl font-bold text-[var(--color-terracotta-dark)]">{t("appName")}</span>
          <button
            type="button"
            lang={other}
            onClick={() => setLanguage(other)}
            className="min-h-12 rounded-full border-2 border-[var(--color-terracotta-dark)] px-4 font-semibold text-[var(--color-terracotta-dark)]"
          >
            {t("switchLanguage")}
          </button>
        </header>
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
