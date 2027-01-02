"use client";

import { CircleAlert, Minus, Plus, Printer } from "lucide-react";
import { useState, type ReactNode } from "react";

import { change, codeOf } from "../market/api";
import { useText, useColourName, type KeyOf } from "../voice/language";
import { CARD, MAIN_BUTTON, OTHER_BUTTON } from "../voice/ScreenParts";
import { partName, stepKg, type Item } from "./numbers";

/** Types of /api/market/my/wool and /api/market/wool-groups, and small pieces for both pages. */

export type Material = "wool" | "cotton";
export type Step = "collecting" | "confirmed" | "comparing" | "picked" | "closed";
export type Line = {
  ref: string; kind: "order" | "entry"; id?: string; order_id?: string; quantity?: number; material: Material; colour: string;
  shade: string; hex: string | null; note: string; grams: number; bought: boolean; group: { id: string; name: string } | null;
};
export type GroupCard = {
  id: string; name: string; place: string; last_date: string; status: Step; is_maker: boolean; confirmed: boolean; members: number;
};
export type MyWool = {
  lines: Line[]; material_grams: Record<Material, number>; orders_without_chart: number; groups: GroupCard[];
  totals: { material: Material; colour: string; hexes: string[]; grams: number; estimate_grams: number; entered_grams: number }[];
};
export type Share = { goods_paise: number; delivery_paise: number; total_paise: number };
export type Price = Item & { paise_per_kg: number };
export type Offer = Share & {
  id: string; supplier: string; entered_by: string; mine: boolean; valid_until: string; expired: boolean; lowest: boolean; note: string;
  votes: number; prices: Price[]; my_share: Share | null; my_saving_paise: number | null; shares: (Share & { member: number })[] | null;
};
export type GroupItem = Item & { grams: number; my_grams: number; shade: string | null };
export type Group = Omit<GroupCard, "members"> & {
  late: boolean; code: string | null; version: number; left_later: number; offer_id: string | null; me: number; my_vote: string | null;
  members: { id: number; name: string; place: string; maker: boolean; confirmed: boolean; grams: number }[];
  lines: (Item & { id: number; member: number; shade: string; hex: string | null; grams: number; ref: string | null })[];
  items: GroupItem[]; offers: Offer[]; own_prices: Price[]; total_grams: number; my_grams: number; wool_changed: boolean;
};

export type WoolKey = KeyOf<"wool">;
export const useWool = () => useText("wool");

/** The colour in the reader's language, with A or B when it was split. */
export function useItemName() {
  const colour = useColourName();
  return (item: Item, all: Item[]) => colour(item.colour) + partName(item, all);
}

const ERRORS: Record<string, WoolKey> = {
  group_not_found: "errMissing", wrong_code: "errCode", too_many_tries: "errTries", group_full: "errFull", group_not_open: "errNotOpen",
  group_changed: "errChanged", group_moved_on: "errChanged", wool_changed: "errChanged", offer_not_found: "errChanged", not_found: "errChanged",
  order_not_found: "errChanged", wool_locked: "errLocked", too_late: "errLate", no_wool: "errNoWool", in_other_group: "errOther",
  not_all_confirmed: "errNotAll", offer_expired: "errExpired", too_many_groups: "errMany", too_many_offers: "errMany", cannot_leave: "errLeave",
  bad_date: "badDate", invalid: "badForm",
};
/** The server does not have the new tables, or not even the new addresses, yet. */
export const isNotReady = (code: string | undefined) => code === "wool_not_ready" || code === "Not Found";

export function Wrong({ code, text }: { code?: string | null; text?: WoolKey | null }) {
  const { t } = useWool();
  const key = text ?? (code ? (ERRORS[code] ?? "errGeneral") : null);
  if (!key) return null;
  return (
    <p role="alert" className="flex items-start gap-2 rounded-xl border-[1.5px] border-error-border bg-error-bg p-3 text-lg">
      <CircleAlert aria-hidden="true" className="mt-1 size-5 shrink-0 text-coral" />
      <span className="min-w-0">{t(key)}</span>
    </p>
  );
}

