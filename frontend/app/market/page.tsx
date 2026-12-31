"use client";

import { SlidersHorizontal } from "lucide-react";
import { useEffect, useState } from "react";

import { codeOf, get, queryText, type Page, type Product, type ShopCard, type Workshop } from "@/components/market/api";
import { ArtisanCard, CRAFT, Empty, Failed, LIST, PageTitle, PAIRS, ProductCard, useMarket, Waiting, WORKSHOP, WorkshopCard } from "@/components/market/parts";
import { Field } from "@/components/market/SignIn";
import { readOptional } from "@/components/voice/shop";


const TABS = [
  { show: "products", text: "tabProducts" }, { show: "artisans", text: "tabArtisans" }, { show: "workshops", text: "tabWorkshops" },
] as const;
type Show = (typeof TABS)[number]["show"];
const NONE = { search: "", craft: "", district: "", min_price: "", max_price: "", kind: "", custom: false, workshops: false };
type Filters = typeof NONE;

/** Everything artisans have published. No login is needed to look. */
export default function MarketPage() {
  const { t, l } = useMarket();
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
      <PageTitle note={t("marketNote")}>{t("marketTitle")}</PageTitle>
      <div role="group" aria-label={t("showWhat")} className="mx-auto grid w-full max-w-2xl grid-cols-3 gap-2.5">
        {TABS.map((tab) => (
          <button key={tab.show} type="button" aria-pressed={show === tab.show} onClick={() => open(tab.show)}
            className={`min-h-[46px] rounded-xl border-[1.5px] px-1 ${l.small} font-semibold ${show === tab.show ? "border-indigo bg-indigo text-white" : "border-sand-line bg-ivory"}`}>
            {t(tab.text)}
          </button>
        ))}
      </div>
      <Field label={t("search")}>
        <input name="search" type="search" maxLength={80} value={filters.search} onChange={(e) => set({ search: e.target.value })} className={l.input} />
      </Field>
      <details className="rounded-2xl border border-sand-border bg-ivory p-4">
        <summary className={`flex min-h-10 cursor-pointer items-center gap-2 ${l.title}`}>
          <SlidersHorizontal aria-hidden="true" className="size-4 text-peacock" />{t("filters")}
        </summary>
        <div className="mt-3 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 lg:items-end">
          <Field label={t("craft")}>
            <select name="craft" value={filters.craft} onChange={(e) => set({ craft: e.target.value })} className={`heritage-select ${l.input}`}>
              <option value="">{t("all")}</option>
              {Object.entries(CRAFT).map(([value, text]) => <option key={value} value={value}>{t(text)}</option>)}
            </select>
          </Field>
          <Field label={t("district")}>
            <input name="district" maxLength={80} value={filters.district} onChange={(e) => set({ district: e.target.value })} className={l.input} />
          </Field>
          {show === "products" && (
            <>
              <Field label={t("kind")}>
                <select name="kind" value={filters.kind} onChange={(e) => set({ kind: e.target.value })} className={`heritage-select ${l.input}`}>
                  <option value="">{t("all")}</option>
                  <option value="ready">{t("kindReady")}</option>
                  <option value="made_to_order">{t("kindMade")}</option>
                </select>
              </Field>
              <Field label={t("minPrice")}><input name="min_price" inputMode="numeric" value={filters.min_price} onChange={(e) => set({ min_price: e.target.value })} className={l.input} /></Field>
              <Field label={t("maxPrice")}><input name="max_price" inputMode="numeric" value={filters.max_price} onChange={(e) => set({ max_price: e.target.value })} className={l.input} /></Field>
            </>
          )}
          {show === "workshops" && (
            <Field label={t("kind")}>
              <select name="kind" value={filters.kind} onChange={(e) => set({ kind: e.target.value })} className={`heritage-select ${l.input}`}>
                <option value="">{t("all")}</option>
                {Object.entries(WORKSHOP).map(([value, text]) => <option key={value} value={value}>{t(text)}</option>)}
              </select>
            </Field>
          )}
          {show !== "workshops" && <Check name="custom" label={t("onlyCustom")} on={filters.custom} set={(custom) => set({ custom })} />}
          {show === "artisans" && <Check name="workshops" label={t("onlyWorkshops")} on={filters.workshops} set={(workshops) => set({ workshops })} />}
          <button type="button" onClick={() => setFilters(NONE)} className={l.other}>{t("clearFilters")}</button>
        </div>
      </details>
      <Results key={show + query} show={show} query={query} />
    </div>
  );
}

function Check({ name, label, on, set }: { name: string; label: string; on: boolean; set: (on: boolean) => void }) {
  const { l } = useMarket();
  return (
    <label className={`flex min-h-[46px] cursor-pointer items-center gap-3 ${l.small} font-semibold`}>
      <input type="checkbox" name={name} checked={on} onChange={(e) => set(e.target.checked)} className={`${l.tick} accent-[var(--color-terracotta-dark)]`} />
      {label}
    </label>
  );
}

function Results({ show, query }: { show: Show; query: string }) {
  const { t, l } = useMarket();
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
      <ul className={show === "products" ? PAIRS : LIST}>
        {items.map((item) => (
          <li key={item.id}>
            {show === "products" ? <ProductCard product={item as Product} /> : show === "artisans" ? <ArtisanCard shop={item as ShopCard} /> : <WorkshopCard workshop={item as Workshop} />}
          </li>
        ))}
      </ul>
      {more && <button type="button" onClick={() => setOffset(offset + 24)} className={l.other}>{t("showMore")}</button>}
    </>
  );
}
