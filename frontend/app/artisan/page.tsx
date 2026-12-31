"use client";

import { ChevronRight, CircleCheck, CircleOff, Clock, Eye, Hammer, HandHeart, Inbox, Landmark, Package, PackageCheck, RefreshCw, Sparkles, Spool, Store, UserRound } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { MARKET_ON } from "@/lib/market-on";
import { imageUrl, listOrders, type Order } from "../../components/voice/artisanApi";
import { useLanguage, type MessageKey } from "../../components/voice/language";
import { formatNumber } from "../../components/voice/quote";
import { CARD, Days, Loading, OrderName, OTHER_BUTTON, Picture, Problem, StatusBadge } from "../../components/voice/ScreenParts";
import { loadProblem } from "../../components/voice/useOrder";
import { isArtisan, useAccount, useArtisanProfile } from "../../components/market/account";
import type { OrderRow } from "../../components/market/api";
import { ServerPicture, useMarket } from "../../components/market/parts";

type Status = Order["status"];
type Group = { id: string; statuses: Status[]; title: MessageKey; icon: typeof Clock; edge: string };
const FIRST = 6; // orders per group until the artisan asks for all

const DEMO_GROUPS: Group[] = [
  { id: "requested", statuses: ["requested"], title: "sectionNew", icon: Sparkles, edge: "border-t-marigold" },
  { id: "quoted", statuses: ["quoted"], title: "sectionQuoted", icon: Clock, edge: "border-t-terracotta" },
  { id: "accepted", statuses: ["accepted"], title: "sectionAccepted", icon: CircleCheck, edge: "border-t-forest" },
];
const OWN_GROUPS: Group[] = [
  ...DEMO_GROUPS,
  { id: "making", statuses: ["materials", "weaving", "finishing", "ready"], title: "sectionMaking", icon: Hammer, edge: "border-t-peacock" },
  { id: "completed", statuses: ["completed"], title: "sectionCompleted", icon: PackageCheck, edge: "border-t-indigo" },
  { id: "ended", statuses: ["cancelled", "declined"], title: "sectionEnded", icon: CircleOff, edge: "border-t-sand-line" },
];

const TOOLS: { href: string; icon: typeof Clock; title: MessageKey; text: MessageKey; local?: boolean }[] = [
  { href: "/artisan/profile", icon: UserRound, title: "menuProfile", text: "menuProfileText" },
  { href: "/artisan/shop", icon: Store, title: "menuShop", text: "menuShopText", local: !MARKET_ON },
  { href: "/artisan/products", icon: Package, title: "menuProducts", text: "menuProductsText", local: !MARKET_ON },
  ...(MARKET_ON ? [{ href: "/artisan/workshops", icon: HandHeart, title: "menuWorkshops", text: "menuWorkshopsText" } as const] : []),
  { href: "/artisan/wool", icon: Spool, title: "menuWool", text: "menuWoolText" }, // Lakshya's page
  { href: "/artisan/opportunities", icon: Landmark, title: "menuOpportunities", text: "menuOpportunitiesText" }, // Pranjal's page
];