/** One change at a time. The server answers with the whole page again, which "show" puts on screen. */
export function useChange<T>(show: (data: T) => void, again: () => void) {
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  async function send(method: "POST" | "PUT" | "DELETE", path: string, body?: unknown): Promise<boolean> {
    if (busy) return false;
    setBusy(true);
    setCode(null);
    try {
      show(await change<T>(method, path, body));
      return true;
    } catch (error) {
      setCode(codeOf(error));
      again(); // somebody else may have been faster: show how it is now
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { busy, code, send };
}
export type Send = ReturnType<typeof useChange>["send"];

export function Box({ title, children, className = "" }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`flex min-w-0 flex-col gap-3 p-4 ${CARD} ${className}`}>
      {title && <h2 className="text-xl font-semibold break-words">{title}</h2>}
      {children}
    </section>
  );
}

/** A big button that asks once more before it does something that cannot be undone. */
export function Sure({ label, question, busy, main, onYes }: { label: string; question: string; busy: boolean; main?: boolean; onYes: () => void }) {
  const { t } = useWool();
  const [asking, setAsking] = useState(false);
  if (!asking) return <button type="button" disabled={busy} onClick={() => setAsking(true)} className={main ? MAIN_BUTTON : OTHER_BUTTON}>{label}</button>;
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-3 rounded-2xl border-2 border-marigold-dark bg-marigold-soft p-4">
      <p className="text-lg font-semibold">{question}</p>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" disabled={busy} onClick={() => { setAsking(false); onYes(); }} className="min-h-16 rounded-2xl bg-forest text-xl font-bold text-white disabled:opacity-60">{t("yes")}</button>
        <button type="button" disabled={busy} onClick={() => setAsking(false)} className={OTHER_BUTTON}>{t("no")}</button>
      </div>
    </div>
  );
}

const INPUT = "w-full min-w-0 rounded-xl border-2 border-[var(--color-indigo-muted)] bg-ivory px-3.5 py-3 text-xl font-normal";
export function TextInput({ name, label, value, onChange, optional, kind = "text", hint, max }: {
  name: string; label: string; value: string; onChange: (text: string) => void; optional?: boolean;
  kind?: "text" | "decimal" | "date"; hint?: string; max?: number;
}) {
  const { t } = useWool();
  return (
    <label className="block text-lg font-semibold">
      {label} {optional && <span className="text-base font-normal text-[var(--color-indigo-muted)]">({t("optional")})</span>}
      <input
        name={name} value={value} maxLength={max} autoComplete="off" onChange={(event) => onChange(event.target.value)}
        type={kind === "date" ? "date" : "text"} min={kind === "date" ? today() : undefined}
        inputMode={kind === "decimal" ? "decimal" : undefined} className={`mt-1.5 ${INPUT}`}
      />
      {hint && <span className="mt-1 block text-base font-normal text-[var(--color-indigo-muted)]">{hint}</span>}
    </label>
  );
}

/** Kilos: the number keypad, and half a kilo up or down with one tap. */
export function KgInput({ value, onChange }: { value: string; onChange: (text: string) => void }) {
  const { t } = useWool();
  const button = "flex size-16 shrink-0 items-center justify-center rounded-xl border-[1.5px] border-indigo/80 bg-ivory hover:bg-sand-wash";
  return (
    <div>
      <label htmlFor="kg" className="block text-lg font-semibold">{t("howMuch")}</label>
      <div className="mt-1.5 flex items-center gap-2">
        <button type="button" aria-label={t("less")} onClick={() => onChange(stepKg(value, -500))} className={button}><Minus aria-hidden="true" className="size-7" /></button>
        <input id="kg" name="kg" inputMode="decimal" autoComplete="off" value={value} onChange={(event) => onChange(event.target.value)} className={`${INPUT} min-h-16 text-center text-2xl font-bold`} />
        <button type="button" aria-label={t("more")} onClick={() => onChange(stepKg(value, 500))} className={button}><Plus aria-hidden="true" className="size-7" /></button>
      </div>
    </div>
  );
}

