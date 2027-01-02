"use client";

import { Plus, Trash2, Trophy } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";

import { newKey } from "../market/api";
import { useDate } from "../market/parts";
import { CARD, MAIN_BUTTON, OTHER_BUTTON } from "../voice/ScreenParts";
import type { PartProps } from "./GroupPage";
import { Box, Sure, TextInput, today, useItemName, useWool, Wrong, type Group, type Offer } from "./kit";
import { keyOf, readAmount, showMoney, toField } from "./numbers";

const MAX_PRICE = 10_000_000; // paise per kg, as in the backend
const MAX_DELIVERY = 100_000_000;

/** Offers of suppliers side by side, one vote each, and who pays what. */
export function Offers({ group, busy, send }: PartProps) {
  const { t } = useWool();
  const [adding, setAdding] = useState(false);
  const comparing = group.status === "comparing";
  const picked = group.offers.find((offer) => offer.id === group.offer_id);
  const mayAct = comparing && group.confirmed;
  return (
    <section className="flex flex-col gap-4">
      {picked && <Shares group={group} offer={picked} />}
      <h2 className="text-2xl font-bold">{t("offers")}</h2>
      {group.offers.length === 0 && <p className={`p-5 text-center text-lg ${CARD}`}>{t("noOffers")}</p>}
      {group.offers.length > 1 && <Compare group={group} />}
      <ul className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {group.offers.map((offer) => <li key={offer.id}><OfferCard group={group} offer={offer} busy={busy} send={send} mayAct={mayAct} /></li>)}
      </ul>
      <p className="text-base">{t("notChecked")}</p>
      {comparing && !group.is_maker && <p className="text-lg">{t("makerPicks")}</p>}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
        {mayAct && (adding
          ? <NewOffer group={group} busy={busy} send={send} onDone={() => setAdding(false)} />
          : <button type="button" onClick={() => setAdding(true)} className={group.offers.length ? OTHER_BUTTON : MAIN_BUTTON}><Plus aria-hidden="true" className="size-6" />{t("addOffer")}</button>)}
        {group.my_grams > 0 && group.offers.length > 0 && group.status !== "closed" && <OwnPrices group={group} busy={busy} send={send} />}
      </div>
    </section>
  );
}

