"use client";

import Link from "next/link";

import type { Order } from "./artisanApi";
import { useLanguage, type MessageKey } from "./language";

/** Small pieces used by more than one artisan screen. */

export function BackLink({ href }: { href: string }) {
  const { t } = useLanguage();
  return (
    <Link href={href} className="inline-flex min-h-12 items-center gap-2 text-lg font-semibold text-[var(--color-terracotta-dark)]">
      <span aria-hidden="true">←</span>
      {t("back")}
    </Link>
  );
}

export function Loading() {
  const { t } = useLanguage();
  return <p role="status" className="py-10 text-center text-xl">{t("loading")}</p>;
}

export function Problem({ message, onRetry }: { message: MessageKey; onRetry: () => void }) {
  const { t } = useLanguage();
  return (
    <div role="alert" className="rounded-2xl border-2 border-coral bg-ivory p-5 text-center">
      <p className="text-xl">{t(message)}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 min-h-14 w-full rounded-2xl bg-[var(--color-terracotta-dark)] text-xl font-bold text-white"
      >
        {t("retry")}
      </button>
    </div>
  );
}

/** "20 दिन", and "1 day" instead of "1 days". */
export function useDuration() {
  const { t } = useLanguage();
  return (days: number) => t(days === 1 ? "oneDay" : "daysValue", { days });
}

export function Days({ days }: { days: number }) {
  return useDuration()(days);
}

const STATUS: Record<Order["status"], { message: MessageKey; style: string }> = {
  requested: { message: "statusRequested", style: "bg-marigold text-indigo-ink" },
  quoted: { message: "statusQuoted", style: "bg-sand-wash text-indigo-ink" },
  accepted: { message: "statusAccepted", style: "bg-green-200 text-green-950" },
};

export function StatusBadge({ status }: { status: Order["status"] }) {
  const { t } = useLanguage();
  const { message, style } = STATUS[status];
  return <span className={`rounded-full px-3 py-1 text-base font-semibold ${style}`}>{t(message)}</span>;
}

/** "Order 3F9A1C": a short number people can read to each other. */
export function OrderName({ id }: { id: string }) {
  const { t } = useLanguage();
  if (id.startsWith("sample-")) return t("sampleOrder", { number: id.slice("sample-".length) });
  return t("orderNumber", { id: id.slice(0, 6).toUpperCase() });
}
