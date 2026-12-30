"use client";

import { useText } from "./language";
import type { Profile } from "./quote";

/** Who gave the price. For customer pages: <ArtisanIntro artisan={order.quote?.artisan} /> */
export function ArtisanIntro({ artisan }: { artisan?: Profile | null }) {
  const { language, t } = useText("artisanIntro");
  if (!artisan) return <p lang={language} className="text-sm text-[var(--color-indigo-muted)]">{t("missing")}</p>;
  const years = artisan.experience_years;
  return (
    <section lang={language} aria-label={t("title")} className="rounded-2xl border border-sand-wash bg-ivory p-4 text-left text-indigo-ink">
      <p className="text-sm font-semibold text-[var(--color-indigo-muted)]">{t("title")}</p>
      <p className="mt-1 text-xl font-bold break-words">{artisan.name}</p>
      <p className="break-words">{artisan.place}</p>
      <p>{years === 0 ? t("beginner") : t(years === 1 ? "oneYear" : "years", { years })}</p>
      <p className="mt-2 text-sm text-[var(--color-indigo-muted)]">{t("unchecked")}</p>
    </section>
  );
}
