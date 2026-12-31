"use client";

import { SlidersHorizontal } from "lucide-react";
import { useEffect, useState } from "react";

import { codeOf, get, queryText, type Page, type Product, type ShopCard, type Workshop } from "@/components/market/api";
import { ArtisanCard, CRAFT, Empty, Failed, GRID, ProductCard, useMarket, Waiting, WORKSHOP, WorkshopCard } from "@/components/market/parts";
import { Field } from "@/components/market/SignIn";
import { readOptional } from "@/components/voice/shop";
import { OTHER_BUTTON } from "@/components/voice/ScreenParts";

const TABS = [
  { show: "products", text: "tabProducts" }, { show: "artisans", text: "tabArtisans" }, { show: "workshops", text: "tabWorkshops" },
] as const;
type Show = (typeof TABS)[number]["show"];
const NONE = { search: "", craft: "", district: "", min_price: "", max_price: "", kind: "", custom: false, workshops: false };
type Filters = typeof NONE;
const BOX = "mt-1.5 min-h-12 w-full rounded-xl border-[1.5px] border-sand-line bg-ivory px-3 text-base font-normal";

/** Everything artisans have published. No login is needed to look. */
export default function MarketPage() {
  const { t } = useMarket();
  const [show, setShow] = useState<Show>("products");
  const [filters, setFilters] = useState<Filters>(NONE);
  const [asked, setAsked] = useState<Filters>(NONE); // what the list shows, a moment after typing
  const set = (part: Partial<Filters>) => setFilters((now) => ({ ...now, ...part }));

  useEffect(() => {
    const timer = setTimeout(() => setAsked(filters), 350);
    return () => clearTimeout(timer);
  }, [filters]);

  function open(next: Show) {
    setShow(next);
    setFilters({ ...NONE, search: filters.search, craft: filters.craft, district: filters.district });
    setAsked({ ...NONE, search: filters.search, craft: filters.craft, district: filters.district });
  }
  const query = queryText({
    search: asked.search.trim(), craft: asked.craft, district: asked.district.trim(),
    ...(show === "products" && {
      min_price: readOptional(asked.min_price, 0, 10_000_000), max_price: readOptional(asked.max_price, 0, 10_000_000),
      kind: asked.kind, custom: asked.custom,
    }),
    ...(show === "artisans" && { custom: asked.custom, workshops: asked.workshops }),
    ...(show === "workshops" && { kind: asked.kind }),
  });

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-display text-3xl font-bold">{t("marketTitle")}</h1>
        <p className="mt-1 text-base text-[var(--color-indigo-muted)]">{t("marketNote")}</p>
      </div>
      <div role="group" aria-label={t("showWhat")} className="grid grid-cols-3 gap-2">
        {TABS.map((tab) => (
          <button key={tab.show} type="button" aria-pressed={show === tab.show} onClick={() => open(tab.show)}
            className={`min-h-12 rounded-xl border-[1.5px] px-1 text-sm font-semibold min-[360px]:text-base ${show === tab.show ? "border-indigo bg-indigo text-white" : "border-sand-line bg-ivory"}`}>
            {t(tab.text)}
          </button>
        ))}
      </div>
      <Field label={t("search")}>
        <input name="search" type="search" maxLength={80} value={filters.search} onChange={(e) => set({ search: e.target.value })} className={BOX} />
      </Field>
      <details className="rounded-2xl border border-sand-border bg-ivory p-3">
        <summary className="flex min-h-10 cursor-pointer items-center gap-2 text-base font-semibold">
          <SlidersHorizontal aria-hidden="true" className="size-5" />{t("filters")}
        </summary>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Field label={t("craft")}>
            <select name="craft" value={filters.craft} onChange={(e) => set({ craft: e.target.value })} className={BOX}>
              <option value="">{t("all")}</option>
              {Object.entries(CRAFT).map(([value, text]) => <option key={value} value={value}>{t(text)}</option>)}
            </select>
          </Field>
          <Field label={t("district")}>
            <input name="district" maxLength={80} value={filters.district} onChange={(e) => set({ district: e.target.value })} className={BOX} />
          </Field>
          {show === "products" && (
            <>
              <Field label={t("kind")}>
                <select name="kind" value={filters.kind} onChange={(e) => set({ kind: e.target.value })} className={BOX}>
                  <option value="">{t("all")}</option>
                  <option value="ready">{t("kindReady")}</option>
                  <option value="made_to_order">{t("kindMade")}</option>
                </select>
              </Field>
              <Field label={t("minPrice")}><input name="min_price" inputMode="numeric" value={filters.min_price} onChange={(e) => set({ min_price: e.target.value })} className={BOX} /></Field>
              <Field label={t("maxPrice")}><input name="max_price" inputMode="numeric" value={filters.max_price} onChange={(e) => set({ max_price: e.target.value })} className={BOX} /></Field>
            </>
          )}
          {show === "workshops" && (
            <Field label={t("kind")}>
              <select name="kind" value={filters.kind} onChange={(e) => set({ kind: e.target.value })} className={BOX}>
                <option value="">{t("all")}</option>
                {Object.entries(WORKSHOP).map(([value, text]) => <option key={value} value={value}>{t(text)}</option>)}
              </select>
            </Field>
          )}
          {show !== "workshops" && <Check name="custom" label={t("onlyCustom")} on={filters.custom} set={(custom) => set({ custom })} />}
          {show === "artisans" && <Check name="workshops" label={t("onlyWorkshops")} on={filters.workshops} set={(workshops) => set({ workshops })} />}
          <button type="button" onClick={() => setFilters(NONE)} className={OTHER_BUTTON}>{t("clearFilters")}</button>
        </div>
      </details>
      <Results key={show + query} show={show} query={query} />
    </div>
  );
}

function Check({ name, label, on, set }: { name: string; label: string; on: boolean; set: (on: boolean) => void }) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center gap-3 text-base font-semibold">
      <input type="checkbox" name={name} checked={on} onChange={(e) => set(e.target.checked)} className="size-6 accent-[var(--color-terracotta-dark)]" />
      {label}
    </label>
  );
}

function Results({ show, query }: { show: Show; query: string }) {
  const { t } = useMarket();
  const [items, setItems] = useState<(Product | ShopCard | Workshop)[] | null>(null);
  const [more, setMore] = useState(false);
  const [offset, setOffset] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [code, setCode] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    setCode(null);
    get<Page<Product | ShopCard | Workshop>>(`/${show}${query}${query ? "&" : "?"}offset=${offset}`).then(
      (page) => {
        if (!current) return;
        // Something new may have moved an item to the next page: show it once.
        setItems((old) => (offset === 0 ? page.items : [...(old ?? []), ...page.items.filter((item) => !old?.some((o) => o.id === item.id))]));
        setMore(page.more);
      },
      (error) => current && setCode(codeOf(error)),
    );
    return () => {
      current = false;
    };
  }, [show, query, offset, attempt]);

  if (code) return <Failed code={code} again={() => setAttempt((n) => n + 1)} />;
  if (!items) return <Waiting />;
  if (items.length === 0) return <Empty>{t(query ? "nothingFound" : "nothingYet")}</Empty>;
  return (
    <>
      <ul className={GRID}>
        {items.map((item) => (
          <li key={item.id}>
            {show === "products" ? <ProductCard product={item as Product} /> : show === "artisans" ? <ArtisanCard shop={item as ShopCard} /> : <WorkshopCard workshop={item as Workshop} />}
          </li>
        ))}
      </ul>
      {more && <button type="button" onClick={() => setOffset(offset + 24)} className={OTHER_BUTTON}>{t("showMore")}</button>}
    </>
  );
}
