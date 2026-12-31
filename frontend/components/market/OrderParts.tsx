"use client";

import { CircleDot, MessageCircle, Star } from "lucide-react";
import Link from "next/link";
import { useRef, useState, type FormEvent, type ReactNode } from "react";

import { imageUrl } from "../voice/artisanApi";
import { readTypedNumber } from "../voice/quote";
import { CARD, MAIN_BUTTON, OTHER_BUTTON, Picture } from "../voice/ScreenParts";
import { PhotoField, SpokenField } from "../voice/ShopParts";
import { readNote, readOptional } from "../voice/shop";
import { change, newKey, uploadPicture, type MarketOrder, type Status } from "./api";
import { MATERIAL, money, ServerPicture, STATUS, useAction, useDate, useMarket, Wrong } from "./parts";
import { Field } from "./SignIn";

/** Pieces of one marketplace order. The customer and the artisan see the same ones. */

type Props = { order: MarketOrder; show: (order: MarketOrder) => void; again: () => void };
const BOX = "mt-1.5 w-full rounded-xl border-2 border-[var(--color-indigo-muted)] bg-ivory px-3.5 py-3 text-lg font-normal";
export const OPEN: Status[] = ["requested", "quoted"];
export const MAKING: Status[] = ["accepted", "materials", "weaving", "finishing", "ready"];

export function Part({ title, children }: { title: string; children: ReactNode }) {
  return <section className={`flex flex-col gap-3 p-4 ${CARD}`}><h2 className="text-xl font-bold">{title}</h2>{children}</section>;
}

/** Sends one action. After a refusal the order is read again, so the screen shows why. */
function useOrderAction({ order, show, again }: Props) {
  const { busy, code, run } = useAction();
  async function send(action: string, body: unknown = {}) {
    const ok = await run(async () => show(await change<MarketOrder>("POST", `/orders/${order.id}/${action}`, body)));
    if (!ok) again();
    return ok;
  }
  return { busy, code, send, run };
}

export function Ordered({ order }: { order: Pick<MarketOrder, "product" | "chart" | "quantity" | "note"> }) {
  const { t } = useMarket();
  const { product, chart } = order;
  return (
    <Part title={t("whatOrdered")}>
      <div className="flex gap-3">
        {product
          ? <ServerPicture id={product.image_id} alt={product.name} className="size-24 shrink-0 rounded-xl" />
          : chart && <Picture src={imageUrl(chart.preview_url)} alt={t("carpetPreview")} className="h-32 w-24 shrink-0 rounded-xl" />}
        <div className="min-w-0 text-lg">
          <p className="font-bold break-words">{product?.name ?? t("ownCarpet")}</p>
          {product && <p className="text-base">{t(MATERIAL[product.material])} · {t("pieces", { count: order.quantity })}</p>}
          {product?.width_ft && product.length_ft && <p className="text-base">{t("sizeValue", { width: product.width_ft, length: product.length_ft })}</p>}
          {chart?.width_ft && chart.length_ft && <p className="text-base">{t("sizeValue", { width: chart.width_ft, length: chart.length_ft })}</p>}
          {chart && <p className="text-base">{t("knots", { count: chart.total_knots.toLocaleString("en-IN") })}</p>}
        </div>
      </div>
      {order.note && <p className="text-lg break-words"><strong>{t("wishes")}:</strong> {order.note}</p>}
    </Part>
  );
}

export function QuoteHistory({ order }: { order: MarketOrder }) {
  const { t } = useMarket();
  const date = useDate();
  if (order.quotes.length === 0) return null;
  return (
    <Part title={t("quotes")}>
      <ol className="flex flex-col gap-2">
        {[...order.quotes].reverse().map((quote, index) => (
          <li key={quote.version} className={`rounded-xl border p-3 ${index === 0 ? "border-2 border-[var(--color-terracotta-dark)]" : "border-sand-border text-[var(--color-indigo-muted)]"}`}>
            <p className="text-sm">{t(index === 0 ? "quoteNow" : "quoteOld", { version: quote.version })} · {date(quote.created_at)}</p>
            <p className={index === 0 ? "text-2xl font-bold" : "text-lg"}>{money(quote.price_inr)} · {t("aboutDays", { days: quote.days })}</p>
            {quote.reason && <p className="text-base break-words">{quote.reason}</p>}
          </li>
        ))}
      </ol>
    </Part>
  );
}

