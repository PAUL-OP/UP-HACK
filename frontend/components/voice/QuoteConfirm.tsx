"use client";

import { useLanguage } from "./language";
import { ListenButton } from "./ListenButton";
import { formatNumber } from "./quote";
import { Days, useDuration } from "./ScreenParts";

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
      <dl className="rounded-3xl border-2 border-amber-800 bg-white p-5 text-center">
        <dt className="text-xl text-stone-700">{t("fullPrice")}</dt>
        <dd className="mt-1 text-5xl leading-tight font-extrabold break-words">₹{formatNumber(price)}</dd>
        <dt className="mt-5 text-xl text-stone-700">{t("days")}</dt>
        <dd className="mt-1 text-5xl leading-tight font-extrabold"><Days days={days} /></dd>
      </dl>
      <ListenButton text={t("speechConfirm", { price, duration: duration(days) })} />
      <div className="grid grid-cols-2 gap-4">
        <button type="button" onClick={onYes} disabled={sending} className={`${buttonStyle} bg-green-800`}>
          {sending ? t("sending") : t("yes")}
        </button>
        <button type="button" onClick={onNo} disabled={sending} className={`${buttonStyle} bg-red-800`}>
          {t("no")}
        </button>
      </div>
      <button
        type="button"
        onClick={onCorrect}
        disabled={sending}
        className="min-h-14 rounded-2xl border-2 border-stone-500 bg-white text-xl font-semibold disabled:opacity-60"
      >
        <span aria-hidden="true">⌨️ </span>
        {t("correctByTyping")}
      </button>
    </div>
  );
}
