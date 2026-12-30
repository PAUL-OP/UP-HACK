"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { listOrders, type Order } from "../../components/voice/artisanApi";
import { useLanguage, type MessageKey } from "../../components/voice/language";
import { formatNumber } from "../../components/voice/quote";
import { Days, Loading, OrderName, Problem, StatusBadge } from "../../components/voice/ScreenParts";
import { loadProblem } from "../../components/voice/useOrder";

const SECTIONS: { status: Order["status"]; title: MessageKey }[] = [
  { status: "requested", title: "sectionNew" },
  { status: "quoted", title: "sectionQuoted" },
  { status: "accepted", title: "sectionAccepted" },
];

/** Artisan screen 1: every request, new ones first. */
export default function ArtisanOrdersPage() {
  const { t } = useLanguage();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [problem, setProblem] = useState<MessageKey | null>(null);
  const [attempt, setAttempt] = useState(0);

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
  }, [attempt]);

  const reload = () => setAttempt((n) => n + 1);
  return (
    <>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-3xl font-bold">{t("listTitle")}</h1>
        <button type="button" onClick={reload} className="min-h-12 px-2 text-lg font-semibold text-[var(--color-terracotta-dark)]">
          {t("refresh")}
        </button>
      </div>

      {problem && <Problem message={problem} onRetry={reload} />}
      {!problem && orders === null && <Loading />}
      {orders?.length === 0 && <p className="py-10 text-center text-xl">{t("emptyList")}</p>}

      {orders &&
        SECTIONS.map(({ status, title }) => {
          const group = orders.filter((order) => order.status === status);
          if (group.length === 0) return null;
          return (
            <section key={status} className="mb-6">
              <h2 className="mb-2 text-xl font-semibold">{t(title)}</h2>
              <ul className="flex flex-col gap-3">
                {group.map((order) => (
                  <li key={order.id}>
                    <OrderCard order={order} />
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
    </>
  );
}

function OrderCard({ order }: { order: Order }) {
  return (
    <Link
      href={`/artisan/${encodeURIComponent(order.id)}`}
      className="block rounded-2xl border border-sand-wash bg-ivory p-4 shadow-sm"
    >
      <span className="flex items-center justify-between gap-2">
        <span className="text-base text-[var(--color-indigo-muted)]"><OrderName id={order.id} /></span>
        <StatusBadge status={order.status} />
      </span>
      <span className="mt-2 flex items-baseline justify-between gap-2">
        <span className="text-3xl font-bold">₹{formatNumber(order.budget_inr)}</span>
        <span className="text-2xl font-semibold"><Days days={order.deadline_days} /></span>
      </span>
    </Link>
  );
}
