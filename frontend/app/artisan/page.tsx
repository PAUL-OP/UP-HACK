"use client";

import { Eye } from "lucide-react";
import Link from "next/link";

import { isArtisan, useAccount, useArtisanProfile } from "../../components/market/account";
import { get, type Booking, type Product } from "../../components/market/api";
import { useLoad, useMarket } from "../../components/market/parts";
import { InstallCard } from "../../components/pwa/Install";
import { useLanguage } from "../../components/voice/language";
import { OrderBoard } from "../../components/voice/OrderBoard";
import { CARD } from "../../components/voice/ScreenParts";
import { ToolCards } from "../../components/voice/ToolCards";

/** Artisan screen 1: who you are, your orders, and all the other tools. */
export default function ArtisanHomePage() {
  const { t } = useLanguage();
  const { t: market } = useMarket();
  const who = useAccount();
  const mine = isArtisan(who);
  const profile = useArtisanProfile();
  return (
    <div className="flex flex-col gap-8">
      <section className={`relative overflow-hidden p-5 pt-6 ${CARD}`}>
        <div aria-hidden="true" className="weave-stripe absolute inset-x-0 top-0 h-1" />
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
          <div className="min-w-0">
            <h1 className="text-2xl leading-snug font-bold break-words sm:text-3xl">
              {profile ? t("greeting", { name: profile.name }) : t("greetingNoName")}
            </h1>
            <p className="mt-1 text-lg text-[var(--color-indigo-muted)]">{t("greetingText")}</p>
          </div>
          {who.state === "in" && mine && (
            <Link href={`/market/artisans/${who.id}`} className="flex min-h-12 items-center gap-2 text-lg font-semibold text-[var(--color-terracotta-dark)] underline underline-offset-4">
              <Eye aria-hidden="true" className="size-5 shrink-0" />
              {market("seeAsCustomer")}
            </Link>
          )}
        </div>
        {who.state === "in" && mine && <ShopFacts published={who.shop?.published ?? false} />}
      </section>

      {(who.state === "out" || (who.state === "in" && !mine)) && (
        <p className="rounded-2xl border border-marigold-dark bg-marigold-soft p-4 text-lg">
          {market("demoOrders")}{" "}
          <Link href="/account" className="font-semibold underline underline-offset-4">{market("signIn")}</Link>
        </p>
      )}
      <OrderBoard />
      <ToolCards />
      <InstallCard />
    </div>
  );
}

/** Three numbers from the account. One that cannot be loaded shows a dash, not a zero. */
function ShopFacts({ published }: { published: boolean }) {
  const { t } = useMarket();
  const products = useLoad(() => get<Product[]>("/my/products"), "my products");
  const bookings = useLoad(() => get<Booking[]>("/bookings"), "workshop bookings");
  const facts = [
    { href: "/artisan/shop", label: t("shopState"), value: t(published ? "shopStatePublic" : "shopStateHidden") },
    { href: "/artisan/products", label: t("productsShown"), value: products.data?.filter((product) => product.status === "published").length ?? "–" },
    { href: "/artisan/workshops", label: t("requestsWaiting"), value: bookings.data?.filter((booking) => booking.status === "requested").length ?? "–" },
  ];
  return (
    <ul className="mt-4 grid grid-cols-1 gap-x-6 border-t border-sand-border pt-2 sm:grid-cols-3">
      {facts.map(({ href, label, value }) => (
        <li key={href}>
          <Link href={href} className="flex min-h-12 items-center justify-between gap-3 rounded-lg text-base hover:underline sm:flex-col sm:items-start sm:justify-center sm:gap-0 sm:py-2">
            <span className="text-[var(--color-indigo-muted)]">{label}</span>
            <span className="text-xl font-bold">{value}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
