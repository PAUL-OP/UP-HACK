"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";

import { useAccount } from "@/components/market/account";
import { change, get, newKey, type MarketOrder, type Product } from "@/components/market/api";
import { Availability, CRAFT, Failed, KIND, MATERIAL, money, Place, ServerPicture, useAction, useLoad, useMarket, Waiting, Wrong } from "@/components/market/parts";
import { Field, NeedAccount } from "@/components/market/SignIn";
import { readTypedNumber } from "@/components/voice/quote";
import { SpokenField } from "@/components/voice/ShopParts";
import { readNote } from "@/components/voice/shop";
import { CARD, MAIN_BUTTON } from "@/components/voice/ScreenParts";

export default function ProductPage() {
  const { t } = useMarket();
  const id = useParams<{ id: string }>().id;
  const who = useAccount();
  const [picture, setPicture] = useState(0);
  const [ordering, setOrdering] = useState(false);
  const { data: product, code, again } = useLoad(() => get<Product>(`/products/${encodeURIComponent(id)}`), `${id} ${who.state}`);
  if (code) return <Failed code={code} again={again} />;
  if (!product) return <Waiting />;
  const facts = [
    [t("craft"), t(CRAFT[product.craft])],
    [t("material"), t(MATERIAL[product.material])],
    ...(product.width_ft && product.length_ft ? [[t("size"), t("sizeValue", { width: product.width_ft, length: product.length_ft })]] : []),
    ...(product.completion_days && product.kind !== "past_work" ? [[t("completion"), t("aboutDays", { days: product.completion_days })]] : []),
    ...(product.kind !== "past_work" ? [[t("changes"), t(product.custom ? "canCustomise" : "errNoChanges")]] : []),
  ];
  const mine = who.state === "in" && who.id === product.artisan_id;
  const canOrder = product.kind !== "past_work" && (product.kind !== "ready" || (product.stock ?? 0) > 0) && !mine;
  return (
    <div className="mx-auto grid w-full max-w-4xl grid-cols-1 gap-6 md:grid-cols-2">
      <div>
        <ServerPicture id={product.image_ids[picture]} alt={product.name} className="aspect-square w-full rounded-2xl" />
        {product.image_ids.length > 1 && (
          <div className="mt-2 grid grid-cols-4 gap-2">
            {product.image_ids.map((image, index) => (
              <button key={image} type="button" aria-label={t("photoNumber", { number: index + 1 })} aria-pressed={index === picture} onClick={() => setPicture(index)}
                className={`overflow-hidden rounded-xl border-2 ${index === picture ? "border-[var(--color-terracotta-dark)]" : "border-transparent"}`}>
                <ServerPicture id={image} alt="" className="aspect-square w-full" />
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        <h1 className="font-display text-3xl leading-tight font-bold break-words">{product.name}</h1>
        <div>
          <Link href={`/market/artisans/${product.artisan_id}`} className="inline-block min-h-11 py-2 text-lg font-semibold break-words text-[var(--color-terracotta-dark)] underline underline-offset-4">{product.artisan_name}</Link>
          <Place place={product.place} district={product.district} />
        </div>
        {product.price_inr !== null && product.kind !== "past_work" && <p className="text-3xl font-bold">{money(product.price_inr)}</p>}
        <Availability product={product} />
        {product.description && <p className="text-lg break-words whitespace-pre-line">{product.description}</p>}
        <dl className={`flex flex-col gap-2 p-4 text-base ${CARD}`}>
          {facts.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4"><dt className="text-[var(--color-indigo-muted)]">{label}</dt><dd className="text-right font-semibold">{value}</dd></div>
          ))}
        </dl>
        {canOrder && !ordering && <button type="button" onClick={() => setOrdering(true)} className={MAIN_BUTTON}>{t("orderThis")}</button>}
        {product.kind === "past_work" && <p className="text-base">{t("pastNote")}</p>}
        {ordering && <NeedAccount role="customer"><OrderForm product={product} changed={again} /></NeedAccount>}
        <span className="sr-only">{t(KIND[product.kind])}</span>
      </div>
    </div>
  );
}

function OrderForm({ product, changed }: { product: Product; changed: () => void }) {
  const { t } = useMarket();
  const router = useRouter();
  const [quantity, setQuantity] = useState("1");
  const [note, setNote] = useState("");
  const [micBusy, setMicBusy] = useState(false);
  const [bad, setBad] = useState(false);
  const { busy, code, run } = useAction();
  const key = useRef(newKey());
  const count = readTypedNumber(quantity, 1, product.stock ?? 100);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const text = readNote(note);
    setBad(count === null);
    if (busy || micBusy || count === null || text === null) return;
    const ok = await run(async () => {
      const order = await change<MarketOrder>("POST", "/orders", { client_key: key.current, product_id: product.id, quantity: count, note: text });
      router.push(`/account/orders/${order.id}`);
    });
    if (!ok) changed();
  }
  return (
    <form onSubmit={onSubmit} noValidate className={`flex flex-col gap-4 p-4 ${CARD}`}>
      <h2 className="text-xl font-bold">{t("yourRequest")}</h2>
      <Field label={t("quantity")}>
        <input name="quantity" inputMode="numeric" value={quantity} onChange={(e) => setQuantity(e.target.value)} className="mt-1.5 w-full rounded-xl border-2 border-[var(--color-indigo-muted)] bg-ivory px-3.5 py-3 text-lg" />
      </Field>
      {bad && <p role="alert" className="text-base font-semibold text-coral">{t("badQuantity")}</p>}
      {product.custom && <SpokenField name="note" label={t("wishes")} hint={t("wishesHint")} value={note} onChange={setNote} onBusy={setMicBusy} />}
      {count !== null && product.price_inr !== null && <p className="text-xl font-bold">{t("total", { price: money(product.price_inr * count) })}</p>}
      <p className="text-base">{t(note.trim() ? "requestQuoteNote" : "requestNote")}</p>
      <Wrong code={code} />
      <button type="submit" disabled={busy || micBusy} className={MAIN_BUTTON}>{t(busy ? "sending" : "sendRequest")}</button>
    </form>
  );
}
