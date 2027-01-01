"use client";

import { MARKET_ON } from "@/lib/market-on";
import { Eye, HandHeart, Package, Pencil } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";

import { reloadAccount, useAccount } from "../../../components/market/account";
import { change as send, saveShop, uploadPicture, type Craft, type Shop } from "../../../components/market/api";
import { Check, Form, MoveOffer, PicturesField, Saved, type Pictures } from "../../../components/market/editing";
import { CRAFT, ServerPicture, useAction, useMarket, useYears, Wrong as Refused, type Key } from "../../../components/market/parts";
import { NeedAccount } from "../../../components/market/SignIn";
import { useDraft } from "../../../components/voice/draft";
import { useLanguage } from "../../../components/voice/language";
import { readText, readYears } from "../../../components/voice/quote";
import { PhoneShopPage } from "../../../components/voice/PhoneShopPage";
import { BackLink, CARD, MAIN_BUTTON, OTHER_BUTTON, Picture } from "../../../components/voice/ScreenParts";
import { CRAFTS, readNote } from "../../../components/voice/shop";
import { Choices, SpokenField, TextField, Tick } from "../../../components/voice/ShopParts";
import { useProfile as usePhoneProfile } from "../../../components/voice/useProfile";
import { saveShop as savePhoneShop, useShop as usePhoneShop } from "../../../components/voice/useShop";

/** With accounts the shop is public. Without them it stays on this phone, as before. */
export default function ArtisanShopPage() {
  return MARKET_ON ? <AccountShopPage /> : <PhoneShopPage />;
}

/** The artisan's public shop: details, preview, publish. */
function AccountShopPage() {
  const { t } = useLanguage();
  const who = useAccount();
  return (
    <div className="flex flex-col gap-5">
      <div>
        <BackLink href="/artisan" />
        <h1 className="text-3xl font-bold">{t("menuShop")}</h1>
      </div>
      <NeedAccount role="artisan">{who.state === "in" && who.shop && <Editor key={who.id} shop={who.shop} />}</NeedAccount>
    </div>
  );
}

type Draft = Omit<Shop, "experience_years"> & { years: string; pictures: Pictures; fromPhone: boolean };
const toDraft = (shop: Shop): Draft => ({
  ...shop, years: String(shop.experience_years ?? ""), pictures: { kept: shop.photo_id ? [shop.photo_id] : [], added: [] }, fromPhone: false,
});

function wrongIn(draft: Draft): Key | null {
  if (!readText(draft.name)) return "badName";
  if (!readText(draft.place) || !readText(draft.district)) return "badPlace";
  if (readYears(draft.years) === null) return "badYears";
  if (readNote(draft.story) === null || readNote(draft.skills) === null) return "badText";
  return null;
}

