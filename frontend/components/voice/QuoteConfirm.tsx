"use client";

import { Keyboard } from "lucide-react";

import { useLanguage } from "./language";
import { ListenButton } from "./ListenButton";
import { formatNumber } from "./quote";
import { Days, OTHER_BUTTON, useDuration } from "./ScreenParts";

type Props = {
  price: number;
  days: number;
  sending: boolean;
  onYes: () => void;
  onNo: () => void;
  onCorrect: () => void; // change the numbers by typing
};

/** Big numbers and हाँ / नहीं. Nothing is sent until the artisan taps हाँ. */
export function QuoteConfirm({ price, days, sending, onYes, onNo, onCorrect }: Props) {
  const { t } = useLanguage();
  const duration = useDuration();
  const buttonStyle = "min-h-20 rounded-2xl text-3xl font-bold text-white disabled:opacity-60";
  return (
    <div className="flex flex-col gap-5">
      <h2 className="text-center text-2xl font-bold">{t("confirmTitle")}</h2>
      <dl className="rounded-3xl border-2 border-[var(--color-terracotta-dark)] bg-ivory p-5 text-center shadow-heritage-lg">
        <dt className="text-xl text-[var(--color-indigo-muted)]">{t("fullPrice")}</dt>
        <dd className="mt-1 text-5xl leading-tight font-extrabold break-words">₹{formatNumber(price)}</dd>
        <dt className="mt-5 border-t border-sand-border pt-4 text-xl text-[var(--color-indigo-muted)]">{t("days")}</dt>
        <dd className="mt-1 text-5xl leading-tight font-extrabold"><Days days={days} /></dd>
      </dl>
      <ListenButton text={t("speechConfirm", { price, duration: duration(days) })} />
      <div className="grid grid-cols-2 gap-4">
        <button type="button" onClick={onYes} disabled={sending} className={`${buttonStyle} bg-forest`}>
          {sending ? t("sending") : t("yes")}
        </button>
        <button type="button" onClick={onNo} disabled={sending} className={`${buttonStyle} bg-coral`}>
          {t("no")}
        </button>
      </div>
      <button
        type="button"
        onClick={onCorrect}
        disabled={sending}
        className={OTHER_BUTTON}
      >
        <Keyboard aria-hidden="true" className="size-6" />
        {t("correctByTyping")}
      </button>
    </div>
  );
}
