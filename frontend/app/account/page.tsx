"use client";

import { ChevronRight, Palette, Search } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, type ReactNode } from "react";

import { signOut, useAccount } from "@/components/market/account";
import { change, get, type Booking, type OrderRow, type Page, type ShopCard } from "@/components/market/api";
import { MAKING, OPEN, Sure } from "@/components/market/OrderParts";
import { ArtisanCard, Empty, Failed, GRID, money, StatusPill, useAction, useDate, useLoad, useMarket, Waiting, Wrong } from "@/components/market/parts";
import { NeedAccount } from "@/components/market/SignIn";
import { CARD, MAIN_BUTTON, OTHER_BUTTON } from "@/components/voice/ScreenParts";

/** Sign in, and then everything that belongs to a customer. */
export default function AccountPage() {
  const { t } = useMarket();
  const who = useAccount();
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-3xl font-bold break-words">
        {who.state === "in" && who.profile ? t("hello", { name: who.profile.name }) : t("myAccount")}
      </h1>
      <Suspense><Back /></Suspense>
      <NeedAccount>{who.state === "in" && who.profile?.role === "artisan" ? <ArtisanHere /> : <Dashboard />}</NeedAccount>
    </div>
  );
}

/** Somebody came here from their half-finished request. Only our own page is accepted. */
function Back() {
  const { t } = useMarket();
  const who = useAccount();
  if (useSearchParams().get("next") !== "/request" || who.state !== "in" || !who.profile) return null;
  return <Link href="/request" className={MAIN_BUTTON}>{t("backToRequest")}</Link>;
}

function ArtisanHere() {
  const { t } = useMarket();
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-3">
      <p className="text-lg">{t("artisanHere")}</p>
      <Link href="/artisan" className={MAIN_BUTTON}>{t("openArtisanSide")}</Link>
      <button type="button" onClick={signOut} className={OTHER_BUTTON}>{t("signOut")}</button>
    </div>
  );
}

function Dashboard() {
  const { t } = useMarket();
  const orders = useLoad(() => get<Page<OrderRow>>("/orders"), "orders", 30_000);
  const favourites = useLoad(() => get<(ShopCard | { id: string; name: null })[]>("/favourites"), "favourites");
  const list = orders.data?.items ?? [];
  const groups = [
    { title: t("ordersOpen"), items: list.filter((order) => OPEN.includes(order.status)) },
    { title: t("ordersMaking"), items: list.filter((order) => MAKING.includes(order.status)) },
    { title: t("ordersOld"), items: list.filter((order) => ["completed", "cancelled", "declined"].includes(order.status)) },
  ];
  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Link href="/market" className={MAIN_BUTTON}><Search aria-hidden="true" className="size-5" />{t("explore")}</Link>
        <Link href="/" className={OTHER_BUTTON}><Palette aria-hidden="true" className="size-5" />{t("ownDesign")}</Link>
      </div>
      {orders.code ? <Failed code={orders.code} again={orders.again} /> : !orders.data ? <Waiting /> : list.length === 0 ? <Empty>{t("noOrders")}</Empty> : groups.map(({ title, items }) => items.length > 0 && (
        <Section key={title} title={title}>
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">{items.map((order) => <li key={order.id}><OrderLine order={order} /></li>)}</ul>
        </Section>
      ))}
      <Section title={t("favourites")}>
        {favourites.code ? <Failed code={favourites.code} again={favourites.again} /> : !favourites.data ? <Waiting /> : favourites.data.length === 0 ? <Empty>{t("noFavourites")}</Empty> : (
          <ul className={GRID}>{favourites.data.map((shop) => <li key={shop.id}>{shop.name === null ? <GoneShop id={shop.id} again={favourites.again} /> : <ArtisanCard shop={shop} />}</li>)}</ul>
        )}
      </Section>
      <Bookings />
      <button type="button" onClick={signOut} className={`sm:max-w-xs ${OTHER_BUTTON}`}>{t("signOut")}</button>
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section><h2 className="mb-3 font-display text-2xl font-bold">{title}</h2>{children}</section>;
}

function OrderLine({ order }: { order: OrderRow }) {
  const { t } = useMarket();
  const date = useDate();
  return (
    <Link href={`/account/orders/${order.id}`} className={`flex items-center gap-3 p-4 hover:border-terracotta ${CARD}`}>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2"><StatusPill status={order.status} /><span className="text-sm text-[var(--color-indigo-muted)]">{date(order.created_at)}</span></span>
        <span className="mt-1.5 block text-lg leading-tight font-bold break-words">{order.product?.name ?? t("ownCarpet")}</span>
        <span className="block text-base break-words">{order.shop?.name}</span>
        <span className="block text-base">{order.quote ? `${money(order.quote.price_inr)} · ${t("aboutDays", { days: order.quote.days })}` : t("budgetValue", { price: money(order.budget_inr) })}</span>
      </span>
      <ChevronRight aria-hidden="true" className="size-6 shrink-0 text-[var(--color-terracotta-dark)]" />
    </Link>
  );
}

function GoneShop({ id, again }: { id: string; again: () => void }) {
  const { t } = useMarket();
  const { busy, run } = useAction();
  return (
    <div className={`flex h-full flex-col justify-between gap-3 p-4 ${CARD}`}>
      <p className="text-lg">{t("shopClosed")}</p>
      <button type="button" disabled={busy} onClick={() => run(() => change("DELETE", `/favourites/${id}`)).then(again)} className={OTHER_BUTTON}>{t("removeFavourite")}</button>
    </div>
  );
}

function Bookings() {
  const { t } = useMarket();
  const date = useDate();
  const { data, code, again, show } = useLoad(() => get<Booking[]>("/bookings"), "bookings");
  const { busy, code: failed, run } = useAction();
  return (
    <Section title={t("bookings")}>
      <Wrong code={failed} />
      {code ? <Failed code={code} again={again} /> : !data ? <Waiting /> : data.length === 0 ? <Empty>{t("noBookings")}</Empty> : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {data.map((booking) => (
            <li key={booking.id} className={`flex flex-col gap-2 p-4 ${CARD}`}>
              <p className="text-base font-semibold">{t(`booking_${booking.status}`)}</p>
              <p className="text-lg font-bold break-words">{booking.workshop?.title ?? t("errWorkshopGone")}</p>
              {booking.workshop && <p className="text-base">{date(booking.workshop.starts_on)} · {booking.workshop.place}</p>}
              <p className="text-base">{t("seatsValue", { count: booking.seats })}</p>
              {["requested", "accepted"].includes(booking.status) && (
                <Sure text={t("cancelBooking")} question={t("cancelBookingAsk")} busy={busy} onYes={() => run(async () => show(await change<Booking[]>("POST", `/bookings/${booking.id}/cancel`)))} />
              )}
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