/** All offers in one small table, so that the totals stand under each other, also on a phone. */
function Compare({ group }: { group: Group }) {
  const { t } = useWool();
  return (
    <div className={`overflow-x-auto p-3 ${CARD}`}>
      <table className="w-full text-base">
        <thead><tr className="text-left align-bottom"><th className="p-1.5">{t("supplier")}</th><th className="p-1.5 text-right">{t("total")}</th><th className="p-1.5 text-right">{t("votes")}</th></tr></thead>
        <tbody>
          {group.offers.map((offer) => (
            <tr key={offer.id} className={`border-t border-sand-border ${offer.lowest ? "bg-peacock-soft font-bold" : ""}`}>
              <td className="p-1.5 break-words [overflow-wrap:anywhere]">{offer.supplier}{offer.lowest && <span className="block text-sm">{t("lowest")}</span>}{offer.expired && <span className="block text-sm">{t("expired")}</span>}</td>
              <td className="p-1.5 text-right whitespace-nowrap">{showMoney(offer.total_paise)}</td>
              <td className="p-1.5 text-right">{offer.votes}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Row({ label, value, strong }: { label: ReactNode; value: ReactNode; strong?: boolean }) {
  return <div className={`flex items-baseline justify-between gap-3 py-0.5 ${strong ? "font-bold" : ""}`}><span className="min-w-0 break-words">{label}</span><span className="whitespace-nowrap">{value}</span></div>;
}

function OfferCard({ group, offer, busy, send, mayAct }: PartProps & { offer: Offer; mayAct: boolean }) {
  const { t } = useWool();
  const name = useItemName();
  const date = useDate();
  const path = `/wool-groups/${group.id}`;
  const price = new Map(offer.prices.map((row) => [keyOf(row), row.paise_per_kg]));
  const voted = group.my_vote === offer.id;
  return (
    <article data-offer={offer.supplier} className={`flex h-full flex-col gap-3 p-4 text-lg ${CARD} ${offer.id === group.offer_id ? "ring-3 ring-forest" : ""}`}>
      <div>
        {offer.lowest && <p className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-forest px-3 py-1 text-base font-semibold text-white"><Trophy aria-hidden="true" className="size-4" />{t("lowest")}</p>}
        <h3 className="text-xl font-bold break-words">{offer.supplier}</h3>
        <p className="text-base break-words">{t("quoteBy", { name: offer.entered_by })}</p>
      </div>
      <div>
        {group.items.map((item) => <Row key={keyOf(item)} label={`${name(item, group.items)} · ${t(item.material)}`} value={`${showMoney(price.get(keyOf(item)) ?? 0)}/${t("kg", { kg: "" }).trim()}`} />)}
      </div>
      <div className="border-t border-sand-border pt-2">
        <Row label={t("goods")} value={showMoney(offer.goods_paise)} />
        <Row label={t("delivery")} value={showMoney(offer.delivery_paise)} />
        <Row strong label={t("total")} value={showMoney(offer.total_paise)} />
      </div>
      {offer.my_share && (
        <div className="rounded-xl bg-peacock-soft p-3">
          <Row strong label={t("myShare")} value={showMoney(offer.my_share.total_paise)} />
          {offer.my_saving_paise !== null && <p className="text-base">{t(offer.my_saving_paise >= 0 ? "saving" : "costsMore", { amount: showMoney(Math.abs(offer.my_saving_paise)) })}</p>}
        </div>
      )}
      <p className={`text-base ${offer.expired ? "font-semibold text-coral" : ""}`}>{t("validUntil")}: {date(offer.valid_until)}{offer.expired && ` · ${t("expired")}`}</p>
      {offer.note && <p className="text-base break-words whitespace-pre-line">{offer.note}</p>}
      <p className="text-base font-semibold">{t("votes")}: {offer.votes}</p>
      {mayAct && (
        <div className="mt-auto flex flex-col gap-3">
          <button type="button" disabled={busy || offer.expired} aria-pressed={voted} onClick={() => !voted && send("POST", `${path}/vote`, { offer_id: offer.id })}
            className={voted ? "min-h-14 w-full rounded-xl bg-indigo text-lg font-bold text-white" : OTHER_BUTTON}>{t(voted ? "voted" : "voteFor")}</button>
          {group.is_maker && !offer.expired && <Sure main label={t("pickThis")} question={t("pickSure", { name: offer.supplier })} busy={busy} onYes={() => send("POST", `${path}/pick`, { offer_id: offer.id, version: group.version })} />}
          {offer.mine && <button type="button" disabled={busy} onClick={() => send("DELETE", `${path}/offers/${offer.id}`)} className="flex min-h-12 items-center justify-center gap-2 text-base font-semibold underline underline-offset-4"><Trash2 aria-hidden="true" className="size-5" />{t("remove")}</button>}
        </div>
      )}
      {mayAct && group.is_maker && offer.expired && <p className="text-base">{t("expired")}</p>}
    </article>
  );
}

function Shares({ group, offer }: { group: Group; offer: Offer }) {
  const { t } = useWool();
  return (
    <Box title={`${t("shares")}: ${offer.supplier}`}>
      <p className="text-lg">{t("sharesText")}</p>
      <ul className="divide-y divide-sand-border text-lg">
        {(offer.shares ?? []).map((share) => {
          const member = group.members.find((one) => one.id === share.member);
          return (
            <li key={share.member} data-share={share.total_paise} className="py-2.5">
              <Row strong label={`${member?.name ?? ""}${share.member === group.me ? ` (${t("you")})` : ""}`} value={showMoney(share.total_paise)} />
              <p className="text-base">{t("goods")} {showMoney(share.goods_paise)} + {t("delivery")} {showMoney(share.delivery_paise)}</p>
            </li>
          );
        })}
      </ul>
      <div data-share-total={offer.total_paise} className="border-t-2 border-indigo pt-2 text-lg"><Row strong label={t("total")} value={showMoney(offer.total_paise)} /></div>
      <p className="text-base">{t("afterBuying")}</p>
    </Box>
  );
}

/** A price field for every colour of the list. */
function PriceFields({ items, all, values, onChange }: { items: Group["items"]; all: Group["items"]; values: Record<string, string>; onChange: (key: string, text: string) => void }) {
  const { t } = useWool();
  const name = useItemName();
  return items.map((item) => (
    <TextInput key={keyOf(item)} name="price" kind="decimal" max={12} value={values[keyOf(item)] ?? ""} onChange={(text) => onChange(keyOf(item), text)}
      label={`${name(item, all)} (${t(item.material)}): ${t("pricePerKg")}`} />
  ));
}
/** null as long as one of the prices cannot be read. */
function readPrices(items: Group["items"], values: Record<string, string>) {
  const rows = items.map(({ material, colour, part }) => ({ material, colour, part, paise_per_kg: readAmount(values[keyOf({ material, colour, part })] ?? "", 2, 1, MAX_PRICE) }));
  return rows.some((row) => row.paise_per_kg === null) ? null : rows;
}

function NewOffer({ group, busy, send, onDone }: PartProps & { onDone: () => void }) {
  const { t } = useWool();
  const [key] = useState(newKey);
  const [supplier, setSupplier] = useState("");
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [delivery, setDelivery] = useState("");
  const [until, setUntil] = useState("");
  const [note, setNote] = useState("");
  const [bad, setBad] = useState(false);
  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const rows = readPrices(group.items, prices);
    const delivery_paise = readAmount(delivery, 2, 0, MAX_DELIVERY);
    const wrong = !supplier.trim() || !rows || delivery_paise === null || !until || until < today();
    setBad(wrong);
    if (!wrong && (await send("POST", `/wool-groups/${group.id}/offers`, { client_key: key, supplier, delivery_paise, valid_until: until, note, prices: rows }))) onDone();
  }
  return (
    <form onSubmit={onSubmit} noValidate className={`flex flex-col gap-5 p-4 ${CARD}`}>
      <h3 className="text-xl font-semibold">{t("addOffer")}</h3>
      <TextInput name="supplier" label={t("supplier")} value={supplier} onChange={setSupplier} max={80} />
      <PriceFields items={group.items} all={group.items} values={prices} onChange={(one, text) => setPrices((old) => ({ ...old, [one]: text }))} />
      <TextInput name="delivery" label={t("deliveryRupees")} value={delivery} onChange={setDelivery} kind="decimal" max={12} />
      <TextInput name="until" label={t("validUntil")} value={until} onChange={setUntil} kind="date" />
      <TextInput name="note" label={t("note")} value={note} onChange={setNote} max={300} optional />
      {bad && <Wrong text="badOffer" />}
      <button type="submit" disabled={busy} className={MAIN_BUTTON}>{t(busy ? "sending" : "save")}</button>
      <button type="button" onClick={onDone} className={OTHER_BUTTON}>{t("cancel")}</button>
    </form>
  );
}

/** What the member would pay alone. The only thing a saving is ever compared with. */
function OwnPrices({ group, busy, send }: PartProps) {
  const { t } = useWool();
  const mine = group.items.filter((item) => item.my_grams > 0);
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(group.own_prices.map((row) => [keyOf(row), toField(row.paise_per_kg, 2)])));
  const [message, setMessage] = useState<"bad" | "saved" | null>(null);
  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const prices = readPrices(mine, values);
    setMessage(prices ? null : "bad");
    if (prices && (await send("PUT", `/wool-groups/${group.id}/own-prices`, { prices }))) setMessage("saved");
  }
  return (
    <form onSubmit={onSubmit} noValidate className={`flex flex-col gap-4 p-4 ${CARD}`}>
      <h3 className="text-xl font-semibold">{t("ownTitle")}</h3>
      <p className="text-lg">{t("ownText")}</p>
      <PriceFields items={mine} all={group.items} values={values} onChange={(one, text) => { setMessage(null); setValues((old) => ({ ...old, [one]: text })); }} />
      {message === "bad" && <Wrong text="badPrice" />}
      {message === "saved" && <p role="status" className="text-lg font-semibold text-peacock-dark">{t("saved")}</p>}
      <button type="submit" disabled={busy} className={OTHER_BUTTON}>{t("save")}</button>
    </form>
  );
}
