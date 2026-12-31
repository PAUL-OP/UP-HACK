"use client";

import { ImagePlus, Trash2 } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";

import { useLanguage } from "../voice/language";
import { CARD, MAIN_BUTTON, OTHER_BUTTON, Picture } from "../voice/ScreenParts";
import { YesNo } from "../voice/ShopParts";
import { readPhoto } from "../voice/useShop";
import { ServerPicture, useMarket, Wrong } from "./parts";

/** Pieces of the artisan's forms: shop, products and workshops. */

export function Form({ busy, onNext, onCancel, children }: { busy: boolean; onNext: () => void; onCancel: () => void; children: ReactNode }) {
  const { t } = useLanguage();
  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!busy) onNext();
  }
  return (
    <form onSubmit={onSubmit} noValidate className={`mx-auto flex w-full max-w-2xl flex-col gap-7 p-5 ${CARD}`}>
      {children}
      <button type="submit" disabled={busy} className={MAIN_BUTTON}>{t("typeNext")}</button>
      <button type="button" onClick={onCancel} className={OTHER_BUTTON}>{t("cancel")}</button>
    </form>
  );
}

/** Everything once more before it is saved. */
export function Check({ rows, picture, busy, code, onYes, onNo }: {
  rows: [string, string][]; picture?: ReactNode; busy: boolean; code: string | null; onYes: () => void; onNo: () => void;
}) {
  const { t } = useLanguage();
  const { t: m } = useMarket();
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5">
      <h2 className="text-center text-2xl font-bold">{t("confirmTitle")}</h2>
      <div className={`flex flex-col gap-3 p-5 ${CARD}`}>
        {picture}
        <dl className="flex flex-col gap-2 text-lg">
          {rows.filter(([, value]) => value).map(([label, value]) => (
            <div key={label}><dt className="text-base text-[var(--color-indigo-muted)]">{label}</dt><dd className="font-semibold break-words whitespace-pre-line">{value}</dd></div>
          ))}
        </dl>
      </div>
      <Wrong code={code} />
      {busy ? <p role="status" className="text-center text-xl font-semibold">{m("sending")}</p> : <YesNo onYes={onYes} onNo={onNo} />}
    </div>
  );
}

export const MAX_PICTURES = 4;
export type Pictures = { kept: string[]; added: string[] }; // ids on the server, and new photos

export function PicturesField({ value, max = MAX_PICTURES, onChange }: { value: Pictures; max?: number; onChange: (change: (old: Pictures) => Pictures) => void }) {
  const { t } = useLanguage();
  const { t: m } = useMarket();
  const [failed, setFailed] = useState(false);
  const count = value.kept.length + value.added.length;
  async function onFiles(input: HTMLInputElement) {
    const files = [...(input.files ?? [])];
    input.value = ""; // the same photo can be chosen again
    setFailed(false);
    for (const file of files) {
      try {
        const photo = await readPhoto(file);
        onChange((old) => {
          if (max === 1) return { kept: [], added: [photo] };
          return old.kept.length + old.added.length < max ? { ...old, added: [...old.added, photo] } : old;
        });
      } catch {
        setFailed(true);
      }
    }
  }
  const remove = (picture: string) =>
    onChange((old) => ({ kept: old.kept.filter((one) => one !== picture), added: old.added.filter((one) => one !== picture) }));
  return (
    <div>
      <p className="text-xl font-semibold">{t("photo")} <span className="text-base font-normal text-[var(--color-indigo-muted)]">({t("optional")})</span></p>
      {count > 0 && (
        <ul className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {[...value.kept, ...value.added].map((picture, index) => (
            <li key={picture} className="relative">
              {index < value.kept.length
                ? <ServerPicture id={picture} alt={t("photo")} className="aspect-square w-full rounded-2xl" />
                : <Picture src={picture} alt={t("photo")} className="aspect-square w-full rounded-2xl" />}
              <button type="button" onClick={() => remove(picture)} aria-label={m("removePhoto", { number: index + 1 })} className="absolute top-1 right-1 flex size-11 items-center justify-center rounded-full bg-ivory shadow">
                <Trash2 aria-hidden="true" className="size-5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {(max === 1 || count < max) && (
        <label className={`mt-2 cursor-pointer focus-within:ring-2 focus-within:ring-indigo ${OTHER_BUTTON}`}>
          <ImagePlus aria-hidden="true" className="size-6" />
          {t("photoAdd")}
          <input type="file" multiple={max > 1} accept="image/jpeg,image/png,image/webp" onChange={(event) => onFiles(event.target)} className="sr-only" />
        </label>
      )}
      {failed && <p role="alert" className="mt-2 text-lg text-coral">{t("photoFailed")}</p>}
    </div>
  );
}

/** Old details from this phone. They go into the account only after a yes, and only then. */
export function MoveOffer({ text, busy, code, onMove, onLeave }: { text: string; busy: boolean; code: string | null; onMove: () => void; onLeave: () => void }) {
  const { t } = useMarket();
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-marigold-dark bg-marigold-soft p-4">
      <p className="text-lg">{text}</p>
      <Wrong code={code} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button type="button" disabled={busy} onClick={onMove} className={MAIN_BUTTON}>{t(busy ? "sending" : "moveYes")}</button>
        <button type="button" disabled={busy} onClick={onLeave} className={OTHER_BUTTON}>{t("moveNo")}</button>
      </div>
    </div>
  );
}

export function Saved() {
  const { t } = useMarket();
  return <p role="status" className="rounded-2xl bg-forest p-3 text-center text-lg font-semibold text-white">{t("saved")}</p>;
}
