"use client";

import { ArrowLeft, CircleAlert, CircleCheck, Clock, ImageOff, LoaderCircle, Sparkles } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import type { Order } from "./artisanApi";
import { useLanguage, useText, type KeyOf, type MessageKey } from "./language";

/** Small pieces used by more than one artisan screen. */

export const CARD = "rounded-2xl border border-sand-border bg-ivory shadow-heritage";
export const MAIN_BUTTON =
  "flex min-h-16 w-full items-center justify-center gap-2 rounded-xl bg-marigold px-4 text-xl font-bold text-indigo-ink shadow-[0_3px_0_#D9A21B] hover:bg-[#ffd661] disabled:opacity-60";
export const OTHER_BUTTON =
  "flex min-h-14 w-full items-center justify-center gap-2 rounded-xl border-[1.5px] border-indigo/80 bg-ivory px-4 text-lg font-semibold text-indigo-ink hover:bg-sand-wash disabled:opacity-60";

export function BackLink({ href }: { href: string }) {
  const { t } = useLanguage();
  return (
    <Link href={href} className="inline-flex min-h-12 items-center gap-2 text-lg font-semibold text-[var(--color-terracotta-dark)]">
      <ArrowLeft aria-hidden="true" className="size-5" />
      {t("back")}
    </Link>
  );
}

export function Loading() {
  const { t } = useLanguage();
  return (
    <p role="status" className="flex items-center justify-center gap-3 py-12 text-xl">
      <LoaderCircle aria-hidden="true" className="size-6 animate-spin text-[var(--color-terracotta-dark)]" />
      {t("loading")}
    </p>
  );
}

export function Problem({ message, onRetry }: { message: MessageKey; onRetry: () => void }) {
  const { t } = useLanguage();
  return (
    <div role="alert" className="mx-auto max-w-xl rounded-2xl border-2 border-coral bg-ivory p-5 text-center">
      <CircleAlert aria-hidden="true" className="mx-auto mb-2 size-8 text-coral" />
      <p className="text-xl">{t(message)}</p>
      <button
        type="button"
        onClick={onRetry}
        className={`mt-4 ${MAIN_BUTTON}`}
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

type Later = Exclude<Order["status"], "requested" | "quoted" | "accepted">; // only orders with an account
const LATER: Record<Later, KeyOf<"market">> = {
  materials: "stMaterials", weaving: "stWeaving", finishing: "stFinishing", ready: "stReady",
  completed: "stCompleted", cancelled: "stCancelled", declined: "stDeclined",
};
const STATUS: Record<Exclude<Order["status"], Later>, { message: MessageKey; style: string; icon: typeof Clock }> = {
  requested: { message: "statusRequested", style: "bg-marigold text-indigo-ink", icon: Sparkles },
  quoted: { message: "statusQuoted", style: "bg-sand-wash text-indigo-ink", icon: Clock },
  accepted: { message: "statusAccepted", style: "bg-forest text-white", icon: CircleCheck },
};

export function StatusBadge({ status }: { status: Order["status"] }) {
  const { t } = useLanguage();
  const { t: market } = useText("market");
  if (!(status in STATUS)) {
    const over = status === "cancelled" || status === "declined";
    return <span className={`shrink-0 rounded-full px-3 py-1 text-base font-semibold ${over ? "bg-sand-wash" : "bg-forest text-white"}`}>{market(LATER[status as Later])}</span>;
  }
  const { message, style, icon: Icon } = STATUS[status as keyof typeof STATUS];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-base font-semibold ${style}`}>
      <Icon aria-hidden="true" className="size-4" />
      {t(message)}
    </span>
  );
}

/** "Order 3F9A1C": a short number people can read to each other. */
export function OrderName({ id }: { id: string }) {
  const { t } = useLanguage();
  if (id.startsWith("sample-")) return t("sampleOrder", { number: id.slice("sample-".length) });
  return t("orderNumber", { id: id.slice(0, 6).toUpperCase() });
}

/** A picture, or a plain sign when there is none or it does not load. */
export function Picture({ src, alt, className = "" }: { src: string | null | undefined; alt: string; className?: string }) {
  const { t } = useLanguage();
  const [failed, setFailed] = useState<string | null>(null);
  if (!src || failed === src) {
    return (
      <span role="img" aria-label={t("photoMissing")} className={`flex items-center justify-center bg-sand-wash text-[var(--color-indigo-muted)] ${className}`}>
        <ImageOff aria-hidden="true" className="size-7" />
      </span>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element -- served by our backend, or kept in this browser
  return <img src={src} alt={alt} loading="lazy" onError={() => setFailed(src)} className={`object-cover ${className}`} />;
}
