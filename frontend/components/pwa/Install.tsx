"use client";

import { Download, Share, X } from "lucide-react";
import { useState } from "react";

import { useText } from "../voice/language";
import { askInstall, hideInstallCard, useApp, useInstallHidden } from "./app";

const BUTTON = "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-indigo px-5 text-base font-semibold text-ivory hover:bg-indigo/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marigold";

function IphoneSteps() {
  const { t } = useText("pwa");
  return (
    <ol className="flex list-decimal flex-col gap-1 pl-5 text-base">
      <li>{t("iphone1")} <Share aria-hidden="true" className="inline size-4" /></li>
      <li>{t("iphone2")}</li>
      <li>{t("iphone3")}</li>
    </ol>
  );
}

/** A quiet card. After "not now" it stays away for three months. */
export function InstallCard() {
  const { t } = useText("pwa");
  const { installed, canAsk, iphone } = useApp();
  const hidden = useInstallHidden();
  if (installed || hidden !== null || !(canAsk || iphone)) return null;
  return (
    <section aria-label={t("install")} className="relative flex flex-col gap-3 rounded-2xl border border-sand-border bg-ivory p-4 pr-14 shadow-heritage sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="text-lg font-bold">{t("installTitle")}</h2>
        {canAsk ? <p className="text-base text-indigo-muted">{t("installText")}</p> : <IphoneSteps />}
      </div>
      {canAsk && <button type="button" onClick={askInstall} className={BUTTON}><Download aria-hidden="true" className="size-5" />{t("install")}</button>}
      <button type="button" onClick={hideInstallCard} aria-label={t("notNow")} title={t("notNow")} className="absolute top-1.5 right-1.5 flex size-11 items-center justify-center rounded-full hover:bg-sand-wash">
        <X aria-hidden="true" className="size-5" />
      </button>
    </section>
  );
}

/** For people who look for it, also after they hid the card. */
export function InstallButton({ className = "" }: { className?: string }) {
  const { t } = useText("pwa");
  const { installed, canAsk, iphone } = useApp();
  const [open, setOpen] = useState(false);
  if (installed || !(canAsk || iphone)) return null;
  return (
    <div className={className}>
      <button type="button" aria-expanded={canAsk ? undefined : open} onClick={canAsk ? askInstall : () => setOpen(!open)} className={BUTTON}>
        <Download aria-hidden="true" className="size-5" />{t("install")}
      </button>
      {open && !canAsk && <div className="mt-3 text-left"><IphoneSteps /></div>}
    </div>
  );
}
