"use client";

import { Package, Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { useLanguage } from "../../../components/voice/language";
import { BackLink, CARD, Loading, MAIN_BUTTON, OTHER_BUTTON } from "../../../components/voice/ScreenParts";
import { CRAFTS, MATERIALS, MAX_PRODUCTS, readNote, readPrice, readProductName, readSize, type Product } from "../../../components/voice/shop";
import { Choices, CRAFT_TEXT, MATERIAL_TEXT, PhotoField, ProductCard, PrototypeNote, SpokenField, TextField, Tick, Wrong, YesNo } from "../../../components/voice/ShopParts";
import { saveProducts, useProducts } from "../../../components/voice/useShop";

/** What the form holds: numbers are still text. */
type Draft = Omit<Product, "width_ft" | "length_ft" | "price_inr"> & { width: string; length: string; price: string };

const emptyDraft = (): Draft => ({
  id: "", name: "", text: "", craft: "knotted", material: "wool", width: "", length: "", price: "", custom: false, past: false, photo: null,
});
const toDraft = ({ width_ft, length_ft, price_inr, ...rest }: Product): Draft => ({
  ...rest, width: String(width_ft ?? ""), length: String(length_ft ?? ""), price: String(price_inr ?? ""),
});

/** The product, or null while something in the form is wrong. */
function toProduct({ width, length, price, ...rest }: Draft): Product | null {
  const [name, text, size, price_inr] = [readProductName(rest.name), readNote(rest.text), readSize(width, length), readPrice(price)];
  if (name === null || text === null || size === undefined || price_inr === undefined) return null;
  return { ...rest, name, text, width_ft: size[0], length_ft: size[1], price_inr };
}

/** The product catalogue. A prototype: it stays in this browser. */
export default function ArtisanProductsPage() {
  const { t } = useLanguage();
  const products = useProducts();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [checking, setChecking] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [result, setResult] = useState<"savedNote" | "notSaved" | null>(null);

  // Next.js can keep this screen after the artisan leaves. Start fresh next time.
  useEffect(() => () => {
    setDraft(null);
    setChecking(false);
    setRemoving(null);
    setResult(null);
  }, []);

  if (products === undefined) return <Loading />;
  const list = products ?? [];
  const ready = draft && toProduct(draft);

  // Always change the newest draft: a recording or a photo can finish after other changes.
  const change = (part: Partial<Draft>) => setDraft((now) => now && { ...now, ...part });
  function save(next: Product[]) {
    setResult(saveProducts(next) ? "savedNote" : "notSaved");
    setDraft(null);
    setChecking(false);
    setRemoving(null);
  }
  function onYes() {
    if (!ready) return;
    if (ready.id) save(list.map((product) => (product.id === ready.id ? ready : product)));
    else save([{ ...ready, id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}` }, ...list]);
  }
  function open(next: Draft) {
    setResult(null);
    setRemoving(null);
    setDraft(next);
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <BackLink href="/artisan" />
        <h1 className="text-3xl font-bold">{t("menuProducts")}</h1>
      </div>
      <PrototypeNote />
      {result === "notSaved" && <Wrong what="notSaved" />}
      {result === "savedNote" && <p role="status" className="rounded-2xl bg-forest p-3 text-center text-lg font-semibold text-white">{t("savedNote")}</p>}

      {draft && checking && ready ? (
        <div className="mx-auto flex w-full max-w-md flex-col gap-5">
          <h2 className="text-center text-2xl font-bold">{t("confirmTitle")}</h2>
          <ProductCard product={ready} />
          <YesNo onYes={onYes} onNo={() => setChecking(false)} />
        </div>
      ) : draft ? (
        <ProductForm draft={draft} onChange={change} onNext={() => setChecking(true)} onCancel={() => setDraft(null)} />
      ) : (
        <>
          {list.length === 0 && (
            <div className={`p-8 text-center ${CARD}`}>
              <Package aria-hidden="true" className="mx-auto size-12 text-[var(--color-terracotta-dark)]" />
              <p className="mt-3 text-xl font-semibold">{t("productsEmpty")}</p>
            </div>
          )}
          {list.length < MAX_PRODUCTS ? (
            <button type="button" onClick={() => open(emptyDraft())} className={`sm:max-w-sm ${MAIN_BUTTON}`}>
              <Plus aria-hidden="true" className="size-6" />
              {t("productAdd")}
            </button>
          ) : (
            <p className="text-lg">{t("productsFull", { count: MAX_PRODUCTS })}</p>
          )}
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((product) => (
              <li key={product.id}>
                <ProductCard product={product}>
                  {removing === product.id ? (
                    <div role="alert">
                      <p className="mb-3 text-center text-lg font-semibold break-words">{t("productRemoveAsk", { name: product.name })}</p>
                      <YesNo onYes={() => save(list.filter((other) => other.id !== product.id))} onNo={() => setRemoving(null)} />
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <button type="button" onClick={() => open(toDraft(product))} aria-label={t("productEdit", { name: product.name })} className={OTHER_BUTTON}>
                        <Pencil aria-hidden="true" className="size-6" />
                      </button>
                      <button type="button" onClick={() => setRemoving(product.id)} aria-label={t("productRemove", { name: product.name })} className={OTHER_BUTTON}>
                        <Trash2 aria-hidden="true" className="size-6" />
                      </button>
                    </div>
                  )}
                </ProductCard>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function ProductForm({ draft, onChange: change, onNext, onCancel }: {
  draft: Draft; onChange: (part: Partial<Draft>) => void; onNext: () => void; onCancel: () => void;
}) {
  const { t } = useLanguage();
  const [micBusy, setMicBusy] = useState(false);
  const [checked, setChecked] = useState(false);
  function onSubmit(event: FormEvent) {
    event.preventDefault();
    setChecked(true);
    if (!micBusy && toProduct(draft)) onNext();
  }
  return (
    <form onSubmit={onSubmit} noValidate className={`mx-auto flex w-full max-w-2xl flex-col gap-7 p-5 ${CARD}`}>
      <div>
        <TextField name="name" label={t("productName")} value={draft.name} onChange={(name) => change({ name })} />
        {checked && readProductName(draft.name) === null && <Wrong what="invalidProductName" />}
      </div>
      <PhotoField value={draft.photo} onChange={(photo) => change({ photo })} />
      <SpokenField name="text" label={t("productText")} hint={t("productTextHint")} value={draft.text} onChange={(text) => change({ text })} onBusy={setMicBusy} />
      <Choices name="craft" title={t("craft")} value={draft.craft} onChange={(craft) => change({ craft })}
        options={CRAFTS.map((value) => ({ value, label: t(CRAFT_TEXT[value]) }))} />
      <Choices name="material" title={t("material")} value={draft.material} onChange={(material) => change({ material })}
        options={MATERIALS.map((value) => ({ value, label: t(MATERIAL_TEXT[value]) }))} />
      <div>
        <div className="grid grid-cols-2 items-end gap-3">
          <TextField numeric optional name="width" label={t("productWidth")} value={draft.width} onChange={(width) => change({ width })} />
          <TextField numeric optional name="length" label={t("productLength")} value={draft.length} onChange={(length) => change({ length })} />
        </div>
        {checked && readSize(draft.width, draft.length) === undefined && <Wrong what="invalidSize" />}
      </div>
      <div>
        <TextField numeric optional name="price" label={t("productPrice")} value={draft.price} onChange={(price) => change({ price })} />
        {checked && readPrice(draft.price) === undefined && <Wrong what="invalidOptionalPrice" />}
      </div>
      <div className="flex flex-col gap-2">
        <Tick name="custom" label={t("productCustom")} checked={draft.custom} onChange={(custom) => change({ custom })} />
        <Tick name="past" label={t("productPast")} checked={draft.past} onChange={(past) => change({ past })} />
      </div>
      <button type="submit" disabled={micBusy} className={MAIN_BUTTON}>{t("typeNext")}</button>
      <button type="button" onClick={onCancel} className={OTHER_BUTTON}>{t("cancel")}</button>
    </form>
  );
}
