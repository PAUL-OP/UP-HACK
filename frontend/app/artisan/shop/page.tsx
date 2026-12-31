"use client";

import { Package, Pencil, Store, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

import { ArtisanIntro } from "../../../components/voice/ArtisanIntro";
import { useLanguage } from "../../../components/voice/language";
import type { Profile } from "../../../components/voice/quote";
import { BackLink, CARD, Loading, MAIN_BUTTON, OTHER_BUTTON, Picture } from "../../../components/voice/ScreenParts";
import { CRAFTS, readNote, type Product, type Shop } from "../../../components/voice/shop";
import { Choices, CRAFT_TEXT, Offers, PhotoField, ProductCard, PrototypeNote, SpokenField, Tick, Wrong, YesNo } from "../../../components/voice/ShopParts";
import { useProfile } from "../../../components/voice/useProfile";
import { saveShop, useProducts, useShop } from "../../../components/voice/useShop";

const EMPTY: Shop = { craft: "knotted", story: "", photo: null, custom: false, workshop: false, apprentice: false };

/** The artisan's own storefront. A prototype: it stays in this browser. */
export default function ArtisanShopPage() {
  const { t } = useLanguage();
  const profile = useProfile();
  const shop = useShop();
  const products = useProducts();
  const [draft, setDraft] = useState<Shop | null>(null); // while changing
  const [checking, setChecking] = useState(false);
  const [notSaved, setNotSaved] = useState(false);

  // Next.js can keep this screen after the artisan leaves. Start fresh next time.
  useEffect(() => () => {
    setDraft(null);
    setChecking(false);
  }, []);

  if (profile === undefined || shop === undefined || products === undefined) return <Loading />;

  // Always change the newest draft: a recording or a photo can finish after other changes.
  const change = (part: Partial<Shop>) => setDraft((now) => now && { ...now, ...part });
  function onYes() {
    if (!draft) return;
    setNotSaved(!saveShop({ ...draft, story: readNote(draft.story) ?? "" }));
    setDraft(null);
    setChecking(false);
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <BackLink href="/artisan" />
        <h1 className="text-3xl font-bold">{t("menuShop")}</h1>
      </div>
      <PrototypeNote />
      {notSaved && <Wrong what="notSaved" />}
      {!profile ? (
        <Start text={t("shopNeedsProfile")}>
          <Link href="/artisan/profile" className={MAIN_BUTTON}>{t("profileStart")}</Link>
        </Start>
      ) : draft && checking ? (
        <div className="flex flex-col gap-5">
          <h2 className="text-center text-2xl font-bold">{t("confirmTitle")}</h2>
          <ShopFront profile={profile} shop={draft} products={[]} />
          <YesNo onYes={onYes} onNo={() => setChecking(false)} />
        </div>
      ) : draft ? (
        <ShopForm draft={draft} onChange={change} onNext={() => setChecking(true)} onCancel={() => setDraft(null)} />
      ) : !shop ? (
        <Start text={t("shopEmpty")}>
          <button type="button" onClick={() => setDraft(EMPTY)} className={MAIN_BUTTON}>{t("shopStart")}</button>
        </Start>
      ) : (
        <>
          <ShopFront profile={profile} shop={shop} products={products ?? []} />
          <Actions onEdit={() => setDraft(shop)} />
        </>
      )}
    </div>
  );
}

function Start({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <div className={`mx-auto flex w-full max-w-xl flex-col gap-5 p-6 text-center ${CARD}`}>
      <Store aria-hidden="true" className="mx-auto size-12 text-[var(--color-terracotta-dark)]" />
      <p className="text-xl font-semibold">{text}</p>
      {children}
    </div>
  );
}

function Actions({ onEdit }: { onEdit: () => void }) {
  const { t } = useLanguage();
  const [clearing, setClearing] = useState(false);
  if (clearing) {
    return (
      <div role="alert" className={`mx-auto w-full max-w-xl p-5 ${CARD}`}>
        <p className="mb-4 text-center text-xl font-semibold">{t("shopClearAsk")}</p>
        <YesNo onYes={() => saveShop(null)} onNo={() => setClearing(false)} />
      </div>
    );
  }
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <button type="button" onClick={onEdit} className={OTHER_BUTTON}>
        <Pencil aria-hidden="true" className="size-5" />
        {t("shopEdit")}
      </button>
      <Link href="/artisan/products" className={OTHER_BUTTON}>
        <Package aria-hidden="true" className="size-5" />
        {t("menuProducts")}
      </Link>
      <button type="button" onClick={() => setClearing(true)} className={OTHER_BUTTON}>
        <Trash2 aria-hidden="true" className="size-5" />
        {t("shopClear")}
      </button>
    </div>
  );
}

