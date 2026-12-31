"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState, type FormEvent } from "react";

import { useAccount } from "@/components/market/account";
import { change, get, type Workshop } from "@/components/market/api";
import { CRAFT, Failed, PageTitle, Place, useAction, useDate, useLoad, useMarket, Waiting, WORKSHOP, Wrong } from "@/components/market/parts";
import { Field, NeedAccount } from "@/components/market/SignIn";
import { formatNumber, readTypedNumber } from "@/components/voice/quote";
import { CARD } from "@/components/voice/ScreenParts";

export default function WorkshopPage() {
  const { t, l } = useMarket();
  const date = useDate();
  const id = useParams<{ id: string }>().id;
  const who = useAccount();
  const [booking, setBooking] = useState(false);
  const { data: workshop, code, again } = useLoad(() => get<Workshop>(`/workshops/${encodeURIComponent(id)}`), `${id} ${who.state}`);
  if (code) return <Failed code={code} again={again} />;
  if (!workshop) return <Waiting />;
  const days = workshop.starts_on === workshop.ends_on ? date(workshop.starts_on) : `${date(workshop.starts_on)} – ${date(workshop.ends_on)}`;
  const facts = [
    [t("dates"), days], [t("duration"), workshop.duration], [t("craft"), t(CRAFT[workshop.craft])],
    [t("fee"), workshop.fee_inr ? t("feeAbout", { fee: formatNumber(workshop.fee_inr) }) : t("free")],
    [t("places"), workshop.places_left > 0 ? t("placesLeft", { count: workshop.places_left }) : t("full")],
    ...(workshop.requirements ? [[t("requirements"), workshop.requirements]] : []),
  ];
  const mine = who.state === "in" && who.id === workshop.artisan_id;
  return (
    <div className="flex flex-col gap-4">
      <p className="text-center text-xs font-bold tracking-[0.06em] text-[var(--color-terracotta-dark)] uppercase">{t(WORKSHOP[workshop.kind])}</p>
      <PageTitle>{workshop.title}</PageTitle>
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-8">
      <div className="flex flex-col gap-4">
      <Link href={`/market/artisans/${workshop.artisan_id}`} className={`min-h-11 py-2 ${l.text} font-semibold break-words text-[var(--color-terracotta-dark)] underline underline-offset-4`}>{workshop.artisan_name}</Link>
      <Place place={workshop.place} district={workshop.district} />
      {workshop.description && <p className={`${l.text} break-words whitespace-pre-line`}>{workshop.description}</p>}
      </div>
      <div className="flex flex-col gap-4">
      <dl className={`flex flex-col gap-2 p-5 ${l.small} ${CARD}`}>
        {facts.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4"><dt className="shrink-0 text-[var(--color-indigo-muted)]">{label}</dt><dd className="min-w-0 text-right font-semibold break-words">{value}</dd></div>
        ))}
      </dl>
      <p className={`${l.small} text-[var(--color-indigo-muted)]`}>{t("feeNote")}</p>
      {workshop.places_left > 0 && !mine && !booking && <button type="button" onClick={() => setBooking(true)} className={l.main}>{t("askPlace")}</button>}
      {booking && <NeedAccount role="customer"><BookingForm workshop={workshop} /></NeedAccount>}
      </div>
      </div>
    </div>
  );
}

function BookingForm({ workshop }: { workshop: Workshop }) {
  const { t, l } = useMarket();
  const [seats, setSeats] = useState("1");
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);
  const [bad, setBad] = useState(false);
  const { busy, code, run } = useAction();
  if (sent) {
    return (
      <div role="status" className={`flex flex-col gap-3 p-5 text-center ${CARD}`}>
        <p className={`${l.large} font-bold`}>{t("bookingSent")}</p>
        <p className={l.small}>{t("bookingNote")}</p>
        <Link href="/account" className={l.other}>{t("myAccount")}</Link>
      </div>
    );
  }
  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const count = readTypedNumber(seats, 1, Math.min(20, workshop.places_left));
    setBad(count === null);
    if (busy || count === null) return;
    if (await run(() => change("POST", `/workshops/${workshop.id}/bookings`, { seats: count, note }))) setSent(true);
  }
  return (
    <form onSubmit={onSubmit} noValidate className={`flex flex-col gap-4 p-5 ${CARD}`}>
      <Field label={t("seats")}><input name="seats" inputMode="numeric" value={seats} onChange={(e) => setSeats(e.target.value)} className={l.input} /></Field>
      {bad && <p role="alert" className={`${l.small} font-semibold text-coral`}>{t("badSeats", { count: Math.min(20, workshop.places_left) })}</p>}
      <Field label={t("messageOptional")}><textarea name="note" rows={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} className={l.area} /></Field>
      <p className={l.small}>{t("bookingNote")}</p>
      <Wrong code={code} />
      <button type="submit" disabled={busy} className={l.main}>{t(busy ? "sending" : "sendRequest")}</button>
    </form>
  );
}
