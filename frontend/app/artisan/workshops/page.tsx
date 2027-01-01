"use client";

import { Pencil, Plus } from "lucide-react";
import { useState } from "react";

import { change as send, get, type Booking, type Craft, type Workshop, type WorkshopValues } from "../../../components/market/api";
import { Check, Form, Saved } from "../../../components/market/editing";
import { CRAFT, Empty, Failed, money, useAction, useDate, useLoad, useMarket, Waiting, WORKSHOP, Wrong, type Key } from "../../../components/market/parts";
import { Field, NeedAccount } from "../../../components/market/SignIn";
import { useDraft } from "../../../components/voice/draft";
import { useLanguage } from "../../../components/voice/language";
import { readTypedNumber } from "../../../components/voice/quote";
import { BackLink, CARD, MAIN_BUTTON, OTHER_BUTTON } from "../../../components/voice/ScreenParts";
import { CRAFTS, readNote, readOptional, readProductName } from "../../../components/voice/shop";
import { Choices, SpokenField, TextField, Tick } from "../../../components/voice/ShopParts";

/** The artisan's workshops and the people who want to come. */
export default function ArtisanWorkshopsPage() {
  const { t } = useLanguage();
  return (
    <div className="flex flex-col gap-5">
      <div>
        <BackLink href="/artisan" />
        <h1 className="text-3xl font-bold">{t("menuWorkshops")}</h1>
      </div>
      <NeedAccount role="artisan"><Workshops /></NeedAccount>
    </div>
  );
}

type Draft = Omit<WorkshopValues, "capacity" | "fee_inr"> & { capacity: string; fee: string; saved?: Workshop };
const EMPTY: Draft = {
  kind: "visit", title: "", description: "", craft: "knotted", place: "", starts_on: "", ends_on: "", duration: "", requirements: "",
  status: "published", capacity: "", fee: "",
};
const FIELDS = ["kind", "title", "description", "craft", "place", "starts_on", "ends_on", "duration", "requirements", "status"] as const;
const toDraft = (workshop: Workshop): Draft => ({
  ...(Object.fromEntries(FIELDS.map((field) => [field, workshop[field]])) as Pick<Workshop, (typeof FIELDS)[number]>),
  capacity: String(workshop.capacity), fee: String(workshop.fee_inr || ""), saved: workshop,
});

function toValues(draft: Draft): WorkshopValues | Key {
  const { capacity, fee, ...rest } = draft;
  delete rest.saved;
  const title = readProductName(rest.title);
  const [place, duration] = [readProductName(rest.place), readProductName(rest.duration)];
  const [description, requirements] = [readNote(rest.description), readNote(rest.requirements)];
  const seats = readTypedNumber(capacity, 1, 500);
  const fee_inr = readOptional(fee, 0, 1_000_000);
  if (title === null) return "badTitle";
  if (place === null) return "badPlace";
  if (!rest.starts_on || (rest.ends_on && rest.ends_on < rest.starts_on)) return "badDates";
  if (duration === null) return "badDuration";
  if (seats === null) return "badCapacity";
  if (fee_inr === undefined) return "badFee";
  if (description === null || requirements === null) return "badText";
  return { ...rest, title, place, duration, description, requirements, ends_on: rest.ends_on || rest.starts_on, capacity: seats, fee_inr: fee_inr ?? 0 };
}

