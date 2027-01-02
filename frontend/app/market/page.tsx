"use client";

import { SlidersHorizontal } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import { codeOf, get, queryText, type Page, type Product, type ShopCard, type Workshop } from "@/components/market/api";
import { ArtisanCard, BESIDE, CRAFT, Empty, Failed, LIST, PageTitle, ProductCard, SHOPS, useMarket, Waiting, WaitingCards, WORKSHOP, WorkshopCard } from "@/components/market/parts";
import { Field } from "@/components/market/SignIn";
import { InstallCard } from "@/components/pwa/Install";
import { readOptional } from "@/components/voice/shop";


const TABS = [
  { show: "products", text: "tabProducts" }, { show: "artisans", text: "tabArtisans" }, { show: "workshops", text: "tabWorkshops" },
] as const;
type Show = (typeof TABS)[number]["show"];
const NONE = { search: "", craft: "", district: "", min_price: "", max_price: "", kind: "", custom: false, workshops: false };
type Filters = typeof NONE;

/** What the address asks for, so that "back", a reload and a shared link show the same list. */
function fromAddress(address: URLSearchParams): { show: Show; filters: Filters } {
  const text = (name: string) => (address.get(name) ?? "").slice(0, 80);
  return {
    show: TABS.find((tab) => tab.show === address.get("show"))?.show ?? "products",
    filters: {
      search: text("search"), craft: text("craft") in CRAFT ? text("craft") : "", district: text("district"),
      min_price: text("min_price"), max_price: text("max_price"), kind: text("kind"),
      custom: address.get("custom") === "true", workshops: address.get("workshops") === "true",
    },
  };
}

/** Everything artisans have published. No login is needed to look. */
export default function MarketPage() {
  return <Suspense fallback={<Waiting page />}><Market /></Suspense>; // the address is only known in the browser
}

function Market() {
  const { t, l } = useMarket();
  const address = useSearchParams();
  const [start] = useState(() => fromAddress(address));
  const [show, setShow] = useState<Show>(start.show);
  const [filters, setFilters] = useState<Filters>(start.filters);
  const [asked, setAsked] = useState<Filters>(start.filters); // what the list shows, a moment after typing
  const [open, setOpen] = useState(false); // the filters on a phone
  const set = (part: Partial<Filters>) => setFilters((now) => ({ ...now, ...part }));

  useEffect(() => {
    const timer = setTimeout(() => setAsked(filters), 350);
    return () => clearTimeout(timer);
  }, [filters]);

  useEffect(() => {
    window.history.replaceState(null, "", location.pathname + queryText({ ...asked, show: show === "products" ? "" : show }));
  }, [asked, show]);

  function choose(next: Show) {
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

  const used = Object.entries(filters).filter(([name, value]) => name !== "search" && value).length;
  return (
    <div className="flex flex-col gap-5">
      <PageTitle note={t("marketNote")}>{t("marketTitle")}</PageTitle>
      <div className="grid items-start gap-4 lg:grid-cols-[17rem_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-8">
      <div role="group" aria-label={t("showWhat")} className="grid w-full grid-cols-3 gap-2.5 lg:col-start-2 lg:max-w-xl">
        {TABS.map((tab) => (
          <button key={tab.show} type="button" aria-pressed={show === tab.show} onClick={() => choose(tab.show)}
            className={`min-h-[46px] rounded-xl border-[1.5px] px-1 ${l.small} font-semibold ${show === tab.show ? "border-indigo bg-indigo text-white" : "border-sand-line bg-ivory"}`}>
            {t(tab.text)}
          </button>
        ))}
      </div>
      <div className="flex flex-col gap-3 lg:sticky lg:top-24 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:gap-4 lg:rounded-2xl lg:border lg:border-sand-border lg:bg-ivory lg:p-4">
      <Field label={t("search")}>
        <input name="search" type="search" maxLength={80} value={filters.search} onChange={(e) => set({ search: e.target.value })} className={l.input} />
      </Field>
        {/* Always open at the side of a laptop. On a phone they open with a tap. */}
        <button type="button" aria-expanded={open} aria-controls="filters" onClick={() => setOpen(!open)} className={`lg:hidden ${l.other}`}>
          <SlidersHorizontal aria-hidden="true" className="size-4 text-peacock" />{t("filters")}{used > 0 && ` (${used})`}
        </button>
        <div id="filters" className={`grid-cols-1 gap-3.5 rounded-2xl border border-sand-border bg-ivory p-4 sm:grid-cols-2 sm:items-end lg:grid lg:grid-cols-1 lg:border-0 lg:p-0 ${open ? "grid" : "hidden"}`}>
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
      </div>
      <div className="flex min-w-0 flex-col gap-5 lg:col-start-2">
        <Results key={show + query} show={show} query={query} />
      </div>
      </div>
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
  const grid = show === "products" ? BESIDE : show === "artisans" ? SHOPS : LIST;
  if (!items) return <WaitingCards grid={grid} />;
  if (items.length === 0) return <Empty>{t(query ? "nothingFound" : "nothingYet")}</Empty>;
  return (
    <>
      <ul className={grid}>
        {items.map((item) => (
          <li key={item.id}>
            {show === "products" ? <ProductCard product={item as Product} /> : show === "artisans" ? <ArtisanCard shop={item as ShopCard} /> : <WorkshopCard workshop={item as Workshop} />}
          </li>
        ))}
      </ul>
      {more && <button type="button" onClick={() => setOffset(offset + 24)} className={l.other}>{t("showMore")}</button>}
      <InstallCard /> {/* only now, or the products would push it down */}
    </>
  );
}
