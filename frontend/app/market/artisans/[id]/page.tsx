"use client";

import { Heart, Palette, Star } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";

import { useAccount } from "@/components/market/account";
import { change, get, type Product, type Review, type ShopCard, type Workshop } from "@/components/market/api";
import { chooseArtisan } from "@/components/market/chosen";
import { CRAFT, Empty, Failed, LIST, Notice, Offers, PAIRS, Place, ProductCard, Rating, ServerPicture, useAction, useDate, useLoad, useMarket, useYears, Waiting, WorkshopCard, Wrong } from "@/components/market/parts";
import { CARD } from "@/components/voice/ScreenParts";

type Whole = { shop: ShopCard; products: Product[]; workshops: Workshop[]; reviews: Review[] };

/** An artisan's public shop. */
export default function StorefrontPage() {
  const { t, l } = useMarket();
  const id = useParams<{ id: string }>().id;
  const who = useAccount();
  const years = useYears();
  const router = useRouter();
  const { data, code, again } = useLoad(() => get<Whole>(`/artisans/${encodeURIComponent(id)}`), `${id} ${who.state}`);
  if (code) return <Failed code={code} again={again} />;
  if (!data) return <Waiting page />;
  const { shop, products, workshops, reviews } = data;
  const mine = who.state === "in" && who.id === shop.id;
  const forSale = products.filter((product) => product.kind !== "past_work");
  const past = products.filter((product) => product.kind === "past_work");
  // Past work first: what is for sale is in the list below anyway.
  const banner = past.find((product) => product.image_ids.length > 0)?.image_ids[0] ?? shop.preview_id;

  function commission() {
    chooseArtisan({ id: shop.id, name: shop.name });
    router.push("/create");
  }
  return (
    <div className="flex flex-col gap-5">
      {mine && (
        <Notice>
          {t(shop.published ? "previewPublic" : "previewHidden")}{" "}
          <Link href="/artisan/shop" className="font-semibold underline underline-offset-4">{t("editShop")}</Link>
        </Notice>
      )}
      <section className={`overflow-hidden ${CARD}`}>
        {/* One of the shop's own pictures as a banner. The whole picture is in a list below. */}
        {banner && <ServerPicture open id={banner} alt="" className="h-40 w-full object-[center_35%] sm:h-60 lg:h-80" />}
        <div className="flex flex-col gap-5 p-5 md:flex-row md:items-start lg:gap-8 lg:p-7">
          <ServerPicture open small id={shop.photo_id} alt={shop.name} className={`relative size-32 shrink-0 rounded-2xl border-4 border-ivory lg:size-44 ${banner ? "-mt-16 lg:-mt-24" : ""}`} />
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <h1 className="font-display text-2xl leading-tight font-bold break-words lg:text-3xl">{shop.name}</h1>
            <Place place={shop.place} district={shop.district} />
            <p className={l.text}>{t(CRAFT[shop.craft])} · {years(shop.experience_years)}</p>
            <Rating rating={shop.rating} count={shop.reviews} />
            {shop.skills && <p className={`${l.small} break-words`}><strong>{t("skills")}:</strong> {shop.skills}</p>}
            <Offers shop={shop} />
            <p className={`${l.tiny} text-[var(--color-indigo-muted)]`}>{t("selfDeclared")}</p>
          </div>
          {!mine && (
            <div className="flex flex-col gap-3 md:w-60 md:shrink-0">
              {shop.custom && <button type="button" onClick={commission} className={l.main}><Palette aria-hidden="true" className="size-4 shrink-0" />{t("commission")}</button>}
              {!shop.custom && <p className={l.small}>{t("errNoCustom")}</p>}
              <FavouriteButton id={shop.id} />
            </div>
          )}
        </div>
      </section>
      {shop.story && <Part title={t("story")}><p className={`max-w-3xl ${l.text} leading-relaxed break-words whitespace-pre-line`}>{shop.story}</p></Part>}
      <Part title={t("tabProducts")}>
        {forSale.length ? <ul className={PAIRS}>{forSale.map((product) => <li key={product.id}><ProductCard product={product} /></li>)}</ul> : <Empty>{t("noProducts")}</Empty>}
      </Part>
      {past.length > 0 && <Part title={t("pastWork")}><ul className={PAIRS}>{past.map((product) => <li key={product.id}><ProductCard product={product} /></li>)}</ul></Part>}
      {workshops.length > 0 && <Part title={t("tabWorkshops")}><ul className={LIST}>{workshops.map((workshop) => <li key={workshop.id}><WorkshopCard workshop={workshop} /></li>)}</ul></Part>}
      <Part title={t("reviews")}><Reviews reviews={reviews} /></Part>
    </div>
  );
}

function Part({ title, children }: { title: string; children: React.ReactNode }) {
  const { l } = useMarket();
  return <section><h2 className={`mb-3 ${l.title}`}>{title}</h2>{children}</section>;
}

function Reviews({ reviews }: { reviews: Review[] }) {
  const { t, l } = useMarket();
  const date = useDate();
  if (reviews.length === 0) return <Empty>{t("noReviews")}</Empty>;
  return (
    <ul className={LIST}>
      {reviews.map((review) => (
        <li key={review.id} className={`p-4 ${CARD}`}>
          <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
            <span className="flex items-center gap-1"><Star aria-hidden="true" className="size-4 fill-marigold text-marigold-dark" />{t("ratingOf", { rating: review.rating })}</span>
            <span className="break-words">{review.customer_name}</span>
            <span className={`${l.tiny} font-normal text-[var(--color-indigo-muted)]`}>{date(review.created_at)}</span>
          </p>
          {review.body && <p className={`mt-1 ${l.text} break-words`}>{review.body}</p>}
          <p className={`mt-1 ${l.tiny} text-[var(--color-indigo-muted)]`}>{t("realBuyer")}</p>
        </li>
      ))}
    </ul>
  );
}

function FavouriteButton({ id }: { id: string }) {
  const { t, l } = useMarket();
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
      <button type="button" aria-pressed={on} disabled={busy} onClick={tap} className={l.other}>
        <Heart aria-hidden="true" className={`size-4 ${on ? "fill-coral text-coral" : ""}`} />
        {t(on ? "isFavourite" : "addFavourite")}
      </button>
      <Wrong code={code} />
    </div>
  );
}