/** Artisan screen 1: every request, new ones first, and the other tools. */
export default function ArtisanHomePage() {
  const { t } = useLanguage();
  const { t: market } = useMarket();
  const who = useAccount();
  const mine = isArtisan(who);
  const groups = mine ? OWN_GROUPS : DEMO_GROUPS;
  const profile = useArtisanProfile();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [problem, setProblem] = useState<MessageKey | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [only, setOnly] = useState<string | null>(null); // the summary card that was tapped

  useEffect(() => {
    let current = true;
    setOrders(null);
    setProblem(null);
    listOrders().then(
      (loaded) => current && setOrders(loaded),
      (error) => current && setProblem(loadProblem(error)),
    );
    return () => {
      current = false;
    };
  }, [attempt, who.state]);

  const reload = () => setAttempt((n) => n + 1);
  const inGroup = (group: Group) => orders?.filter((order) => group.statuses.includes(order.status)) ?? [];
  const shown = groups.filter((group) => (only ? group.id === only : inGroup(group).length > 0));
  return (
    <div className="flex flex-col gap-8">
      <section className={`relative overflow-hidden p-5 pt-6 ${CARD}`}>
        <div aria-hidden="true" className="weave-stripe absolute inset-x-0 top-0 h-1" />
        <h1 className="text-2xl leading-snug font-bold break-words sm:text-3xl">
          {profile ? t("greeting", { name: profile.name }) : t("greetingNoName")}
        </h1>
        <p className="mt-1 text-lg text-[var(--color-indigo-muted)]">{t("greetingText")}</p>
      </section>

      {(who.state === "out" || (who.state === "in" && !mine)) && (
        <p className="rounded-2xl border border-marigold-dark bg-marigold-soft p-4 text-lg">
          {market("demoOrders")}{" "}
          <Link href="/account" className="font-semibold underline underline-offset-4">{market("signIn")}</Link>
        </p>
      )}
      {who.state === "in" && mine && (
        <Link href={`/market/artisans/${who.id}`} className="flex min-h-12 items-center gap-2 self-start text-lg font-semibold text-[var(--color-terracotta-dark)] underline underline-offset-4">
          <Eye aria-hidden="true" className="size-5" />
          {market("seeAsCustomer")}
        </Link>
      )}

      <section aria-labelledby="orders" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="orders" className="text-2xl font-bold">{t("listTitle")}</h2>
          <button
            type="button"
            onClick={reload}
            className="flex min-h-12 items-center gap-2 rounded-xl border-[1.5px] border-indigo/80 bg-ivory px-5 text-lg font-semibold hover:bg-sand-wash"
          >
            <RefreshCw aria-hidden="true" className="size-5" />
            {t("refresh")}
          </button>
        </div>

        {problem && <Problem message={problem} onRetry={reload} />}
        {!problem && orders === null && <Loading />}
        {orders?.length === 0 && (
          <div className={`p-8 text-center ${CARD}`}>
            <Inbox aria-hidden="true" className="mx-auto size-12 text-[var(--color-terracotta-dark)]" />
            <p className="mt-3 text-xl font-semibold">{t("emptyList")}</p>
            <p className="mt-1 text-lg text-[var(--color-indigo-muted)]">{t("emptyHint")}</p>
          </div>
        )}

        {orders && orders.length > 0 && (
          <>
            <div className="grid grid-cols-3 gap-2 sm:gap-4">
              {groups.map(({ id: status, title, icon: Icon, edge, ...group }) => (
                <button
                  key={status}
                  type="button"
                  data-status={status}
                  aria-pressed={only === status}
                  onClick={() => setOnly(only === status ? null : status)}
                  className={`flex min-h-28 flex-col items-center justify-center gap-1 rounded-2xl border border-t-4 bg-ivory p-2 text-center shadow-heritage sm:p-4 ${edge} ${
                    only === status ? "border-indigo ring-2 ring-indigo" : "border-sand-border"
                  }`}
                >
                  <Icon aria-hidden="true" className="size-6 text-[var(--color-indigo-muted)]" />
                  <span className="text-3xl font-bold">{orders.filter((order) => group.statuses.includes(order.status)).length}</span>
                  <span className="text-base leading-tight font-semibold">{t(title)}</span>
                </button>
              ))}
            </div>
            {only && (
              <button type="button" onClick={() => setOnly(null)} className="min-h-12 self-start text-lg font-semibold text-[var(--color-terracotta-dark)] underline underline-offset-4">
                {t("showAll")}
              </button>
            )}
            {shown.map((shownGroup) => {
              const { id: status, title, icon: Icon } = shownGroup;
              const group = inGroup(shownGroup);
              return (
                <section key={status} aria-labelledby={status}>
                  <h3 id={status} className="mb-2 flex items-center gap-2 text-xl font-semibold">
                    <Icon aria-hidden="true" className="size-5 text-[var(--color-terracotta-dark)]" />
                    {t(title)}
                  </h3>
                  {group.length === 0 && <p className={`p-5 text-lg ${CARD}`}>{t("emptyGroup")}</p>}
                  <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {(only ? group : group.slice(0, FIRST)).map((order) => (
                      <li key={order.id}><OrderCard order={order} /></li>
                    ))}
                  </ul>
                  {!only && group.length > FIRST && (
                    <button type="button" onClick={() => setOnly(status)} className={`mt-3 ${OTHER_BUTTON}`}>
                      {t("showGroup", { count: group.length })}
                    </button>
                  )}
                </section>
              );
            })}
          </>
        )}
      </section>

      <nav aria-labelledby="business">
        <h2 id="business" className="mb-4 text-2xl font-bold">{t("businessTitle")}</h2>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {TOOLS.map(({ href, icon: Icon, title, text, local }) => (
            <li key={href}>
              <Link href={href} className={`flex h-full min-h-24 items-center gap-4 p-4 hover:border-terracotta ${CARD}`}>
                <span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-terracotta-soft text-[var(--color-terracotta-dark)]">
                  <Icon aria-hidden="true" className="size-7" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xl leading-tight font-bold">{t(title)}</span>
                  <span className="mt-1 block text-base leading-snug text-[var(--color-indigo-muted)]">{t(text)}</span>
                  {local && (
                    <span className="mt-1.5 inline-block rounded-full bg-marigold-soft px-2.5 py-0.5 text-sm font-semibold">{t("onlyHere")}</span>
                  )}
                </span>
                <ChevronRight aria-hidden="true" className="size-6 shrink-0 text-[var(--color-terracotta-dark)]" />
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

function OrderCard({ order }: { order: Order }) {
  const { t } = useLanguage();
  const { chart, customer, quote } = order;
  const product = "product" in order ? (order as OrderRow).product : null;
  return (
    <Link href={`/artisan/${encodeURIComponent(order.id)}`} className={`flex h-full gap-3 p-3 hover:border-terracotta ${CARD}`}>
      {product
        ? <ServerPicture id={product.image_id} alt={product.name} className="h-28 w-20 shrink-0 rounded-lg" />
        : <Picture src={chart?.preview_url ? imageUrl(chart.preview_url) : null} alt={t("designImage")} className="h-28 w-20 shrink-0 rounded-lg" />}
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center justify-between gap-1">
          <span className="text-base font-semibold text-[var(--color-indigo-muted)]"><OrderName id={order.id} /></span>
          <StatusBadge status={order.status} />
        </span>
        <span className="mt-1 block text-lg leading-snug font-bold break-words">
          {customer ? `${customer.name}, ${customer.city}` : t("customerMissing")}
        </span>
        <span className="mt-2 grid grid-cols-2 gap-2">
          <Fact label={t("budget")}>₹{formatNumber(order.budget_inr)}</Fact>
          <Fact label={t("deadline")}><Days days={order.deadline_days} /></Fact>
        </span>
        {quote && (
          <span className="mt-2 block border-t border-sand-border pt-2 text-base">
            {t("yourQuote")}: <span className="font-bold">₹{formatNumber(quote.price_inr)} · <Days days={quote.days} /></span>
          </span>
        )}
      </span>
    </Link>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <span className="min-w-0">
      <span className="block text-sm leading-tight text-[var(--color-indigo-muted)]">{label}</span>
      <span className="block text-xl font-bold break-words">{children}</span>
    </span>
  );
}
