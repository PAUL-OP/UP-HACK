"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";

import { get, type MarketOrder } from "@/components/market/api";
import { CustomerActions, MAKING, Messages, Ordered, PassportLink, Progress, QuoteHistory, Reorder, ReviewForm } from "@/components/market/OrderParts";
import { Failed, money, PageTitle, StatusPill, useLoad, useMarket, Waiting } from "@/components/market/parts";
import { NeedAccount } from "@/components/market/SignIn";

export default function CustomerOrderPage() {
  const { t, l } = useMarket();
  const id = decodeURIComponent(useParams<{ id: string }>().id);
  return (
    <div className="w-full">
      <Link href="/account" className={`mb-2 inline-flex min-h-11 items-center gap-2 ${l.text} font-semibold text-[var(--color-terracotta-dark)]`}>
        <ArrowLeft aria-hidden="true" className="size-4" />{t("myAccount")}
      </Link>
      <NeedAccount role="customer"><OneOrder key={id} id={id} /></NeedAccount>
    </div>
  );
}

function OneOrder({ id }: { id: string }) {
  const { t, l } = useMarket();
  const router = useRouter();
  const { data: order, code, again, show } = useLoad(() => get<MarketOrder>(`/orders/${encodeURIComponent(id)}`), id, 10_000);
  if (code) return <Failed code={code} again={again} />;
  if (!order) return <Waiting />;
  const props = { order, show, again };
  const agreed = [...MAKING, "completed"].includes(order.status);
  return (
    <div className="flex flex-col gap-5">
      <PageTitle>{t("orderNumber", { id: order.id.slice(0, 6).toUpperCase() })}</PageTitle>
      <p className="text-center"><StatusPill status={order.status} /></p>
      {order.shop && (
        <p className={`text-center ${l.text} break-words`}>
          {order.shop.published
            ? <Link href={`/market/artisans/${order.artisan_id}`} className="font-bold underline underline-offset-4">{order.shop.name}</Link>
            : <strong>{order.shop.name}</strong>}
          , {order.shop.place}
        </p>
      )}
      {order.status === "requested" && <p className={`rounded-2xl bg-sand-wash p-4 ${l.text}`}>{t("waitingArtisan")}</p>}
      {order.status === "accepted" && <p className={`rounded-2xl bg-forest p-4 ${l.text} font-semibold text-white`}>{t("agreed")}</p>}
      {/* On a laptop: the agreement on the left, the work and the talk on the right. */}
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-8">
      <div className="flex flex-col gap-5">
      <CustomerActions {...props} />
      <Ordered order={order} />
      {!order.quote && <p className={l.text}>{t("budgetValue", { price: money(order.budget_inr) })} · {t("aboutDays", { days: order.deadline_days })}</p>}
      <QuoteHistory order={order} />
      </div>
      <div className="flex flex-col gap-5">
      <Progress order={order} />
      {agreed && <PassportLink id={order.id} />}
      {order.status === "completed" && <ReviewForm {...props} />}
      {order.status === "completed" && <Reorder order={order} onMade={(made) => router.push(`/account/orders/${made}`)} />}
      <Messages {...props} side="customer" />
      </div>
      </div>
    </div>
  );
}
