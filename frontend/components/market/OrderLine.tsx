"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";

import { CARD } from "../voice/ScreenParts";
import type { OrderRow } from "./api";
import { money, StatusPill, useDate, useMarket } from "./parts";

/** One order of the customer in a list. */
export function OrderLine({ order }: { order: OrderRow }) {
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
