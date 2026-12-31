"use client";

import { GraduationCap, Info, Presentation, Ruler, SlidersHorizontal } from "lucide-react";
import type { ReactNode } from "react";

import { useLanguage, type MessageKey } from "./language";
import { formatNumber } from "./quote";
import { CARD, Picture } from "./ScreenParts";
import type { Craft, Material, Product, Shop } from "./shop";

/** Pieces of the shop and the catalogue that stay on this phone, for a version without accounts. */

export const CRAFT_TEXT: Record<Craft, MessageKey> = {
  knotted: "craftKnotted", tufted: "craftTufted", durrie: "craftDurrie", other: "craftOther",
};
export const MATERIAL_TEXT: Record<Material, MessageKey> = {
  wool: "materialWool", cotton: "materialCotton", silk: "materialSilk", mixed: "materialMixed", other: "craftOther",
};

export function PrototypeNote() {
  const { t } = useLanguage();
  return (
    <p className="flex items-start gap-3 rounded-2xl border border-marigold-dark bg-marigold-soft p-4 text-lg">
      <Info aria-hidden="true" className="mt-1 size-5 shrink-0" />
      {t("prototype")}
    </p>
  );
}

/** What the artisan offers. It is a listing: nothing can be booked. */
export function Offers({ shop }: { shop: Shop }) {
  const { t } = useLanguage();
  const offers = [
    { on: shop.custom, text: "offerCustom", icon: SlidersHorizontal },
    { on: shop.workshop, text: "offerWorkshop", icon: Presentation },
    { on: shop.apprentice, text: "offerApprentice", icon: GraduationCap },
  ] as const;
  if (!offers.some((offer) => offer.on)) return null;
  return (
    <div>
      <ul className="flex flex-wrap gap-2">
        {offers.filter((offer) => offer.on).map(({ text, icon: Icon }) => (
          <li key={text} className="flex items-center gap-2 rounded-full bg-peacock-soft px-4 py-2 text-base font-semibold">
            <Icon aria-hidden="true" className="size-5" />
            {t(text)}
          </li>
        ))}
      </ul>
      {(shop.workshop || shop.apprentice) && <p className="mt-2 text-base text-[var(--color-indigo-muted)]">{t("offerNote")}</p>}
    </div>
  );
}

export function ProductCard({ product, children }: { product: Product; children?: ReactNode }) {
  const { t } = useLanguage();
  return (
    <article className={`flex h-full flex-col overflow-hidden ${CARD}`}>
      <Picture src={product.photo} alt={product.name} className="h-48 w-full" />
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="text-xl leading-snug font-bold break-words">{product.name}</h3>
        <p className="text-base text-[var(--color-indigo-muted)]">
          {t(CRAFT_TEXT[product.craft])} · {t(MATERIAL_TEXT[product.material])}
        </p>
        {product.text && <p className="text-lg leading-snug break-words">{product.text}</p>}
        {product.width_ft && product.length_ft && (
          <p className="flex items-center gap-2 text-lg">
            <Ruler aria-hidden="true" className="size-5" />
            {t("sizeValue", { width: product.width_ft, length: product.length_ft })}
          </p>
        )}
        {!product.past && product.price_inr && <p className="text-2xl font-bold">{t("priceAbout", { price: formatNumber(product.price_inr) })}</p>}
        {!product.past && product.custom && <p className="text-base font-semibold text-peacock-dark">{t("productCustom")}</p>}
        {product.past && <p className="text-base font-semibold">{t("pastWork")}</p>}
        {children && <div className="mt-auto pt-2">{children}</div>}
      </div>
    </article>
  );
}
