"use client";

import { CircleAlert, ImageOff, LoaderCircle, MapPin, Star } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";

import { useText, type KeyOf } from "../voice/language";
import { formatNumber } from "../voice/quote";
import { CARD, OTHER_BUTTON } from "../voice/ScreenParts";
import { useAccount } from "./account";
import { codeOf, loadPicture, pictureUrl, type Craft, type Material, type Product, type ProductValues, type ShopCard, type Status, type Workshop } from "./api";

export type Key = KeyOf<"market">;
export const useMarket = () => useText("market");

export const CRAFT: Record<Craft, Key> = { knotted: "craftKnotted", tufted: "craftTufted", durrie: "craftDurrie", other: "craftOther" };
export const MATERIAL: Record<Material, Key> = { wool: "materialWool", cotton: "materialCotton", silk: "materialSilk", mixed: "materialMixed", other: "craftOther" };
export const KIND: Record<ProductValues["kind"], Key> = { ready: "kindReady", made_to_order: "kindMade", past_work: "kindPast" };
export const WORKSHOP: Record<Workshop["kind"], Key> = { visit: "workshopVisit", demo: "workshopDemo", course: "workshopCourse", apprenticeship: "workshopApprentice" };
export const STATUS: Record<Status, Key> = {
  requested: "stRequested", quoted: "stQuoted", accepted: "stAccepted", materials: "stMaterials", weaving: "stWeaving",
  finishing: "stFinishing", ready: "stReady", completed: "stCompleted", cancelled: "stCancelled", declined: "stDeclined",
};