export function Progress({ order }: { order: MarketOrder }) {
  const { t } = useMarket();
  const date = useDate();
  return (
    <Part title={t("progress")}>
      {order.due_on && !["completed", "ready"].includes(order.status) && <p className="text-lg font-semibold">{t("dueOn", { date: date(order.due_on) })}</p>}
      <ol className="flex flex-col gap-3">
        {order.events.map((event) => (
          <li key={event.id} className="flex gap-3">
            <CircleDot aria-hidden="true" className="mt-1 size-5 shrink-0 text-forest" />
            <div className="min-w-0 flex-1">
              <p className="text-lg leading-tight font-semibold">{t(STATUS[event.status])}</p>
              <p className="text-sm text-[var(--color-indigo-muted)]">{date(event.created_at)}</p>
              {event.note && <p className="text-base break-words">{event.note}</p>}
              {event.photo_id && <ServerPicture id={event.photo_id} alt={t("progressPhoto")} className="mt-2 max-h-80 min-h-32 w-full rounded-xl" />}
            </div>
          </li>
        ))}
      </ol>
    </Part>
  );
}

export function Messages(props: Props & { side: "customer" | "artisan" }) {
  const { order, side } = props;
  const { t } = useMarket();
  const date = useDate();
  const [body, setBody] = useState("");
  const [asking, setAsking] = useState(false); // for another price or date
  const [price, setPrice] = useState("");
  const [days, setDays] = useState("");
  const [bad, setBad] = useState(false);
  const [micBusy, setMicBusy] = useState(false);
  const { busy, code, send } = useOrderAction(props);
  const key = useRef(newKey());
  const closed = ["cancelled", "declined"].includes(order.status);
  const mayAsk = side === "customer" && OPEN.includes(order.status);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const text = readNote(body);
    const change = asking && mayAsk;
    const wishes = [readOptional(price, 1, 10_000_000), readOptional(days, 1, 1000)];
    const wrong = !text || (change && wishes.includes(undefined));
    setBad(wrong);
    if (wrong || busy || micBusy) return;
    const ok = await send("messages", {
      client_key: key.current, body: text, ...(change && { kind: "change", price_inr: wishes[0], days: wishes[1] }),
    });
    if (!ok) return;
    key.current = newKey();
    setBody("");
    setPrice("");
    setDays("");
    setAsking(false);
  }
  return (
    <Part title={t("messages")}>
      <p className="text-sm text-[var(--color-indigo-muted)]">{t("messagesNote")}</p>
      {order.messages.length === 0 && <p className="flex items-center gap-2 text-base"><MessageCircle aria-hidden="true" className="size-5" />{t("noMessages")}</p>}
      <ol className="flex flex-col gap-2">
        {order.messages.map((message) => {
          const mine = message.from_artisan === (side === "artisan");
          return (
            <li key={message.id} className={`max-w-[88%] rounded-2xl p-3 ${mine ? "self-end bg-terracotta-soft" : "self-start bg-sand-wash"}`}>
              <p className="text-sm font-semibold">{t(mine ? "fromYou" : message.from_artisan ? "roleArtisan" : "roleCustomer")} · {date(message.created_at)}</p>
              {message.kind === "change" && <p className="text-base font-bold">{t("changeWish")}</p>}
              <p className="text-lg break-words whitespace-pre-line">{message.body}</p>
              {message.price_inr && <p className="text-base">{t("wishPrice")}: {money(message.price_inr)}</p>}
              {message.days && <p className="text-base">{t("wishDays")}: {message.days}</p>}
            </li>
          );
        })}
      </ol>
      {!closed && (
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4 border-t border-sand-border pt-4">
          <SpokenField needed name="message" label={t("newMessage")} hint={t("messageHint")} value={body} onChange={setBody} onBusy={setMicBusy} />
          {mayAsk && (
            <label className="flex min-h-12 cursor-pointer items-center gap-3 text-lg font-semibold">
              <input type="checkbox" name="change" checked={asking} onChange={(e) => setAsking(e.target.checked)} className="size-6 shrink-0 accent-[var(--color-terracotta-dark)]" />
              {t("askChange")}
            </label>
          )}
          {mayAsk && asking && (
            <div className="grid grid-cols-2 items-end gap-3">
              <Field label={t("wishPrice")}><input name="wish_price" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} className={BOX} /></Field>
              <Field label={t("wishDays")}><input name="wish_days" inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value)} className={BOX} /></Field>
            </div>
          )}
          {bad && <p role="alert" className="text-base font-semibold text-coral">{t("badMessage")}</p>}
          <Wrong code={code} />
          <button type="submit" disabled={busy || micBusy} className={OTHER_BUTTON}>{t(busy ? "sending" : "sendMessage")}</button>
        </form>
      )}
    </Part>
  );
}

