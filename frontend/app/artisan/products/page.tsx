"use client";

import { MARKET_ON } from "@/lib/market-on";
import { Archive, Pencil, Plus } from "lucide-react";
import { useRef, useState } from "react";

import { change as send, get, uploadPicture, type Craft, type Material, type Product, type ProductValues } from "../../../components/market/api";
import { Check, Form, MoveOffer, PicturesField, Saved, type Pictures } from "../../../components/market/editing";
import { CRAFT, Empty, Failed, GRID, KIND, MATERIAL, money, ProductCard, useAction, useLoad, useMarket, Waiting, Wrong, type Key } from "../../../components/market/parts";
import { NeedAccount } from "../../../components/market/SignIn";
import { useDraft } from "../../../components/voice/draft";
import { useLanguage } from "../../../components/voice/language";
import { PhoneProductsPage } from "../../../components/voice/PhoneProductsPage";
import { BackLink, MAIN_BUTTON, OTHER_BUTTON, Picture } from "../../../components/voice/ScreenParts";
import { CRAFTS, MATERIALS, readNote, readOptional, readPrice, readProductName, readSize, type Product as PhoneProduct } from "../../../components/voice/shop";
import { Choices, SpokenField, TextField, Tick } from "../../../components/voice/ShopParts";
import { saveProducts as savePhoneProducts, useProducts as usePhoneProducts } from "../../../components/voice/useShop";

const FIELDS = ["name", "description", "craft", "material", "width_ft", "length_ft", "kind", "price_inr", "completion_days", "stock", "custom", "featured", "status"] as const;
const valuesOf = (product: Product) => Object.fromEntries(FIELDS.map((field) => [field, product[field]])) as ProductValues;
const save = (values: ProductValues, saved?: { id: string; updated_at: string }) => saved
  ? send<Product>("PUT", `/my/products/${saved.id}?seen=${encodeURIComponent(saved.updated_at)}`, values)
  : send<Product>("POST", "/my/products", values);

/** With accounts the shop is public. Without them it stays on this phone, as before. */
export default function ArtisanProductsPage() {
  return MARKET_ON ? <AccountProductsPage /> : <PhoneProductsPage />;
}

/** The artisan's products in the account. */
function AccountProductsPage() {
  const { t } = useLanguage();
  return (
    <div className="flex flex-col gap-5">
      <div>
        <BackLink href="/artisan" />
        <h1 className="text-3xl font-bold">{t("menuProducts")}</h1>
      </div>
      <NeedAccount role="artisan"><Catalogue /></NeedAccount>
    </div>
  );
}

/** What the form holds: numbers are still text. */
type Draft = Omit<ProductValues, "width_ft" | "length_ft" | "price_inr" | "completion_days" | "stock">
  & { width: string; length: string; price: string; days: string; stock: string; pictures: Pictures; saved?: { id: string; updated_at: string } };
const EMPTY: Draft = {
  name: "", description: "", craft: "knotted", material: "wool", kind: "made_to_order", custom: false, featured: false, status: "published",
  width: "", length: "", price: "", days: "", stock: "1", pictures: { kept: [], added: [] },
};
function toDraft(product: Product): Draft {
  const { width_ft, length_ft, price_inr, completion_days, stock, ...rest } = valuesOf(product);
  const text = (value: number | null) => String(value ?? "");
  return {
    ...rest, width: text(width_ft), length: text(length_ft), price: text(price_inr), days: text(completion_days), stock: text(stock),
    pictures: { kept: product.image_ids, added: [] }, saved: { id: product.id, updated_at: product.updated_at },
  };
}

/** The product, or what is wrong in the form. */
function toValues(draft: Draft): ProductValues | Key {
  const { width, length, price, days, stock } = draft;
  const { kind, craft, material, custom, featured, status } = draft;
  const name = readProductName(draft.name);
  const description = readNote(draft.description);
  const size = readSize(width, length);
  const price_inr = readPrice(price);
  const completion_days = readOptional(days, 1, 1000);
  const count = kind === "ready" ? readOptional(stock, 0, 1000) : null;
  if (name === null) return "badProductName";
  if (description === null) return "badText";
  if (size === undefined) return "badSize";
  if (price_inr === undefined || (price_inr === null && kind !== "past_work")) return "badPrice";
  if (completion_days === undefined || (completion_days === null && kind === "made_to_order")) return "badDays";
  if (count === undefined || (count === null && kind === "ready")) return "badStock";
  return { name, description, craft, material, kind, custom, featured, status, width_ft: size[0], length_ft: size[1], price_inr, completion_days, stock: count };
}

