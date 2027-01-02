"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, RefreshCw } from "lucide-react";
import { getOrder, isNotFound, type Order } from "@/lib/api";
import { useMyOrders } from "@/lib/my-orders";
import { useOrderState } from "@/lib/order-context";
import { imageUrl } from "@/components/chart/ChartImage";
import { AccountOrders } from "@/components/market/AccountOrders";
import {
  Button,
  Card,
  HeritageFooter,
  HeritageHeader,
  Skeleton,
} from "@/components/ui";
import { useText } from "@/components/voice/language";

type Row = { id: string; order: Order | null; missing: boolean };

const STATUS_STYLE: Record<Order["status"], string> = {
  requested: "bg-marigold-soft text-indigo border-marigold-dark/40",
  quoted: "bg-rani-soft text-rani border-rani/35",
  accepted: "bg-peacock-soft text-peacock-dark border-peacock/40",
};
const OPEN_TEXT = { requested: "openStatus", quoted: "openQuote", accepted: "openPassport" } as const;

async function loadRow(id: string): Promise<Row> {
  const result = await getOrder(id);
  return "error" in result
    ? { id, order: null, missing: isNotFound(result) }
    : { id, order: result, missing: false };
}

/** Every order made in this browser. No login. */
export default function MyOrdersPage() {
  const { t } = useText("myOrders");
  const router = useRouter();
  const ids = useMyOrders();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!ids) return;
    let current = true;
    setRows(null);
    Promise.all(ids.map(loadRow)).then((loaded) => current && setRows(loaded));
    return () => {
      current = false;
    };
  }, [ids, attempt]);

  return (
    <div className="min-h-[100dvh] bg-parchment text-indigo-ink flex flex-col overflow-x-clip">
      <HeritageHeader onBack={() => router.push("/")} />
      <main className="flex-1 flex flex-col items-center px-4 sm:px-6 pt-6 pb-12">
        <div className="w-full max-w-md md:max-w-3xl lg:max-w-6xl space-y-5">
          <div className="text-center space-y-1.5">
            <h1 className="font-display font-bold text-[30px] sm:text-[34px] leading-[1.2] text-indigo">
              {t("title")}
            </h1>
            <p className="text-sm text-indigo-muted">{t("intro")}</p>
          </div>

          <AccountOrders />

          {rows === null ? (
            <div role="status" className="space-y-3">
              <Skeleton className="mx-auto h-36 w-full max-w-md" />
              <p className="text-center text-sm text-indigo-muted">{t("loading")}</p>
            </div>
          ) : rows.length === 0 ? (
            <Card variant="heritage" className="mx-auto max-w-md p-6 text-center space-y-4">
              <p className="font-semibold text-indigo">{t("empty")}</p>
              <p className="text-sm text-indigo-muted">{t("emptyHint")}</p>
              <Button onClick={() => router.push("/create")} className="w-full">{t("start")}</Button>
            </Card>
          ) : (
            <>
              <Button variant="secondary" size="sm" onClick={() => setAttempt((n) => n + 1)} className="mx-auto flex w-full min-h-[44px] lg:w-auto">
                <RefreshCw className="w-4 h-4" strokeWidth={2.2} />
                {t("refresh")}
              </Button>
              <ul className={rows.length > 1 ? "grid gap-4 lg:grid-cols-2 lg:gap-6" : "mx-auto max-w-xl"}>
                {rows.map((row) => (
                  <li key={row.id}>
                    {row.order ? <OrderCard order={row.order} /> : (
                      <Card className="p-4 space-y-1">
                        <p className="font-mono text-sm font-bold text-indigo">{t("orderName", { id: shortId(row.id) })}</p>
                        <p className="text-sm text-indigo-muted">{t(row.missing ? "missing" : "failed")}</p>
                      </Card>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className="text-center text-xs text-indigo-muted">{t("note")}</p>
        </div>
      </main>
      <HeritageFooter />
    </div>
  );
}

const shortId = (id: string) => id.slice(0, 8).toUpperCase();

function OrderCard({ order }: { order: Order }) {
  const { t } = useText("myOrders");
  const { t: s } = useText("status");
  const { dispatch } = useOrderState();
  const { quote } = order;
  const rupees = (quote ? quote.price_inr : order.budget_inr).toLocaleString("en-IN");

  return (
    <Card className="p-0 overflow-hidden">
      <Link
        href={order.status === "accepted" ? `/passport/${order.id}` : `/status?order=${encodeURIComponent(order.id)}`}
        // The next page starts with this order, never with the one looked at before.
        onClick={() => dispatch({ type: "setOrder", payload: order })}
        className="flex gap-4 p-4 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta"
      >
        <Picture key={order.id} url={order.chart?.preview_url} />
        <span className="min-w-0 flex-1 flex flex-col items-start gap-1.5">
          <span className="font-mono text-xs font-bold text-indigo-muted">{t("orderName", { id: shortId(order.id) })}</span>
          <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${STATUS_STYLE[order.status]}`}>
            {s(order.status)}
          </span>
          <span className="text-xs text-indigo-muted">{t(quote ? "price" : "budget")}</span>
          <span className="-mt-1 text-xl font-bold text-indigo tabular-nums">₹{rupees}</span>
          {!quote && <span className="text-xs text-indigo-muted">{t("waiting")}</span>}
          <span className="mt-auto inline-flex items-center gap-1 text-sm font-bold text-terracotta-dark">
            {t(OPEN_TEXT[order.status])}
            <ArrowRight className="w-4 h-4" strokeWidth={2.4} />
          </span>
        </span>
      </Link>
    </Card>
  );
}

function Picture({ url }: { url?: string }) {
  const { t } = useText("myOrders");
  const [failed, setFailed] = useState(false);
  const frame = "w-24 h-36 shrink-0 rounded-lg border border-sand-border bg-parchment";
  if (!url || failed) {
    return <span className={`${frame} flex items-center justify-center p-2 text-center text-xs text-indigo-muted`}>{t("noPicture")}</span>;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- served by our backend
    <img src={imageUrl(url)} alt={t("picture")} onError={() => setFailed(true)} className={`${frame} object-contain`} />
  );
}
