"use client";

import { CircleAlert, ImageOff, LoaderCircle, MapPin, Star } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";

import { useText, type KeyOf } from "../voice/language";
import { formatNumber } from "../voice/quote";
import { CARD } from "../voice/ScreenParts";
import { useIsArtisanSide, useLook } from "./look";
import { useAccount } from "./account";
import { codeOf, loadPicture, pictureUrl, type Craft, type Material, type Product, type ProductValues, type ShopCard, type Status, type Workshop } from "./api";

export type Key = KeyOf<"market">;
export const useMarket = () => ({ ...useText("market"), l: useLook() });

export const CRAFT: Record<Craft, Key> = { knotted: "craftKnotted", tufted: "craftTufted", durrie: "craftDurrie", other: "craftOther" };
export const MATERIAL: Record<Material, Key> = { wool: "materialWool", cotton: "materialCotton", silk: "materialSilk", mixed: "materialMixed", other: "craftOther" };
export const KIND: Record<ProductValues["kind"], Key> = { ready: "kindReady", made_to_order: "kindMade", past_work: "kindPast" };
export const WORKSHOP: Record<Workshop["kind"], Key> = { visit: "workshopVisit", demo: "workshopDemo", course: "workshopCourse", apprenticeship: "workshopApprentice" };
export const STATUS: Record<Status, Key> = {
  requested: "stRequested", quoted: "stQuoted", accepted: "stAccepted", materials: "stMaterials", weaving: "stWeaving",
  finishing: "stFinishing", ready: "stReady", completed: "stCompleted", cancelled: "stCancelled", declined: "stDeclined",
};

const ERRORS: Record<string, Key> = {
  offline: "errOffline", signed_out: "errSignedOut", not_set_up: "errNotSetUp", not_allowed: "errNotAllowed", customers_only: "errCustomersOnly",
  not_found: "errNotFound", order_not_found: "errNotFound", booking_not_found: "errNotFound", chart_not_found: "errChart",
  stale_quote: "errChanged", stale_status: "errChanged", changed_meanwhile: "errChanged", wrong_status: "errChanged",
  no_stock: "errNoStock", no_places: "errNoPlaces", already_booked: "errAlreadyBooked", product_unavailable: "errProductGone",
  artisan_unavailable: "errArtisanGone", workshop_unavailable: "errWorkshopGone", no_custom_orders: "errNoCustom",
  no_changes: "errNoChanges", invalid: "errInvalid", bad_image: "errBadImage", too_many_images: "errTooManyImages", review_closed: "errReviewClosed",
};
export const errorKey = (code: string): Key => ERRORS[code] ?? "errUnavailable";

/** Load something, and again when "again" is called. "every" asks quietly in the background. */
export function useLoad<T>(load: () => Promise<T>, key: string, every?: number) {
  const [state, setState] = useState<{ key: string; data?: T; code?: string }>({ key });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    const ask = (quiet: boolean) => load().then(
      (data) => current && setState({ key, data }),
      (error) => current && setState((old) => {
        // Without a connection, what is on the screen stays there, with everything typed into it.
        const keep = quiet || ["offline", "unavailable"].includes(codeOf(error));
        return keep && old.key === key && old.data ? old : { key, code: codeOf(error) };
      }),
    );
    ask(false);
    const timer = every && setInterval(() => document.visibilityState === "visible" && ask(true), every);
    return () => {
      current = false;
      if (timer) clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- "key" says when "load" is a different question
  }, [key, attempt, every]);
  const again = useCallback(() => setAttempt((n) => n + 1), []);
  const show = useCallback((data: T) => setState({ key, data }), [key]);
  const same = state.key === key;
  return { data: same ? state.data : undefined, code: same ? state.code : undefined, again, show };
}

