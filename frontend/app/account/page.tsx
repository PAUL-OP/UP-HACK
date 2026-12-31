"use client";

import { ChevronRight, Palette, Search } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, type ReactNode } from "react";

import { signOut, useAccount } from "@/components/market/account";
import { change, get, type Booking, type OrderRow, type Page, type ShopCard } from "@/components/market/api";
import { MAKING, OPEN, Sure } from "@/components/market/OrderParts";
import { ArtisanCard, Empty, Failed, LIST, money, PageTitle, StatusPill, useAction, useDate, useLoad, useMarket, Waiting, Wrong } from "@/components/market/parts";
import { NeedAccount } from "@/components/market/SignIn";
import { cn } from "@/lib/utils";
import { CARD } from "@/components/voice/ScreenParts";

/** Sign in, and then everything that belongs to a customer. */
export default function AccountPage() {
  const { t } = useMarket();
  const who = useAccount();
  return (
    <div className="flex flex-col gap-5">
      <PageTitle>
        {who.state === "in" && who.profile ? t("hello", { name: who.profile.name }) : t("myAccount")}
      </PageTitle>
      <Suspense><Back /></Suspense>
      <NeedAccount>{who.state === "in" && who.profile?.role === "artisan" ? <ArtisanHere /> : <Dashboard />}</NeedAccount>
    </div>
  );
}

/** Somebody came here from their half-finished request. Only our own page is accepted. */
function Back() {
  const { t, l } = useMarket();
  const who = useAccount();
  if (useSearchParams().get("next") !== "/request" || who.state !== "in" || !who.profile) return null;
  return <Link href="/request" className={l.main}>{t("backToRequest")}</Link>;
}

function ArtisanHere() {
  const { t, l } = useMarket();
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-3">
      <p className={l.text}>{t("artisanHere")}</p>
      <Link href="/artisan" className={l.main}>{t("openArtisanSide")}</Link>
      <button type="button" onClick={signOut} className={l.other}>{t("signOut")}</button>
    </div>
  );
}

function Dashboard() {
  const { t, l } = useMarket();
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
      <div className="grid gap-3 lg:grid-cols-2">
        <Link href="/market" className={l.main}><Search aria-hidden="true" className="size-4" />{t("explore")}</Link>
        <Link href="/create" className={l.other}><Palette aria-hidden="true" className="size-4" />{t("ownDesign")}</Link>
      </div>
      {orders.code ? <Failed code={orders.code} again={orders.again} /> : !orders.data ? <Waiting /> : list.length === 0 ? <Empty>{t("noOrders")}</Empty> : groups.map(({ title, items }) => items.length > 0 && (
        <Section key={title} title={title}>
          <ul className={LIST}>{items.map((order) => <li key={order.id}><OrderLine order={order} /></li>)}</ul>
        </Section>
      ))}
      <Section title={t("favourites")}>
        {favourites.code ? <Failed code={favourites.code} again={favourites.again} /> : !favourites.data ? <Waiting /> : favourites.data.length === 0 ? <Empty>{t("noFavourites")}</Empty> : (
          <ul className={LIST}>{favourites.data.map((shop) => <li key={shop.id}>{shop.name === null ? <GoneShop id={shop.id} again={favourites.again} /> : <ArtisanCard shop={shop} />}</li>)}</ul>
        )}
      </Section>
      <Bookings />
      <button type="button" onClick={signOut} className={cn(l.other, "mx-auto lg:max-w-sm")}>{t("signOut")}</button>
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const { l } = useMarket();
  return <section><h2 className={`mb-3 ${l.title}`}>{title}</h2>{children}</section>;
}

function OrderLine({ order }: { order: OrderRow }) {
  const { t, l } = useMarket();
  const date = useDate();
  return (
    <Link href={`/account/orders/${order.id}`} className={`flex items-center gap-3 p-4 hover:border-terracotta ${CARD}`}>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2"><StatusPill status={order.status} /><span className={`${l.tiny} text-[var(--color-indigo-muted)]`}>{date(order.created_at)}</span></span>
        <span className={`mt-1.5 block ${l.text} leading-tight font-bold break-words`}>{order.product?.name ?? t("ownCarpet")}</span>
        <span className={`block ${l.small} break-words`}>{order.shop?.name}</span>
        <span className={`block ${l.small}`}>{order.quote ? `${money(order.quote.price_inr)} · ${t("aboutDays", { days: order.quote.days })}` : t("budgetValue", { price: money(order.budget_inr) })}</span>
      </span>
      <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-[var(--color-terracotta-dark)]" />
    </Link>
  );
}

function GoneShop({ id, again }: { id: string; again: () => void }) {
  const { t, l } = useMarket();
  const { busy, run } = useAction();
  return (
    <div className={`flex h-full flex-col justify-between gap-3 p-4 ${CARD}`}>
      <p className={l.text}>{t("shopClosed")}</p>
      <button type="button" disabled={busy} onClick={() => run(() => change("DELETE", `/favourites/${id}`)).then(again)} className={l.other}>{t("removeFavourite")}</button>
    </div>
  );
}

function Bookings() {
  const { t, l } = useMarket();
  const date = useDate();
  const { data, code, again, show } = useLoad(() => get<Booking[]>("/bookings"), "bookings");
  const { busy, code: failed, run } = useAction();
  return (
    <Section title={t("bookings")}>
      <Wrong code={failed} />
      {code ? <Failed code={code} again={again} /> : !data ? <Waiting /> : data.length === 0 ? <Empty>{t("noBookings")}</Empty> : (
        <ul className={LIST}>
          {data.map((booking) => (
            <li key={booking.id} className={`flex flex-col gap-2 p-4 ${CARD}`}>
              <p className={`${l.small} font-semibold`}>{t(`booking_${booking.status}`)}</p>
              <p className={`${l.text} font-bold break-words`}>{booking.workshop?.title ?? t("errWorkshopGone")}</p>
              {booking.workshop && <p className={l.small}>{date(booking.workshop.starts_on)} · {booking.workshop.place}</p>}
              <p className={l.small}>{t("seatsValue", { count: booking.seats })}</p>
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
