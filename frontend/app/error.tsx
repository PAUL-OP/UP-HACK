"use client";

import { useEffect } from "react";

import { Stop, STOP_BUTTON } from "@/components/pwa/Stop";
import { useText } from "@/components/voice/language";

/** For example a part of the page that could not be loaded on a bad connection. */
export default function ErrorPage({ error }: { error: Error }) {
  const { t } = useText("pwa");
  useEffect(() => console.error(error), [error]);
  return (
    <Stop title={t("brokenTitle")} text={t("brokenText")}>
      <button type="button" onClick={() => location.reload()} className={STOP_BUTTON}>{t("tryAgain")}</button>
    </Stop>
  );
}