/** Asks once more before something that cannot be taken back. */
export function Sure({ text, question, busy, onYes }: { text: string; question: string; busy: boolean; onYes: () => void }) {
  const { t } = useMarket();
  const [asking, setAsking] = useState(false);
  if (!asking) return <button type="button" onClick={() => setAsking(true)} className={OTHER_BUTTON}>{text}</button>;
  return (
    <div role="alert" className={`flex flex-col gap-3 p-4 ${CARD}`}>
      <p className="text-center text-lg font-semibold">{question}</p>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" disabled={busy} onClick={onYes} className="min-h-14 rounded-2xl bg-coral text-lg font-bold text-white disabled:opacity-60">{t("yes")}</button>
        <button type="button" disabled={busy} onClick={() => setAsking(false)} className={OTHER_BUTTON}>{t("no")}</button>
      </div>
    </div>
  );
}

const STEPS: Status[] = ["accepted", "materials", "weaving", "finishing", "ready", "completed"];

/** What the artisan can do now, apart from the spoken quote. */
export function ArtisanActions(props: Props) {
  const { order } = props;
  const { t } = useMarket();
  const { busy, code, send, run } = useOrderAction(props);
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const uploaded = useRef<{ photo: string; id: string } | null>(null); // not sent twice after an error
  const steps = order.product?.kind === "ready" ? STEPS.filter((step) => ["accepted", "ready", "completed"].includes(step)) : STEPS;
  const next = steps[steps.indexOf(order.status) + 1];

  async function move(status: Status) {
    if (readNote(note) === null) return;
    if (photo && uploaded.current?.photo !== photo) {
      const ok = await run(async () => {
        uploaded.current = { photo, id: await uploadPicture(photo) };
      });
      if (!ok) return;
    }
    const ok = await send("progress", { seen_status: order.status, status, note, photo_id: photo ? uploaded.current?.id : null });
    if (!ok) return;
    setNote("");
    setPhoto(null);
  }

  if (OPEN.includes(order.status)) {
    return (
      <div className="flex flex-col gap-3">
        <Wrong code={code} />
        {order.status === "requested" && order.product && !order.note && (
          <button type="button" disabled={busy} onClick={() => send("confirm")} className={MAIN_BUTTON}>{t("confirmOrder", { price: money(order.budget_inr) })}</button>
        )}
        <Sure text={t("decline")} question={t("declineAsk")} busy={busy} onYes={() => send("end")} />
      </div>
    );
  }
  if (!MAKING.includes(order.status) || !next) return null;
  return (
    <Part title={t("updateProgress")}>
      <PhotoField value={photo} onChange={setPhoto} />
      <Field label={t("noteOptional")}><textarea name="progress_note" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} className={BOX} /></Field>
      <Wrong code={code} />
      <button type="button" disabled={busy} onClick={() => move(next)} className={MAIN_BUTTON}>{t(busy ? "sending" : "nextStep", { step: t(STATUS[next]) })}</button>
      <button type="button" disabled={busy || (!note.trim() && !photo)} onClick={() => move(order.status)} className={OTHER_BUTTON}>{t("onlyNote")}</button>
    </Part>
  );
}

/** What the customer can do now. */
export function CustomerActions(props: Props) {
  const { order } = props;
  const { t } = useMarket();
  const { busy, code, send } = useOrderAction(props);
  if (!OPEN.includes(order.status)) return null;
  return (
    <div className="flex flex-col gap-3">
      <Wrong code={code} />
      {order.status === "quoted" && order.quote && (
        <div className="flex flex-col gap-3 rounded-2xl border-2 border-[var(--color-terracotta-dark)] bg-ivory p-4 text-center">
          <p className="text-lg">{t("acceptAsk")}</p>
          <p className="text-3xl font-bold">{money(order.quote.price_inr)}</p>
          <p className="text-xl font-semibold">{t("aboutDays", { days: order.quote.days })}</p>
          <button type="button" disabled={busy} onClick={() => send("accept", { version: order.quote!.version })} className="min-h-16 rounded-2xl bg-forest text-xl font-bold text-white disabled:opacity-60">{t(busy ? "sending" : "acceptQuote")}</button>
          <p className="text-sm">{t("noPayment")}</p>
        </div>
      )}
      <Sure text={t("cancelOrder")} question={t("cancelAsk")} busy={busy} onYes={() => send("end")} />
    </div>
  );
}