const ERRORS: Record<string, Key> = {
  signed_out: "errSignedOut", not_set_up: "errNotSetUp", not_allowed: "errNotAllowed", customers_only: "errCustomersOnly",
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
      (error) => current && setState((old) => (quiet && old.key === key && old.data ? old : { key, code: codeOf(error) })),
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

export function Waiting() {
  const { t } = useMarket();
  return (
    <p role="status" className="flex items-center justify-center gap-3 py-12 text-lg">
      <LoaderCircle aria-hidden="true" className="size-6 animate-spin text-[var(--color-terracotta-dark)]" />
      {t("loading")}
    </p>
  );
}

export function Wrong({ code }: { code: string | null | undefined }) {
  const { t } = useMarket();
  if (!code) return null;
  return (
    <p role="alert" className="flex items-start gap-2 rounded-xl border-[1.5px] border-error-border bg-error-bg p-3 text-base">
      <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-coral" />
      <span className="min-w-0">{t(errorKey(code))}</span>
    </p>
  );
}

export function Failed({ code, again }: { code: string; again: () => void }) {
  const { t } = useMarket();
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
      <Wrong code={code} />
      <button type="button" onClick={again} className={OTHER_BUTTON}>{t("retry")}</button>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className={`p-8 text-center text-lg ${CARD}`}>{children}</div>;
}

export function Notice({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border border-marigold-dark bg-marigold-soft p-4 text-base">{children}</p>;
}

/** A picture from the server. Signed in, it is asked for with the login, because it may be private. */
export function ServerPicture({ id, alt, className = "" }: { id: string | null | undefined; alt: string; className?: string }) {
  const { t } = useMarket();
  const who = useAccount();
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const signedIn = who.state === "in";
  const waiting = who.state === "loading";
  useEffect(() => {
    setFailed(false);
    setSrc(null);
    if (!id || waiting) return;
    if (!signedIn) return setSrc(pictureUrl(id));
    let address: string | null = null;
    let current = true;
    loadPicture(id).then(
      (blob) => current && setSrc((address = URL.createObjectURL(blob))),
      () => current && setFailed(true),
    );
    return () => {
      current = false;
      if (address) URL.revokeObjectURL(address);
    };
  }, [id, signedIn, waiting]);
  if (!id || failed) {
    return (
      <span role="img" aria-label={t("noPhoto")} className={`flex items-center justify-center bg-sand-wash text-[var(--color-indigo-muted)] ${className}`}>
        <ImageOff aria-hidden="true" className="size-7" />
      </span>
    );
  }
  if (!src) return <span className={`block animate-pulse bg-sand-wash ${className}`} />;
  // eslint-disable-next-line @next/next/no-img-element -- served by our backend
  return <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} className={`object-cover ${className}`} />;
}

export function Rating({ rating, count }: { rating: number | null; count: number }) {
  const { t } = useMarket();
  if (!count || rating === null) return <p className="text-sm text-[var(--color-indigo-muted)]">{t("noReviews")}</p>;
  return (
    <p className="flex items-center gap-1 text-sm font-semibold">
      <Star aria-hidden="true" className="size-4 fill-marigold text-marigold-dark" />
      {t(count === 1 ? "ratingOne" : "ratingValue", { rating, count })}
    </p>
  );
}

export function Place({ place, district }: { place: string; district: string }) {
  return (
    <p className="flex items-start gap-1.5 text-base text-[var(--color-indigo-muted)]">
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
const LINK_CARD = [CARD, "flex h-full flex-col overflow-hidden hover:border-terracotta"].join(" ");

export function ArtisanCard({ shop }: { shop: ShopCard }) {
  const { t } = useMarket();
  const years = useYears();
  return (
    <Link href={`/market/artisans/${shop.id}`} className={LINK_CARD}>
      <ServerPicture id={shop.preview_id} alt={t("productPreview")} className="h-36 w-full" />
      <span className="flex flex-1 flex-col gap-1.5 p-4">
        <span className="flex items-center gap-3">
          <ServerPicture id={shop.photo_id} alt={shop.name} className="size-14 shrink-0 rounded-full" />
          <span className="min-w-0 text-xl leading-tight font-bold break-words">{shop.name}</span>
        </span>
        <Place place={shop.place} district={shop.district} />
        <span className="text-base">{t(CRAFT[shop.craft])} · {years(shop.experience_years)}</span>
        <Rating rating={shop.rating} count={shop.reviews} />
        <span className="mt-auto pt-2 font-semibold text-[var(--color-terracotta-dark)]">{t("viewShop")}</span>
      </span>
    </Link>
  );
}

export function Availability({ product }: { product: Pick<Product, "kind" | "stock"> }) {
  const { t } = useMarket();
  const text = product.kind !== "ready" ? t(KIND[product.kind]) : product.stock ? t("inStock", { count: product.stock }) : t("soldOut");
  return <span className="text-base font-semibold text-peacock-dark">{text}</span>;
}

export function ProductCard({ product, children }: { product: Product; children?: ReactNode }) {
  const { t } = useMarket();
  const body = (
    <>
      <ServerPicture id={product.image_ids[0]} alt={product.name} className="h-44 w-full" />
      <span className="flex flex-1 flex-col gap-1 p-4">
        <span className="text-xl leading-tight font-bold break-words">{product.name}</span>
        <span className="text-base break-words text-[var(--color-indigo-muted)]">{product.artisan_name}</span>
        {product.price_inr !== null && product.kind !== "past_work" && <span className="text-2xl font-bold">{money(product.price_inr)}</span>}
        <Availability product={product} />
        {product.custom && product.kind !== "past_work" && <span className="text-sm">{t("canCustomise")}</span>}
      </span>
    </>
  );
  return children
    ? <article className={`flex h-full flex-col overflow-hidden ${CARD}`}>{body}<div className="p-4 pt-0">{children}</div></article>
    : <Link href={`/market/products/${product.id}`} className={LINK_CARD}>{body}</Link>;
}

export function WorkshopCard({ workshop }: { workshop: Workshop }) {
  const { t } = useMarket();
  const date = useDate();
  return (
    <Link href={`/market/workshops/${workshop.id}`} className={`gap-1 p-4 ${LINK_CARD}`}>
      <span className="text-sm font-semibold text-[var(--color-terracotta-dark)]">{t(WORKSHOP[workshop.kind])}</span>
      <span className="text-xl leading-tight font-bold break-words">{workshop.title}</span>
      <span className="text-base break-words text-[var(--color-indigo-muted)]">{workshop.artisan_name}</span>
      <Place place={workshop.place} district={workshop.district} />
      <span className="text-base">{date(workshop.starts_on)} · {workshop.duration}</span>
      <span className="text-base font-semibold">{workshop.fee_inr ? t("feeAbout", { fee: formatNumber(workshop.fee_inr) }) : t("free")}</span>
      <span className="text-base text-peacock-dark">{workshop.places_left > 0 ? t("placesLeft", { count: workshop.places_left }) : t("full")}</span>
    </Link>
  );
}

export function StatusPill({ status }: { status: Status }) {
  const { t } = useMarket();
  const style = status === "requested" ? "bg-marigold" : ["cancelled", "declined", "quoted"].includes(status) ? "bg-sand-wash" : "bg-forest text-white";
  return <span className={`inline-block shrink-0 rounded-full px-3 py-1 text-sm font-semibold ${style}`}>{t(STATUS[status])}</span>;
}
