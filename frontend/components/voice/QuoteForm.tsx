"use client";

import { useState, type FormEvent } from "react";

import { useLanguage } from "./language";
import { MAX_DAYS, MAX_PRICE_INR, MIN_PRICE_INR, readTypedNumber, type Draft } from "./quote";

type Props = { start: Draft; onDone: (price: number, days: number) => void };

/** The typed way to give a quote, for when speaking does not work. */
export function QuoteForm({ start, onDone }: Props) {
  const { t } = useLanguage();
  const [price, setPrice] = useState(start.price?.toString() ?? "");
  const [days, setDays] = useState(start.days?.toString() ?? "");
  const [checked, setChecked] = useState(false);

  const priceValue = readTypedNumber(price, MIN_PRICE_INR, MAX_PRICE_INR);
  const daysValue = readTypedNumber(days, 1, MAX_DAYS);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    setChecked(true);
    if (priceValue !== null && daysValue !== null) onDone(priceValue, daysValue);
  }

  const inputStyle = "mt-2 w-full rounded-2xl border-2 border-[var(--color-indigo-muted)] bg-ivory px-4 py-3 text-3xl font-bold";
  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <label className="text-xl font-semibold">
        {t("typePrice")}
        <input
          name="price"
          inputMode="numeric"
          autoComplete="off"
          value={price}
          onChange={(event) => setPrice(event.target.value)}
          className={inputStyle}
        />
      </label>
      {checked && priceValue === null && (
        <p role="alert" className="text-lg text-coral">{t("invalidPrice")}</p>
      )}
      <label className="text-xl font-semibold">
        {t("typeDays")}
        <input
          name="days"
          inputMode="numeric"
          autoComplete="off"
          value={days}
          onChange={(event) => setDays(event.target.value)}
          className={inputStyle}
        />
      </label>
      {checked && daysValue === null && (
        <p role="alert" className="text-lg text-coral">{t("invalidDays")}</p>
      )}
      <button type="submit" className="min-h-16 rounded-2xl bg-[var(--color-terracotta-dark)] text-2xl font-bold text-white">
        {t("typeNext")}
      </button>
    </form>
  );
}