export function ReviewForm(props: Props) {
  const { order } = props;
  const { t } = useMarket();
  const { busy, code, send } = useOrderAction(props);
  const [rating, setRating] = useState(order.review?.rating ?? 0);
  const [body, setBody] = useState(order.review?.body ?? "");
  const [open, setOpen] = useState(!order.review);
  const [bad, setBad] = useState(false);
  if (!open) {
    return (
      <Part title={t("yourReview")}>
        <p className="flex items-center gap-1 text-lg font-semibold"><Star aria-hidden="true" className="size-5 fill-marigold text-marigold-dark" />{t("ratingOf", { rating })}</p>
        {body && <p className="text-lg break-words">{body}</p>}
        {order.review?.can_change && <button type="button" onClick={() => setOpen(true)} className={OTHER_BUTTON}>{t("changeReview")}</button>}
      </Part>
    );
  }
  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const text = readNote(body);
    setBad(!rating || text === null);
    if (rating && text !== null && !busy && (await send("review", { rating, body: text }))) setOpen(false);
  }
  return (
    <Part title={t("writeReview")}>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <fieldset>
          <legend className="text-lg font-semibold">{t("yourRating")}</legend>
          <div className="mt-2 grid max-w-sm grid-cols-5 gap-1">
            {[1, 2, 3, 4, 5].map((value) => (
              <label key={value} className="flex min-h-12 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-sand-line focus-within:ring-2 focus-within:ring-indigo has-checked:border-[var(--color-terracotta-dark)] has-checked:bg-terracotta-soft">
                <input type="radio" name="rating" checked={rating === value} onChange={() => setRating(value)} className="sr-only" />
                <span className="flex items-center gap-0.5 text-lg font-bold">{value}<Star aria-hidden="true" className={`size-4 ${value <= rating ? "fill-marigold text-marigold-dark" : ""}`} /></span>
              </label>
            ))}
          </div>
        </fieldset>
        <Field label={t("reviewText")} note={t("reviewNote")}><textarea name="review" rows={3} maxLength={300} value={body} onChange={(e) => setBody(e.target.value)} className={BOX} /></Field>
        {bad && <p role="alert" className="text-base font-semibold text-coral">{t("badReview")}</p>}
        <Wrong code={code} />
        <button type="submit" disabled={busy} className={MAIN_BUTTON}>{t(busy ? "sending" : "save")}</button>
      </form>
    </Part>
  );
}

/** A new order like this one. The finished order stays as it is. */
export function Reorder({ order, onMade }: { order: MarketOrder; onMade: (id: string) => void }) {
  const { t } = useMarket();
  const { busy, code, run } = useAction();
  const [open, setOpen] = useState(false);
  const [quantity, setQuantity] = useState(String(order.quantity));
  const [budget, setBudget] = useState(String(order.budget_inr));
  const [days, setDays] = useState(String(order.deadline_days));
  const [bad, setBad] = useState(false);
  const key = useRef(newKey());
  if (!open) return <button type="button" onClick={() => setOpen(true)} className={MAIN_BUTTON}>{t("reorder")}</button>;
  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const numbers = { quantity: readTypedNumber(quantity, 1, 100), budget_inr: readTypedNumber(budget, 1, 10_000_000), deadline_days: readTypedNumber(days, 1, 1000) };
    const wrong = order.product ? numbers.quantity === null : numbers.budget_inr === null || numbers.deadline_days === null;
    setBad(wrong);
    if (wrong || busy) return;
    run(async () => {
      const body = order.product ? { quantity: numbers.quantity } : { budget_inr: numbers.budget_inr, deadline_days: numbers.deadline_days };
      onMade((await change<MarketOrder>("POST", "/orders", { client_key: key.current, reorder_of: order.id, ...body, ...(!order.product && { note: order.note }) })).id);
    });
  }
  return (
    <Part title={t("reorder")}>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <p className="text-base">{t("reorderNote")}</p>
        {order.product
          ? <Field label={t("quantity")}><input name="quantity" inputMode="numeric" value={quantity} onChange={(e) => setQuantity(e.target.value)} className={BOX} /></Field>
          : (
            <div className="grid grid-cols-2 items-end gap-3">
              <Field label={t("budget")}><input name="budget" inputMode="numeric" value={budget} onChange={(e) => setBudget(e.target.value)} className={BOX} /></Field>
              <Field label={t("wishDays")}><input name="days" inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value)} className={BOX} /></Field>
            </div>
          )}
        {bad && <p role="alert" className="text-base font-semibold text-coral">{t("errInvalid")}</p>}
        <Wrong code={code} />
        <button type="submit" disabled={busy} className={MAIN_BUTTON}>{t(busy ? "sending" : "sendRequest")}</button>
      </form>
    </Part>
  );
}

export function PassportLink({ id }: { id: string }) {
  const { t } = useMarket();
  return <Link href={`/market/passport/${id}`} className={OTHER_BUTTON}>{t("openPassport")}</Link>;
}
