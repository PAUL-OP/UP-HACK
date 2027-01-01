"use client";

import { ChevronRight, CircleCheck, CircleOff, Clock, Hammer, Inbox, PackageCheck, RefreshCw, Sparkles } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { isArtisan, useAccount } from "../market/account";
import type { OrderRow } from "../market/api";
import { ServerPicture } from "../market/parts";
import { imageUrl, listOrders, type Order } from "./artisanApi";
import { useLanguage, type MessageKey } from "./language";
import { formatNumber } from "./quote";
import { CARD, Days, Loading, OrderName, OTHER_BUTTON, Picture, Problem, StatusBadge } from "./ScreenParts";
import { loadProblem } from "./useOrder";

type Status = Order["status"];
type Group = { id: string; statuses: Status[]; title: MessageKey; icon: typeof Clock; edge: string };
const FIRST = 4; // orders per group on the home page, until the artisan asks for all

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

/**
 * The artisan's orders: how many in each state, and the orders, new ones first.
 * "full" is the orders page: every order, and the chosen state is in the address.
 */
export function OrderBoard({ full = false }: { full?: boolean }) {
  const { t } = useLanguage();
  const who = useAccount();
  const groups = isArtisan(who) ? OWN_GROUPS : DEMO_GROUPS;
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [problem, setProblem] = useState<MessageKey | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [only, setOnly] = useState<string | null>(null); // the state that was tapped

  useEffect(() => {
    if (full) setOnly(new URLSearchParams(location.search).get("show"));
  }, [full]);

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

  function choose(next: string | null) {
    setOnly(next);
    if (full) window.history.replaceState(null, "", next ? `?show=${next}` : location.pathname); // back and reload keep it
  }
  const reload = () => setAttempt((n) => n + 1);
  const inGroup = (group: Group) => orders?.filter((order) => group.statuses.includes(order.status)) ?? [];
  const chosen = groups.some((group) => group.id === only) ? only : null;
  const shown = groups.filter((group) => (chosen ? group.id === chosen : inGroup(group).length > 0));
  const Title = full ? "h1" : "h2";
  return (
    <section aria-labelledby="orders" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Title id="orders" className={`font-bold ${full ? "text-3xl" : "text-2xl"}`}>{t("listTitle")}</Title>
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
          <div className={`grid grid-cols-3 gap-2 sm:gap-3 ${groups.length > 3 ? "xl:grid-cols-6" : ""}`}>
            {groups.map((group) => (
              <button
                key={group.id}
                type="button"
                data-status={group.id}
                aria-pressed={chosen === group.id}
                onClick={() => choose(chosen === group.id ? null : group.id)}
                className={`flex min-h-24 flex-col items-center justify-center gap-1 rounded-2xl border border-t-4 bg-ivory p-2 text-center shadow-heritage ${group.edge} ${
                  chosen === group.id ? "border-indigo ring-2 ring-indigo" : "border-sand-border"
                }`}
              >
                <group.icon aria-hidden="true" className="size-6 text-[var(--color-indigo-muted)]" />
                <span className="text-3xl leading-tight font-bold">{inGroup(group).length}</span>
                <span className="text-base leading-tight font-semibold">{t(group.title)}</span>
              </button>
            ))}
          </div>
          {chosen && (
            <button type="button" onClick={() => choose(null)} className="min-h-12 self-start text-lg font-semibold text-[var(--color-terracotta-dark)] underline underline-offset-4">
              {t("showAll")}
            </button>
          )}
          {/* All groups: beside each other. One group: its orders are beside each other. */}
          <div className={chosen ? "" : "grid grid-cols-1 items-start gap-x-6 gap-y-6 md:grid-cols-2 2xl:grid-cols-3"}>
          {shown.map((group) => {
            const all = inGroup(group);
            return (
              <section key={group.id} aria-labelledby={group.id}>
                <h3 id={group.id} className="mb-2 flex items-center gap-2 text-xl font-semibold">
                  <group.icon aria-hidden="true" className="size-5 text-[var(--color-terracotta-dark)]" />
                  {t(group.title)}
                </h3>
                {all.length === 0 && <p className={`p-5 text-lg ${CARD}`}>{t("emptyGroup")}</p>}
                <ul className={`grid grid-cols-1 gap-3 ${chosen ? "md:grid-cols-2 2xl:grid-cols-3" : ""}`}>
                  {(chosen || full ? all : all.slice(0, FIRST)).map((order) => (
                    <li key={order.id}><OrderCard order={order} /></li>
                  ))}
                </ul>
                {!chosen && !full && all.length > FIRST && (
                  <button type="button" onClick={() => choose(group.id)} className={`mt-3 ${OTHER_BUTTON}`}>
                    {t("showGroup", { count: all.length })}
                  </button>
                )}
              </section>
            );
          })}
          </div>
          {!full && (
            <Link href="/artisan/orders" className="inline-flex min-h-12 items-center gap-1 self-start text-lg font-semibold text-[var(--color-terracotta-dark)] underline underline-offset-4">
              {t("seeAllOrders")}<ChevronRight aria-hidden="true" className="size-5" />
            </Link>
          )}
        </>
      )}
    </section>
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
