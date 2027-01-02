"use client";

import { useApp } from "@/components/pwa/app";
import { Stop, STOP_BUTTON } from "@/components/pwa/Stop";
import { useText } from "@/components/voice/language";

/** Only an address on this site, never somewhere else. */
function goBack() {
  const back = new URLSearchParams(location.search).get("back") ?? "/";
  const target = new URL(back, location.origin);
  location.replace(target.origin === location.origin && !target.pathname.startsWith("/offline") ? target.href : "/");
}

/** The service worker shows this when a page cannot be loaded and is not on the phone. */
export default function OfflinePage() {
  const { t } = useText("pwa");
  const { online } = useApp();
  return (
    <Stop title={t(online ? "onlineTitle" : "offlineTitle")} text={t(online ? "onlineText" : "offlineText")}>
      <button type="button" onClick={goBack} className={STOP_BUTTON}>{t("tryAgain")}</button>
    </Stop>
  );
}
