"use client";

import { RefreshCw, WifiOff } from "lucide-react";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, type ReactNode } from "react";

import { useText } from "../voice/language";
import { notePage, startApp, takeNewVersion, updateLater, useApp } from "./app";
import { BottomNav } from "./BottomNav";

/** Around every page: the bar at the bottom of a phone, "no internet" and "new version". */
export function AppFrame({ children }: { children: ReactNode }) {
  const path = usePathname();
  useEffect(startApp, []);
  useEffect(notePage, [path]);
  return (
    <div className="app-frame">
      {/* Its own boundary: now and then React mixed up the page with the menu beside it while starting (error 418). */}
      <Suspense>{children}</Suspense>
      <Notes />
      <BottomNav />
    </div>
  );
}

function Notes() {
  const { t, language } = useText("pwa");
  const { online, update } = useApp();
  return (
    <div lang={language} className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--app-nav)+0.5rem)] z-40 flex flex-col items-center gap-2 px-3 print:hidden">
      <div role="status">
        {!online && (
          <p className="pointer-events-auto flex max-w-xl items-start gap-2 rounded-xl bg-indigo px-4 py-2.5 text-base text-ivory shadow-heritage-lg">
            <WifiOff aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-marigold" />{t("offlineNote")}
          </p>
        )}
      </div>
      {update && online && (
        <section aria-label={t("updateTitle")} className="pointer-events-auto flex max-w-xl flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border border-marigold-dark bg-marigold-soft px-4 py-3 shadow-heritage-lg">
          <p className="min-w-0 flex-1 basis-56 text-base"><strong>{t("updateTitle")}</strong> {t("updateText")}</p>
          <div className="flex gap-2">
            <button type="button" onClick={takeNewVersion} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-indigo px-4 font-semibold text-ivory"><RefreshCw aria-hidden="true" className="size-4" />{t("updateNow")}</button>
            <button type="button" onClick={updateLater} className="min-h-11 rounded-xl px-3 font-semibold underline underline-offset-4">{t("updateLater")}</button>
          </div>
        </section>
      )}
    </div>
  );
}