/** Today in India, as a date field wants it. */
export const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
/** The server refuses a phone number in names that others see. */
export const hasPhone = (text: string) => /(?:\d[\s.-]?){10}/.test(text);

// What common colours look like. Only a help to find them, not a wool sample.
export const COLOURS: Record<string, string> = {
  Maroon: "#7A1F2B", Red: "#C0272D", Pink: "#E58AA5", Orange: "#E2762B", Yellow: "#E8B92F", Green: "#3D7A4A", Blue: "#2F5FA8",
  Brown: "#7B4B2A", Beige: "#D8C3A0", Cream: "#F3E8CC", White: "#FFFFFF", Grey: "#8D8D8D", Black: "#222222",
};
export function Swatch({ hex, colour }: { hex?: string | null; colour: string }) {
  const shown = hex ?? COLOURS[colour];
  return shown ? <span aria-hidden="true" style={{ backgroundColor: shown }} className="inline-block size-7 shrink-0 rounded-lg border border-[var(--color-indigo-muted)]" />
    : <span aria-hidden="true" className="inline-block size-7 shrink-0 rounded-lg border-2 border-dashed border-[var(--color-indigo-muted)]" />;
}

export function Tag({ kind }: { kind: "order" | "entry" }) {
  const { t } = useWool();
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-sm font-semibold ${kind === "order" ? "bg-marigold-soft" : "bg-peacock-soft"}`}>{t(kind === "order" ? "estimate" : "entered")}</span>;
}

const STEPS: Record<Step, WoolKey> = {
  collecting: "stepCollecting", confirmed: "stepConfirmed", comparing: "stepComparing", picked: "stepPicked", closed: "stepClosed",
};
export function StepBadge({ step }: { step: Step }) {
  const { t } = useWool();
  return <span className="inline-block rounded-full bg-marigold px-3 py-1 text-base font-semibold text-indigo-ink">{t(STEPS[step])}</span>;
}

/** All five steps, with the one the group is at. */
export function StepBar({ step }: { step: Step }) {
  const { t } = useWool();
  const all = Object.keys(STEPS) as Step[];
  const here = all.indexOf(step);
  return (
    <ol className="grid grid-cols-1 gap-1.5 min-[480px]:grid-cols-5">
      {all.map((one, index) => (
        <li key={one} aria-current={index === here ? "step" : undefined} className={`flex items-center gap-2 rounded-xl px-3 py-1.5 text-base min-[480px]:flex-col min-[480px]:px-1 min-[480px]:text-center ${index === here ? "bg-marigold font-bold" : index < here ? "bg-peacock-soft" : "bg-sand-wash"}`}>
          <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-full bg-indigo text-sm font-bold text-white">{index + 1}</span>
          {t(STEPS[one])}
        </li>
      ))}
    </ol>
  );
}

export function WhatsApp({ text, main }: { text: string; main?: boolean }) {
  const { t } = useWool();
  return <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" className={main ? MAIN_BUTTON : OTHER_BUTTON}>{t("whatsapp")}</a>;
}

/** Prints only what is marked with "print-this". */
export function PrintButton() {
  const { t } = useWool();
  return (
    <>
      <style>{"@media print { body * { visibility: hidden } .print-this, .print-this * { visibility: visible } .print-this { position: absolute; inset: 0 0 auto 0; border: 0; box-shadow: none } .no-print, .no-print * { display: none !important } }"}</style>
      <button type="button" onClick={() => window.print()} className={OTHER_BUTTON}><Printer aria-hidden="true" className="size-6" />{t("print")}</button>
    </>
  );
}