function Catalogue() {
  const { t } = useMarket();
  const { data, code, again } = useLoad(() => get<Product[]>("/my/products"), "my products");
  const [draft, setDraft] = useDraft<Draft | null>("product", null);
  const [checking, setChecking] = useState(false);
  const [bad, setBad] = useState<Key | null>(null);
  const [micBusy, setMicBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const { busy, code: failed, run } = useAction();

  if (code) return <Failed code={code} again={again} />;
  if (!data) return <Waiting />;

  // Always change the newest draft: a recording or a photo can finish after other changes.
  const change = (part: Partial<Draft>) => setDraft((now) => now && { ...now, ...part });
  function open(next: Draft) {
    setSaved(false);
    setBad(null);
    setChecking(false);
    setDraft(next);
  }
  const values = draft && toValues(draft);
  function onNext() {
    setBad(typeof values === "string" ? values : null);
    setChecking(typeof values !== "string");
  }
  async function onYes() {
    if (!draft || !values || typeof values === "string") return;
    const before = data!.find((product) => product.id === draft.saved?.id)?.image_ids ?? [];
    const ok = await run(async () => {
      const product = await save(values, draft.saved);
      // If a photo fails now, "yes" again changes this product instead of adding a second one.
      change({ saved: { id: product.id, updated_at: product.updated_at } });
      for (const id of before) {
        if (!draft.pictures.kept.includes(id)) await send("DELETE", `/images/${id}`).catch(() => {}); // already gone is fine
      }
      for (const photo of draft.pictures.added) {
        const id = await uploadPicture(photo, product.id);
        setDraft((now) => now && { ...now, pictures: { kept: [...now.pictures.kept, id], added: now.pictures.added.filter((one) => one !== photo) } });
      }
    });
    again();
    if (!ok) return;
    setDraft(null);
    setSaved(true);
  }
  const quick = (product: Product, part: Partial<ProductValues>) => run(() => save({ ...valuesOf(product), ...part }, product)).then(again);

  if (draft && checking && values && typeof values !== "string") {
    const size = values.width_ft && values.length_ft ? t("sizeValue", { width: values.width_ft, length: values.length_ft }) : "";
    return (
      <Check busy={busy} code={failed} onYes={onYes} onNo={() => setChecking(false)}
        picture={draft.pictures.added[0] && <Picture src={draft.pictures.added[0]} alt={values.name} className="h-48 w-full rounded-2xl" />}
        rows={[
          [t("productName"), values.name], [t("kind"), t(KIND[values.kind])], [t("description"), values.description],
          [t("craft"), t(CRAFT[values.craft])], [t("material"), t(MATERIAL[values.material])], [t("size"), size],
          [t("price"), values.price_inr ? money(values.price_inr) : ""], [t("completion"), values.completion_days ? t("aboutDays", { days: values.completion_days }) : ""],
          [t("stock"), values.stock === null ? "" : String(values.stock)], [t("visibility"), t(values.status === "published" ? "stateShown" : "stateHidden")],
        ]} />
    );
  }
  if (draft) {
    return (
      <Form busy={micBusy} onNext={onNext} onCancel={() => setDraft(null)}>
        <TextField name="name" label={t("productName")} value={draft.name} onChange={(name) => change({ name })} />
        <PicturesField value={draft.pictures} onChange={(update) => setDraft((now) => now && { ...now, pictures: update(now.pictures) })} />
        <SpokenField name="description" label={t("description")} hint={t("descriptionHint")} value={draft.description} onChange={(description) => change({ description })} onBusy={setMicBusy} />
        <Choices name="kind" title={t("kind")} value={draft.kind} onChange={(kind) => change({ kind })} options={(["made_to_order", "ready", "past_work"] as const).map((value) => ({ value, label: t(KIND[value]) }))} />
        {draft.kind !== "past_work" && <TextField numeric name="price" label={t("price")} value={draft.price} onChange={(price) => change({ price })} />}
        {draft.kind === "ready" && <TextField numeric name="stock" label={t("stock")} value={draft.stock} onChange={(stock) => change({ stock })} />}
        {draft.kind !== "past_work" && <TextField numeric optional={draft.kind === "ready"} name="days" label={t(draft.kind === "ready" ? "deliveryDays" : "completion")} value={draft.days} onChange={(days) => change({ days })} />}
        <Choices<Craft> name="craft" title={t("craft")} value={draft.craft} onChange={(craft) => change({ craft })} options={CRAFTS.map((value) => ({ value, label: t(CRAFT[value]) }))} />
        <Choices<Material> name="material" title={t("material")} value={draft.material} onChange={(material) => change({ material })} options={MATERIALS.map((value) => ({ value, label: t(MATERIAL[value]) }))} />
        <div className="grid grid-cols-2 items-end gap-3">
          <TextField numeric optional name="width" label={t("widthFeet")} value={draft.width} onChange={(width) => change({ width })} />
          <TextField numeric optional name="length" label={t("lengthFeet")} value={draft.length} onChange={(length) => change({ length })} />
        </div>
        <div className="flex flex-col gap-2">
          {draft.kind !== "past_work" && <Tick name="custom" label={t("canCustomise")} checked={draft.custom} onChange={(custom) => change({ custom })} />}
          <Tick name="featured" label={t("featured")} checked={draft.featured} onChange={(featured) => change({ featured })} />
          <Tick name="published" label={t("showInShop")} checked={draft.status === "published"} onChange={(on) => change({ status: on ? "published" : "draft" })} />
        </div>
        {bad && <p role="alert" className="text-lg font-semibold text-coral">{t(bad)}</p>}
      </Form>
    );
  }
  return (
    <>
      {saved && <Saved />}
      <Wrong code={failed} />
      <FromPhone done={again} />
      <button type="button" onClick={() => open(EMPTY)} className={`sm:max-w-sm ${MAIN_BUTTON}`}><Plus aria-hidden="true" className="size-6" />{t("addProduct")}</button>
      {data.length === 0 && <Empty>{t("noProductsMine")}</Empty>}
      <ul className={GRID}>
        {data.map((product) => (
          <li key={product.id}>
            <ProductCard product={product}>
              <p className="mb-2 text-base font-semibold">{t(product.status === "published" ? "stateShown" : product.status === "draft" ? "stateHidden" : "stateArchived")}</p>
              <div className="flex flex-col gap-2">
                {product.status !== "archived" && <button type="button" onClick={() => open(toDraft(product))} aria-label={t("editNamed", { name: product.name })} className={OTHER_BUTTON}><Pencil aria-hidden="true" className="size-5" />{t("edit")}</button>}
                {product.status === "archived"
                  ? <button type="button" disabled={busy} onClick={() => quick(product, { status: "draft" })} className={OTHER_BUTTON}>{t("restore")}</button>
                  : <button type="button" disabled={busy} onClick={() => quick(product, { status: "archived" })} aria-label={t("archiveNamed", { name: product.name })} className={OTHER_BUTTON}><Archive aria-hidden="true" className="size-5" />{t("archive")}</button>}
              </div>
            </ProductCard>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Products from the earlier version, kept only on this phone. They arrive hidden, to be checked first. */
function FromPhone({ done }: { done: () => void }) {
  const { t } = useMarket();
  const list = usePhoneProducts();
  const [left, setLeft] = useState(false);
  const { busy, code, run } = useAction();
  const made = useRef(new Map<string, string>()); // phone id -> account id, if a photo failed
  if (left || !list?.length) return null;
  const values = (old: PhoneProduct): ProductValues => {
    const kind = old.past || old.price_inr === null ? "past_work" : "made_to_order";
    return {
      name: old.name, description: old.text, craft: old.craft, material: old.material, width_ft: old.width_ft, length_ft: old.length_ft, kind,
      price_inr: old.price_inr, completion_days: kind === "made_to_order" ? 30 : null, stock: null, custom: old.custom, featured: false, status: "draft",
    };
  };
  async function move() {
    let rest = list ?? [];
    await run(async () => {
      for (const old of list ?? []) {
        if (!made.current.has(old.id)) made.current.set(old.id, (await save(values(old))).id);
        if (old.photo) await uploadPicture(old.photo, made.current.get(old.id));
        rest = rest.filter((one) => one.id !== old.id);
        savePhoneProducts(rest);
      }
    });
    done();
  }
  return <MoveOffer text={t("moveProducts", { count: list.length })} busy={busy} code={code} onMove={move} onLeave={() => setLeft(true)} />;
}