function Editor({ shop }: { shop: Shop }) {
  const { t } = useMarket();
  const years = useYears();
  const phoneProfile = usePhoneProfile();
  const phoneShop = usePhoneShop();
  const [draft, setDraft] = useDraft<Draft | null>(`shop:${shop.id}`, null);
  const [checking, setChecking] = useState(false);
  const [micBusy, setMicBusy] = useState(false);
  const [bad, setBad] = useState<Key | null>(null);
  const [saved, setSaved] = useState(false);
  const [left, setLeft] = useState(false); // the old details stay on the phone
  const uploaded = useRef<{ photo: string; id: string } | null>(null); // not sent twice after an error
  const { busy, code, run } = useAction();

  // Always change the newest draft: a recording or a photo can finish after other changes.
  const change = (part: Partial<Draft>) => setDraft((now) => now && { ...now, ...part });
  function open(next: Draft) {
    setSaved(false);
    setBad(null);
    setChecking(false);
    setDraft(next);
  }
  function openFromPhone() {
    open({
      ...toDraft(shop),
      ...(phoneProfile && { name: phoneProfile.name, place: phoneProfile.place, years: String(phoneProfile.experience_years) }),
      ...(phoneShop && {
        craft: phoneShop.craft, story: phoneShop.story, custom: phoneShop.custom, workshop: phoneShop.workshop, apprentice: phoneShop.apprentice,
        ...(phoneShop.photo && { pictures: { kept: [], added: [phoneShop.photo] } }),
      }),
      fromPhone: true,
    });
  }
  function onNext() {
    if (!draft) return;
    const wrong = wrongIn(draft);
    setBad(wrong);
    setChecking(!wrong);
  }
  async function onYes() {
    if (!draft) return;
    const { years: typed, pictures, fromPhone, ...rest } = draft;
    const ok = await run(async () => {
      const photo = pictures.added[0];
      if (photo && uploaded.current?.photo !== photo) uploaded.current = { photo, id: await uploadPicture(photo) };
      const photo_id = photo ? uploaded.current!.id : (pictures.kept[0] ?? null);
      await saveShop({
        ...rest, photo_id, name: readText(draft.name)!, place: readText(draft.place)!, district: readText(draft.district)!,
        experience_years: readYears(typed), story: readNote(draft.story) ?? "", skills: readNote(draft.skills) ?? "",
      });
      if (shop.photo_id && shop.photo_id !== photo_id) await send("DELETE", `/images/${shop.photo_id}`).catch(() => {}); // the old photo
      await reloadAccount();
    });
    if (!ok) return;
    if (fromPhone) savePhoneShop(null);
    setDraft(null);
    setSaved(true);
  }

  if (draft && checking) {
    const photo = draft.pictures.added[0];
    const offers = [draft.custom && t("canCustomise"), draft.workshop && t("tabWorkshops"), draft.apprentice && t("takesApprentices")];
    return (
      <Check busy={busy} code={code} onYes={onYes} onNo={() => setChecking(false)}
        picture={photo ? <Picture src={photo} alt={draft.name} className="size-40 rounded-2xl" /> : draft.pictures.kept[0] && <ServerPicture id={draft.pictures.kept[0]} alt={draft.name} className="size-40 rounded-2xl" />}
        rows={[
          [t("yourName"), draft.name], [t("village"), draft.place], [t("district"), draft.district], [t("experience"), years(readYears(draft.years))],
          [t("craft"), t(CRAFT[draft.craft])], [t("story"), draft.story], [t("skills"), draft.skills], [t("offers"), offers.filter(Boolean).join("\n")],
        ]} />
    );
  }
  if (draft) {
    return (
      <Form busy={micBusy} onNext={onNext} onCancel={() => setDraft(null)}>
        <PicturesField max={1} value={draft.pictures} onChange={(update) => setDraft((now) => now && { ...now, pictures: update(now.pictures) })} />
        <TextField name="name" label={t("yourName")} value={draft.name} onChange={(name) => change({ name })} />
        <TextField name="place" label={t("village")} value={draft.place} onChange={(place) => change({ place })} />
        <TextField name="district" label={t("district")} value={draft.district} onChange={(district) => change({ district })} />
        <TextField numeric name="years" label={t("experience")} value={draft.years} onChange={(value) => change({ years: value })} />
        <Choices<Craft> name="craft" title={t("craft")} value={draft.craft} onChange={(craft) => change({ craft })} options={CRAFTS.map((value) => ({ value, label: t(CRAFT[value]) }))} />
        <SpokenField name="story" label={t("story")} hint={t("storyHint")} value={draft.story} onChange={(story) => change({ story })} onBusy={setMicBusy} />
        <TextField optional name="skills" label={t("skills")} value={draft.skills} onChange={(skills) => change({ skills })} />
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-xl font-semibold">{t("offers")}</legend>
          <Tick name="custom" label={t("canCustomise")} checked={draft.custom} onChange={(custom) => change({ custom })} />
          <Tick name="workshop" label={t("tabWorkshops")} checked={draft.workshop} onChange={(workshop) => change({ workshop })} />
          <Tick name="apprentice" label={t("takesApprentices")} checked={draft.apprentice} onChange={(apprentice) => change({ apprentice })} />
        </fieldset>
        <p className="text-base text-[var(--color-indigo-muted)]">{t("publicNote")}</p>
        {bad && <p role="alert" className="text-lg font-semibold text-coral">{t(bad)}</p>}
      </Form>
    );
  }
  const complete = shop.place && shop.district && shop.experience_years !== null;
  return (
    <>
      {saved && <Saved />}
      <Refused code={code} />
      {!left && phoneShop && <MoveOffer text={t("moveShop")} busy={false} code={null} onMove={openFromPhone} onLeave={() => setLeft(true)} />}
      <section className={`flex flex-col gap-4 p-5 sm:flex-row ${CARD}`}>
        <ServerPicture id={shop.photo_id} alt={shop.name} className="size-32 shrink-0 rounded-2xl" />
        <div className="min-w-0 flex-1">
          <p className="text-2xl font-bold break-words">{shop.name}</p>
          {complete && <p className="text-lg break-words">{shop.place}, {shop.district}</p>}
          {complete && <p className="text-lg">{t(CRAFT[shop.craft])} · {years(shop.experience_years)}</p>}
          <p className={`mt-2 inline-block rounded-full px-3 py-1 text-base font-semibold ${shop.published ? "bg-forest text-white" : "bg-marigold"}`}>{t(shop.published ? "shopPublic" : "shopHidden")}</p>
          {shop.story && <p className="mt-3 text-lg break-words">{shop.story}</p>}
        </div>
      </section>
      {complete ? (
        <button type="button" disabled={busy} onClick={() => run(async () => {
          await saveShop({ ...shop, published: !shop.published });
          await reloadAccount();
        })} className={shop.published ? OTHER_BUTTON : MAIN_BUTTON}>{t(shop.published ? "unpublish" : "publish")}</button>
      ) : <p className="text-lg">{t("shopIncomplete")}</p>}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button type="button" onClick={() => open(toDraft(shop))} className={complete ? OTHER_BUTTON : MAIN_BUTTON}><Pencil aria-hidden="true" className="size-5" />{t("editShop")}</button>
        <Link href={`/market/artisans/${shop.id}`} className={OTHER_BUTTON}><Eye aria-hidden="true" className="size-5" />{t("seeAsCustomer")}</Link>
        <Link href="/artisan/products" className={OTHER_BUTTON}><Package aria-hidden="true" className="size-5" />{t("tabProducts")}</Link>
        <Link href="/artisan/workshops" className={OTHER_BUTTON}><HandHeart aria-hidden="true" className="size-5" />{t("tabWorkshops")}</Link>
      </div>
    </>
  );
}
