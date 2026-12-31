"use client";

import { Heart, Palette, Star } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";

import { useAccount } from "@/components/market/account";
import { change, get, type Product, type Review, type ShopCard, type Workshop } from "@/components/market/api";
import { chooseArtisan } from "@/components/market/chosen";
import { CRAFT, Empty, Failed, GRID, Notice, Place, ProductCard, Rating, ServerPicture, useAction, useDate, useLoad, useMarket, useYears, Waiting, WorkshopCard, Wrong } from "@/components/market/parts";
import { CARD, MAIN_BUTTON, OTHER_BUTTON } from "@/components/voice/ScreenParts";

type Whole = { shop: ShopCard; products: Product[]; workshops: Workshop[]; reviews: Review[] };

/** An artisan's public shop. */
export default function StorefrontPage() {
  const { t } = useMarket();
  const id = useParams<{ id: string }>().id;
  const who = useAccount();
  const years = useYears();
  const router = useRouter();
  const { data, code, again } = useLoad(() => get<Whole>(`/artisans/${encodeURIComponent(id)}`), `${id} ${who.state}`);
  if (code) return <Failed code={code} again={again} />;
  if (!data) return <Waiting />;
  const { shop, products, workshops, reviews } = data;
  const mine = who.state === "in" && who.id === shop.id;
  const forSale = products.filter((product) => product.kind !== "past_work");
  const past = products.filter((product) => product.kind === "past_work");

  function commission() {
    chooseArtisan({ id: shop.id, name: shop.name });
    router.push("/");
  }
  return (
    <div className="flex flex-col gap-7">
      {mine && (
        <Notice>
          {t(shop.published ? "previewPublic" : "previewHidden")}{" "}
          <Link href="/artisan/shop" className="font-semibold underline underline-offset-4">{t("editShop")}</Link>
        </Notice>
      )}
      <section className={`flex flex-col gap-5 p-5 sm:flex-row ${CARD}`}>
        <ServerPicture id={shop.photo_id} alt={shop.name} className="size-36 shrink-0 rounded-2xl" />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <h1 className="font-display text-3xl leading-tight font-bold break-words">{shop.name}</h1>
          <Place place={shop.place} district={shop.district} />
          <p className="text-lg">{t(CRAFT[shop.craft])} · {years(shop.experience_years)}</p>
          <Rating rating={shop.rating} count={shop.reviews} />
          {shop.skills && <p className="text-base break-words"><strong>{t("skills")}:</strong> {shop.skills}</p>}
          {shop.apprentice && <p className="text-base font-semibold text-peacock-dark">{t("takesApprentices")}</p>}
          <p className="text-sm text-[var(--color-indigo-muted)]">{t("selfDeclared")}</p>
        </div>
      </section>
      {!mine && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {shop.custom
            ? <button type="button" onClick={commission} className={MAIN_BUTTON}><Palette aria-hidden="true" className="size-5 shrink-0" />{t("commission")}</button>
            : <p className="self-center text-base">{t("errNoCustom")}</p>}
          <FavouriteButton id={shop.id} />
        </div>
      )}
      {shop.story && <Part title={t("story")}><p className="text-lg leading-relaxed break-words whitespace-pre-line">{shop.story}</p></Part>}
      <Part title={t("tabProducts")}>
        {forSale.length ? <ul className={GRID}>{forSale.map((product) => <li key={product.id}><ProductCard product={product} /></li>)}</ul> : <Empty>{t("noProducts")}</Empty>}
      </Part>
      {past.length > 0 && <Part title={t("pastWork")}><ul className={GRID}>{past.map((product) => <li key={product.id}><ProductCard product={product} /></li>)}</ul></Part>}
      {workshops.length > 0 && <Part title={t("tabWorkshops")}><ul className={GRID}>{workshops.map((workshop) => <li key={workshop.id}><WorkshopCard workshop={workshop} /></li>)}</ul></Part>}
      <Part title={t("reviews")}><Reviews reviews={reviews} /></Part>
    </div>
  );
}

function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return <section><h2 className="mb-3 font-display text-2xl font-bold">{title}</h2>{children}</section>;
}

function Reviews({ reviews }: { reviews: Review[] }) {
  const { t } = useMarket();
  const date = useDate();
  if (reviews.length === 0) return <Empty>{t("noReviews")}</Empty>;
  return (
    <ul className="flex flex-col gap-3">
      {reviews.map((review) => (
        <li key={review.id} className={`p-4 ${CARD}`}>
          <p className="flex flex-wrap items-center gap-2 font-semibold">
            <span className="flex items-center gap-1"><Star aria-hidden="true" className="size-5 fill-marigold text-marigold-dark" />{t("ratingOf", { rating: review.rating })}</span>
            <span className="break-words">{review.customer_name}</span>
            <span className="text-sm font-normal text-[var(--color-indigo-muted)]">{date(review.created_at)}</span>
          </p>
          {review.body && <p className="mt-1 text-lg break-words">{review.body}</p>}
          <p className="mt-1 text-sm text-[var(--color-indigo-muted)]">{t("realBuyer")}</p>
        </li>
      ))}
    </ul>
  );
}

function FavouriteButton({ id }: { id: string }) {
  const { t } = useMarket();
  const who = useAccount();
  const router = useRouter();
  const customer = who.state === "in" && who.profile?.role === "customer";
  const { data, again } = useLoad(async () => (customer ? get<{ id: string }[]>("/favourites") : []), `${id} ${customer}`);
  const { busy, code, run } = useAction();
  if (who.state === "in" && !customer && who.profile) return null;
  const on = data?.some((shop) => shop.id === id) ?? false;
  function tap() {
    if (!customer) return router.push("/account");
    run(() => change(on ? "DELETE" : "PUT", `/favourites/${id}`)).then(again);
  }
  return (
    <div>
      <button type="button" aria-pressed={on} disabled={busy} onClick={tap} className={OTHER_BUTTON}>
        <Heart aria-hidden="true" className={`size-5 ${on ? "fill-coral text-coral" : ""}`} />
        {t(on ? "isFavourite" : "addFavourite")}
      </button>
      <Wrong code={code} />
    </div>
  );
}
