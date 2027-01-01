"use client";

import { Stop } from "@/components/pwa/Stop";
import { useText } from "@/components/voice/language";

export default function NotFound() {
  const { t } = useText("pwa");
  return <Stop title={t("missingTitle")} text={t("missingText")} />;
}