function ShopForm({ draft, onChange: change, onNext, onCancel }: {
  draft: Shop; onChange: (part: Partial<Shop>) => void; onNext: () => void; onCancel: () => void;
}) {
  const { t } = useLanguage();
  const [micBusy, setMicBusy] = useState(false);
  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!micBusy && readNote(draft.story) !== null) onNext();
  }
  return (
    <form onSubmit={onSubmit} noValidate className={`mx-auto flex w-full max-w-2xl flex-col gap-7 p-5 ${CARD}`}>
      <PhotoField value={draft.photo} onChange={(photo) => change({ photo })} />
      <Choices name="craft" title={t("craft")} value={draft.craft} onChange={(craft) => change({ craft })}
        options={CRAFTS.map((value) => ({ value, label: t(CRAFT_TEXT[value]) }))} />
      <SpokenField name="story" label={t("story")} hint={t("storyHint")} value={draft.story} onChange={(story) => change({ story })} onBusy={setMicBusy} />
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-xl font-semibold">{t("offerTitle")}</legend>
        <Tick name="custom" label={t("offerCustom")} checked={draft.custom} onChange={(custom) => change({ custom })} />
        <Tick name="workshop" label={t("offerWorkshop")} checked={draft.workshop} onChange={(workshop) => change({ workshop })} />
        <Tick name="apprentice" label={t("offerApprentice")} checked={draft.apprentice} onChange={(apprentice) => change({ apprentice })} />
        <p className="text-base text-[var(--color-indigo-muted)]">{t("offerNote")}</p>
      </fieldset>
      <button type="submit" disabled={micBusy} className={MAIN_BUTTON}>{t("typeNext")}</button>
      <button type="button" onClick={onCancel} className={OTHER_BUTTON}>{t("cancel")}</button>
    </form>
  );
}

function ShopFront({ profile, shop, products }: { profile: Profile; shop: Shop; products: Product[] }) {
  const { t } = useLanguage();
  const groups = [
    { title: t("forSale"), items: products.filter((product) => !product.past) },
    { title: t("pastWork"), items: products.filter((product) => product.past), note: t("pastNote") },
  ];
  return (
    <div className="flex flex-col gap-6">
      <section className={`flex flex-col gap-5 p-5 sm:flex-row ${CARD}`}>
        {shop.photo && <Picture src={shop.photo} alt={t("photo")} className="size-40 shrink-0 rounded-2xl" />}
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <ArtisanIntro artisan={profile} />
          <p className="text-xl font-semibold">{t(CRAFT_TEXT[shop.craft])}</p>
          {shop.story && (
            <div>
              <h2 className="text-lg font-semibold text-[var(--color-indigo-muted)]">{t("story")}</h2>
              <p className="text-lg leading-relaxed break-words">{shop.story}</p>
            </div>
          )}
          <Offers shop={shop} />
        </div>
      </section>
      {groups.map(({ title, items, note }) => items.length > 0 && (
        <section key={title}>
          <h2 className="mb-3 text-2xl font-bold">{title}</h2>
          {note && <p className="mb-3 text-base text-[var(--color-indigo-muted)]">{note}</p>}
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((product) => <li key={product.id}><ProductCard product={product} /></li>)}
          </ul>
        </section>
      ))}
    </div>
  );
}