function Workshops() {
  const { t } = useMarket();
  const date = useDate();
  const { data, code, again } = useLoad(() => get<Workshop[]>("/my/workshops"), "my workshops");
  const [draft, setDraft] = useDraft<Draft | null>("workshop", null);
  const [checking, setChecking] = useState(false);
  const [micBusy, setMicBusy] = useState(false);
  const [bad, setBad] = useState<Key | null>(null);
  const [saved, setSaved] = useState(false);
  const { busy, code: failed, run } = useAction();
  if (code) return <Failed code={code} again={again} />;
  if (!data) return <Waiting />;

  const change = (part: Partial<Draft>) => setDraft((now) => now && { ...now, ...part });
  const values = draft && toValues(draft);
  function open(next: Draft) {
    setSaved(false);
    setBad(null);
    setChecking(false);
    setDraft(next);
  }
  async function onYes() {
    if (!values || typeof values === "string") return;
    const old = draft?.saved;
    const ok = await run(() => old
      ? send("PUT", `/my/workshops/${old.id}?seen=${encodeURIComponent(old.updated_at)}`, values)
      : send("POST", "/my/workshops", values));
    again();
    if (!ok) return;
    setDraft(null);
    setSaved(true);
  }
  if (draft && checking && values && typeof values !== "string") {
    return (
      <Check busy={busy} code={failed} onYes={onYes} onNo={() => setChecking(false)} rows={[
        [t("workshopTitle"), values.title], [t("kind"), t(WORKSHOP[values.kind])], [t("description"), values.description], [t("craft"), t(CRAFT[values.craft])],
        [t("workshopPlace"), values.place], [t("dates"), `${date(values.starts_on)} – ${date(values.ends_on)}`], [t("duration"), values.duration],
        [t("capacity"), String(values.capacity)], [t("fee"), values.fee_inr ? money(values.fee_inr) : t("free")], [t("requirements"), values.requirements],
        [t("visibility"), t(values.status === "published" ? "stateShown" : values.status === "draft" ? "stateHidden" : "stateClosed")],
      ]} />
    );
  }
  if (draft) {
    const box = "mt-2 w-full rounded-2xl border-2 border-[var(--color-indigo-muted)] bg-ivory px-4 py-3 text-xl font-normal";
    return (
      <Form busy={micBusy} onCancel={() => setDraft(null)} onNext={() => {
        setBad(typeof values === "string" ? values : null);
        setChecking(typeof values !== "string");
      }}>
        <Choices name="kind" title={t("kind")} value={draft.kind} onChange={(kind) => change({ kind })} options={(["visit", "demo", "course", "apprenticeship"] as const).map((value) => ({ value, label: t(WORKSHOP[value]) }))} />
        <TextField name="title" label={t("workshopTitle")} value={draft.title} onChange={(title) => change({ title })} />
        <SpokenField name="description" label={t("description")} hint={t("workshopHint")} value={draft.description} onChange={(description) => change({ description })} onBusy={setMicBusy} />
        <Choices<Craft> name="craft" title={t("craft")} value={draft.craft} onChange={(craft) => change({ craft })} options={CRAFTS.map((value) => ({ value, label: t(CRAFT[value]) }))} />
        <TextField name="place" label={t("workshopPlace")} value={draft.place} onChange={(place) => change({ place })} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label={t("startDate")}><input type="date" name="starts_on" value={draft.starts_on} onChange={(e) => change({ starts_on: e.target.value })} className={box} /></Field>
          <Field label={t("endDate")}><input type="date" name="ends_on" value={draft.ends_on} onChange={(e) => change({ ends_on: e.target.value })} className={box} /></Field>
        </div>
        <TextField name="duration" label={t("duration")} value={draft.duration} onChange={(duration) => change({ duration })} />
        <TextField numeric name="capacity" label={t("capacity")} value={draft.capacity} onChange={(capacity) => change({ capacity })} />
        <TextField numeric optional name="fee" label={t("feeField")} value={draft.fee} onChange={(fee) => change({ fee })} />
        <TextField optional name="requirements" label={t("requirements")} value={draft.requirements} onChange={(requirements) => change({ requirements })} />
        <Tick name="published" label={t("showInShop")} checked={draft.status === "published"} onChange={(on) => change({ status: on ? "published" : "draft" })} />
        {bad && <p role="alert" className="text-lg font-semibold text-coral">{t(bad)}</p>}
      </Form>
    );
  }
  return (
    <>
      {saved && <Saved />}
      <Wrong code={failed} />
      <Requests refresh={again} />
      <button type="button" onClick={() => open(EMPTY)} className={`sm:max-w-sm ${MAIN_BUTTON}`}><Plus aria-hidden="true" className="size-6" />{t("addWorkshop")}</button>
      {data.length === 0 && <Empty>{t("noWorkshopsMine")}</Empty>}
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {data.map((workshop) => (
          <li key={workshop.id} className={`flex flex-col gap-1.5 p-4 ${CARD}`}>
            <p className="text-base font-semibold">{t(workshop.status === "published" ? "stateShown" : workshop.status === "draft" ? "stateHidden" : "stateClosed")}</p>
            <h2 className="text-xl font-bold break-words">{workshop.title}</h2>
            <p className="text-base">{t(WORKSHOP[workshop.kind])} · {date(workshop.starts_on)}</p>
            <p className="text-base">{t("placesOf", { left: workshop.places_left, all: workshop.capacity })}</p>
            <button type="button" onClick={() => open(toDraft(workshop))} aria-label={t("editNamed", { name: workshop.title })} className={`mt-auto ${OTHER_BUTTON}`}><Pencil aria-hidden="true" className="size-5" />{t("edit")}</button>
            {workshop.status === "published" && (
              <button type="button" disabled={busy} onClick={() => {
                const now = toValues(toDraft(workshop));
                if (typeof now !== "string") run(() => send("PUT", `/my/workshops/${workshop.id}?seen=${encodeURIComponent(workshop.updated_at)}`, { ...now, status: "closed" })).then(again);
              }} className={OTHER_BUTTON}>{t("closeWorkshop")}</button>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

function Requests({ refresh }: { refresh: () => void }) {
  const { t } = useMarket();
  const { data, code, again, show } = useLoad(() => get<Booking[]>("/bookings"), "workshop bookings", 30_000);
  const { busy, code: failed, run } = useAction();
  if (code) return <Failed code={code} again={again} />;
  if (!data?.length) return null;
  const answer = (id: string, how: "accept" | "decline") => run(async () => show(await send<Booking[]>("POST", `/bookings/${id}/${how}`))).then(refresh);
  return (
    <section>
      <h2 className="mb-3 text-2xl font-bold">{t("bookingsFor")}</h2>
      <Wrong code={failed} />
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {data.map((booking) => (
          <li key={booking.id} className={`flex flex-col gap-2 p-4 ${CARD}`}>
            <p className="text-base font-semibold">{t(`booking_${booking.status}`)}</p>
            <p className="text-lg font-bold break-words">{booking.customer.name}, {booking.customer.city}</p>
            <p className="text-base break-words">{booking.workshop?.title} · {t("seatsValue", { count: booking.seats })}</p>
            {booking.note && <p className="text-lg break-words">{booking.note}</p>}
            {booking.status === "requested" && (
              <div className="grid grid-cols-2 gap-3">
                <button type="button" disabled={busy} onClick={() => answer(booking.id, "accept")} className="min-h-14 rounded-2xl bg-forest text-lg font-bold text-white disabled:opacity-60">{t("accept")}</button>
                <button type="button" disabled={busy} onClick={() => answer(booking.id, "decline")} className={OTHER_BUTTON}>{t("refuse")}</button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
