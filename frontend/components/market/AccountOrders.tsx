"use client";

import Link from "next/link";

import { MARKET_ON } from "@/lib/market-on";
import { useAccount } from "./account";
import { get, type OrderRow, type Page } from "./api";
import { OrderLine } from "./OrderLine";
import { LIST, useLoad, useMarket, Waiting, Wrong } from "./parts";

const FIRST = 6;

/** On "my orders": the orders of a signed-in customer, above those made in this browser without an account. */
export function AccountOrders() {
  const who = useAccount();
  return MARKET_ON && who.state === "in" && who.profile?.role === "customer" ? <Mine key={who.id} /> : null;
}

function Mine() {
  const { t, l, language } = useMarket();
  const { data, code } = useLoad(() => get<Page<OrderRow>>("/orders"), "orders", 30_000);
  if (data?.items.length === 0) return null;
  return (
    <div lang={language} className="space-y-3">
      <h2 className={l.title}>{t("accountOrders")}</h2>
      {code ? <Wrong code={code} /> : !data ? <Waiting /> : (
        <ul className={LIST}>{data.items.slice(0, FIRST).map((order) => <li key={order.id}><OrderLine order={order} /></li>)}</ul>
      )}
      {data && data.items.length > FIRST && <Link href="/account" className={l.other}>{t("showMore")}</Link>}
      <h2 className={`pt-4 ${l.title}`}>{t("deviceOrders")}</h2>
    </div>
  );
}