/** Runs one action at a time and keeps its error. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const run = useCallback(async (action: () => Promise<unknown>) => {
    setBusy(true);
    setCode(null);
    try {
      await action();
      return true;
    } catch (error) {
      setCode(codeOf(error));
      return false;
    } finally {
      setBusy(false);
    }
  }, []);
  return { busy, code, run };
}

/** page: as high as the screen, so that the footer does not jump down when the page arrives. */
export function Waiting({ page = false }: { page?: boolean }) {
  const { t, l } = useMarket();
  return (
    <p role="status" className={`flex justify-center gap-3 py-12 ${page ? "min-h-[100dvh] items-start" : "items-center"} ${l.text}`}>
      <LoaderCircle aria-hidden="true" className="size-6 animate-spin text-[var(--color-terracotta-dark)]" />
      {t("loading")}
    </p>
  );
}

/** Empty cards in the place of the coming ones, so that the page does not jump when they arrive. */
export function WaitingCards({ grid }: { grid: string }) {
  const { t } = useMarket();
  return (
    <div role="status">
      <span className="sr-only">{t("loading")}</span>
      <div aria-hidden="true" className={grid}>
        {Array.from({ length: 6 }, (_, number) => (
          <span key={number} className={`flex flex-col overflow-hidden ${CARD}`}>
            <span className="aspect-square w-full animate-pulse bg-sand-wash" />
            <span className="flex flex-col gap-2.5 p-4">
              <span className="h-4 w-4/5 rounded bg-sand-wash" /><span className="h-3 w-3/5 rounded bg-sand-wash" /><span className="h-5 w-2/5 rounded bg-sand-wash" />
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

export function Wrong({ code }: { code: string | null | undefined }) {
  const { t, l } = useMarket();
  if (!code) return null;
  return (
    <p role="alert" className={`flex items-start gap-2 rounded-xl border-[1.5px] border-error-border bg-error-bg p-3 ${l.small}`}>
      <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-coral" />
      <span className="min-w-0">{t(errorKey(code))}</span>
    </p>
  );
}

export function Failed({ code, again }: { code: string; again: () => void }) {
  const { t, l } = useMarket();
  return (
    <div className="mx-auto flex w-full flex-col gap-4">
      <Wrong code={code} />
      <button type="button" onClick={again} className={l.other}>{t("retry")}</button>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  const { l } = useMarket();
  return <div className={`p-8 text-center ${l.text} ${CARD}`}>{children}</div>;
}

/** The heading of a customer page, as on the request and status pages. */
export function PageTitle({ children, note }: { children: ReactNode; note?: string }) {
  return (
    <div className="space-y-1.5 text-center">
      <h1 className="font-display text-[30px] leading-[1.12] font-bold break-words text-indigo sm:text-[34px]">{children}</h1>
      {note && <p className="text-sm text-indigo-muted">{note}</p>}
    </div>
  );
}

export function Notice({ children }: { children: ReactNode }) {
  const { l } = useMarket();
  return <p className={`rounded-2xl border border-marigold-dark bg-marigold-soft p-4 ${l.small}`}>{children}</p>;
}

type PictureProps = {
  id: string | null | undefined; alt: string; className?: string;
  small?: boolean; // for lists
  open?: boolean; // part of a public shop, so it needs no login and can come straight from the address
  whole?: boolean; // never cut: for a carpet, whose border belongs to the design
};

/** A picture from the server. The place it takes is the same before, with and without it. */
export function ServerPicture(props: PictureProps) {
  return <OnePicture key={props.id ?? ""} {...props} />;
}

function OnePicture({ id, alt, className = "", small = false, open = false, whole = false }: PictureProps) {
  const { t } = useMarket();
  const who = useAccount();
  const [blob, setBlob] = useState<string | null>(null);
  const [refused, setRefused] = useState(false); // not public after all, for example the owner's own hidden shop
  const [failed, setFailed] = useState(false);
  const signedIn = who.state === "in";
  const waiting = who.state === "loading";
  const direct = (open && !refused) || (!waiting && !signedIn);
  useEffect(() => {
    if (!id || waiting || direct) return;
    let address: string | null = null;
    let current = true;
    loadPicture(id, small).then(
      (data) => current && setBlob((address = URL.createObjectURL(data))),
      () => current && setFailed(true),
    );
    return () => {
      current = false;
      if (address) URL.revokeObjectURL(address);
    };
  }, [id, small, waiting, direct]);
  if (!id || failed) {
    return (
      <span role="img" aria-label={t("noPhoto")} className={`flex items-center justify-center bg-sand-wash text-[var(--color-indigo-muted)] ${className}`}>
        <ImageOff aria-hidden="true" className="size-7" />
      </span>
    );
  }
  const src = direct ? pictureUrl(id, small) : blob;
  if (!src) return <span className={`block animate-pulse bg-sand-wash ${className}`} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- served by our backend
    <img src={src} alt={alt} loading="lazy" decoding="async" onError={() => (direct && signedIn ? setRefused(true) : setFailed(true))}
      className={`bg-sand-wash ${whole ? "object-contain" : "object-cover"} ${className}`} />
  );
}

export function Rating({ rating, count }: { rating: number | null; count: number }) {
  const { t, l } = useMarket();
  if (!count || rating === null) return <p className={`${l.tiny} text-[var(--color-indigo-muted)]`}>{t("noReviews")}</p>;
  return (
    <p className={`flex items-center gap-1 ${l.tiny} font-semibold`}>
      <Star aria-hidden="true" className="size-4 fill-marigold text-marigold-dark" />
      {t(count === 1 ? "ratingOne" : "ratingValue", { rating, count })}
    </p>
  );
}

export function Place({ place, district }: { place: string; district: string }) {
  const { l } = useMarket();
  return (
    <p className={`flex items-start gap-1.5 ${l.small} text-[var(--color-indigo-muted)]`}>
      <MapPin aria-hidden="true" className="mt-1 size-4 shrink-0" />
      <span className="min-w-0 break-words">{place === district || !place ? district : `${place}, ${district}`}</span>
    </p>
  );
}

export function useDate() {
  const { language } = useMarket();
  return (day: string) => new Date(day).toLocaleDateString(language === "hi" ? "hi-IN" : "en-IN", {
    day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata",
  });
}

export function useYears() {
  const { t } = useMarket();
  return (years: number | null) => (years === null ? "" : years === 0 ? t("beginner") : t(years === 1 ? "yearsOne" : "years", { years }));
}

export const money = (price: number) => `₹${formatNumber(price)}`;
export const GRID = "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3";
/** Products on the customer side: two in a row on a phone (one on a very small one), four on a laptop. */
export const PAIRS = "grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:gap-4 md:grid-cols-3 xl:grid-cols-4";
/** The same with the filters beside them. */
export const BESIDE = "grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:gap-4 md:grid-cols-3";
/** Artisans: a picture of the person and of the work, side by side. */
export const SHOPS = "grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3";
/** Workshops, orders and reviews. */
export const LIST = "grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4";
const LINK_CARD = [CARD, "flex h-full flex-col overflow-hidden hover:border-terracotta"].join(" ");

/** What kind of work this artisan takes, in a few words. */
export function Offers({ shop }: { shop: ShopCard }) {
  const { t, l } = useMarket();
  const offers: [boolean, Key][] = [[shop.custom, "takesCustom"], [!shop.custom, "onlyReady"], [shop.has_workshops, "onlyWorkshops"], [shop.apprentice, "takesApprentices"]];
  return (
    <span className="flex flex-wrap gap-1.5">
      {offers.filter(([on]) => on).map(([, text]) => (
        <span key={text} className={`rounded-full border border-sand-line bg-parchment px-2.5 py-0.5 ${l.tiny} font-semibold text-peacock-dark`}>{t(text)}</span>
      ))}
    </span>
  );
}

export function ArtisanCard({ shop }: { shop: ShopCard }) {
  const { t, l } = useMarket();
  const years = useYears();
  return (
    <Link href={`/market/artisans/${shop.id}`} className={LINK_CARD}>
      <span className="grid grid-cols-2 gap-0.5">
        <ServerPicture open small id={shop.photo_id} alt={shop.name} className="aspect-square w-full" />
        <ServerPicture open small whole id={shop.preview_id} alt={t("productPreview")} className="aspect-square w-full" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1.5 p-4">
        <span className={`${l.title} leading-tight break-words`}>{shop.name}</span>
        <Place place={shop.place} district={shop.district} />
        <span className={l.small}>{t(CRAFT[shop.craft])} · {years(shop.experience_years)}</span>
        {shop.skills && <span className={`line-clamp-2 ${l.small} break-words text-[var(--color-indigo-muted)]`}>{shop.skills}</span>}
        <Offers shop={shop} />
        <span className="mt-auto flex flex-wrap items-center justify-between gap-x-3 pt-1">
          <Rating rating={shop.rating} count={shop.reviews} />
          <span className={`${l.small} font-semibold text-[var(--color-terracotta-dark)]`}>{t("viewShop")}</span>
        </span>
      </span>
    </Link>
  );
}

export function Availability({ product }: { product: Pick<Product, "kind" | "stock"> }) {
  const { t, l } = useMarket();
  const text = product.kind !== "ready" ? t(KIND[product.kind]) : product.stock ? t("inStock", { count: product.stock }) : t("soldOut");
  return <span className={`${l.small} font-semibold text-peacock-dark`}>{text}</span>;
}

export function ProductCard({ product, children }: { product: Product; children?: ReactNode }) {
  const { t, l } = useMarket();
  const artisan = useIsArtisanSide();
  const sale = product.kind !== "past_work";
  const facts = [t(MATERIAL[product.material]), ...(product.width_ft && product.length_ft ? [t("sizeValue", { width: product.width_ft, length: product.length_ft })] : [])];
  const body = (
    <>
      <ServerPicture open={!children} small whole id={product.image_ids[0]} alt={product.name} className={`w-full ${artisan ? "h-48" : "aspect-square"}`} />
      <span className={`flex flex-1 flex-col gap-1 ${artisan ? "p-4" : "p-3 sm:p-4"}`}>
        <span className={`${l.large} leading-tight font-bold break-words`}>{product.name}</span>
        <span className={`${l.small} break-words text-[var(--color-indigo-muted)]`}>{product.artisan_name}</span>
        <span className={`${l.tiny} text-[var(--color-indigo-muted)]`}>{facts.join(" · ")}</span>
        {/* At the bottom, so that the prices of one row stand on one line. */}
        <span className="mt-auto flex flex-col gap-0.5 pt-1.5">
          {product.price_inr !== null && sale && <span className={`${l.big} font-bold`}>{money(product.price_inr)}</span>}
          <Availability product={product} />
          {product.custom && sale && <span className={l.tiny}>{t("canCustomise")}</span>}
        </span>
      </span>
    </>
  );
  return children
    ? <article className={`flex h-full flex-col overflow-hidden ${CARD}`}>{body}<div className="p-4 pt-0">{children}</div></article>
    : <Link href={`/market/products/${product.id}`} className={LINK_CARD}>{body}</Link>;
}

export function WorkshopCard({ workshop }: { workshop: Workshop }) {
  const { t, l } = useMarket();
  const date = useDate();
  return (
    <Link href={`/market/workshops/${workshop.id}`} className={`flex flex-col gap-1 p-4 hover:border-terracotta ${CARD}`}>
      <span className={`${l.tiny} font-semibold text-[var(--color-terracotta-dark)]`}>{t(WORKSHOP[workshop.kind])}</span>
      <span className={`${l.title} leading-tight break-words`}>{workshop.title}</span>
      <span className={`${l.small} break-words text-[var(--color-indigo-muted)]`}>{workshop.artisan_name}</span>
      <Place place={workshop.place} district={workshop.district} />
      <span className={l.small}>{date(workshop.starts_on)} · {workshop.duration}</span>
      <span className={`${l.small} font-semibold`}>{workshop.fee_inr ? t("feeAbout", { fee: formatNumber(workshop.fee_inr) }) : t("free")}</span>
      <span className={`${l.small} text-peacock-dark`}>{workshop.places_left > 0 ? t("placesLeft", { count: workshop.places_left }) : t("full")}</span>
    </Link>
  );
}

export function StatusPill({ status }: { status: Status }) {
  const { t, l } = useMarket();
  const style = status === "requested" ? "bg-marigold" : ["cancelled", "declined", "quoted"].includes(status) ? "bg-sand-wash" : "bg-forest text-white";
  return <span className={`inline-block shrink-0 rounded-full px-3 py-1 ${l.tiny} font-semibold ${style}`}>{t(STATUS[status])}</span>;
}
