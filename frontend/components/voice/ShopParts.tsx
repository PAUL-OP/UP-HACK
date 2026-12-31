"use client";

import { ImagePlus, Trash2 } from "lucide-react";
import { useState } from "react";

import { useIsArtisanSide, useLook } from "../market/look";
import { sendAnswer } from "./artisanApi";
import { useLanguage, type MessageKey } from "./language";
import { RecordButton } from "./RecordButton";
import { OTHER_BUTTON, Picture } from "./ScreenParts";
import { readNote } from "./shop";
import { readPhoto } from "./useShop";

/** Pieces of the artisan's forms. */

const INPUT = "mt-2 w-full rounded-2xl border-2 border-[var(--color-indigo-muted)] bg-ivory px-4 py-3 text-xl";

export function Wrong({ what }: { what: MessageKey }) {
  const { t } = useLanguage();
  return <p role="alert" className="mt-2 text-lg text-coral">{t(what)}</p>;
}

export function TextField({ name, label, value, onChange, optional, numeric }: {
  name: string; label: string; value: string; onChange: (text: string) => void; optional?: boolean; numeric?: boolean;
}) {
  const { t } = useLanguage();
  return (
    <label className="block text-xl font-semibold">
      {label} {optional && <span className="text-base font-normal text-[var(--color-indigo-muted)]">({t("optional")})</span>}
      <input
        name={name}
        inputMode={numeric ? "numeric" : "text"}
        autoComplete="off"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={INPUT}
      />
    </label>
  );
}

/** A longer text, spoken or typed. Speaking again replaces it. */
export function SpokenField({ name, label, hint, value, needed, onChange, onBusy }: {
  needed?: boolean; name: string; label: string; hint: string; value: string; onChange: (text: string) => void; onBusy: (busy: boolean) => void;
}) {
  const { language, t } = useLanguage();
  const l = useLook();
  const artisan = useIsArtisanSide(); // customer pages have smaller text
  async function onAudio(audio: Blob, left: () => boolean): Promise<MessageKey | null> {
    const heard = await sendAnswer(audio, "story", language);
    if (left()) return null;
    if (heard.text === null) return heard.transcript ? "unclearStory" : "micNothingHeard";
    onChange(heard.text);
    return null;
  }
  return (
    <div>
      <label className={artisan ? "block text-xl font-semibold" : "block text-sm font-semibold"}>
        {label} {!needed && <span className={`${l.small} font-normal text-[var(--color-indigo-muted)]`}>({t("optional")})</span>}
        <span className={`block ${l.text} font-normal text-[var(--color-indigo-muted)]`}>{hint}</span>
        <textarea name={name} rows={4} value={value} onChange={(event) => onChange(event.target.value)} className={artisan ? INPUT : `mt-1.5 ${l.area}`} />
      </label>
      {readNote(value) === null && <Wrong what="invalidText" />}
      <div className="mt-5"><RecordButton small={artisan ? "field" : "customer"} onAudio={onAudio} onBusy={onBusy} /></div>
    </div>
  );
}

export function Choices<T extends string>({ name, title, options, value, onChange }: {
  name: string; title: string; options: { value: T; label: string }[]; value: T; onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend className="text-xl font-semibold">{title}</legend>
      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {options.map((option) => (
          <label key={option.value} className="flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border-2 border-sand-line bg-ivory px-4 text-lg has-checked:border-[var(--color-terracotta-dark)] has-checked:bg-terracotta-soft has-checked:font-semibold">
            <input type="radio" name={name} checked={value === option.value} onChange={() => onChange(option.value)} className="size-5 shrink-0 accent-[var(--color-terracotta-dark)]" />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Tick({ name, label, checked, onChange }: { name: string; label: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border-2 border-sand-line bg-ivory px-4 py-2 text-lg has-checked:border-[var(--color-terracotta-dark)] has-checked:bg-terracotta-soft">
      <input type="checkbox" name={name} checked={checked} onChange={(event) => onChange(event.target.checked)} className="size-6 shrink-0 accent-[var(--color-terracotta-dark)]" />
      {label}
    </label>
  );
}

export function PhotoField({ value, onChange }: { value: string | null; onChange: (photo: string | null) => void }) {
  const { t } = useLanguage();
  const [failed, setFailed] = useState(false);
  async function onFile(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = ""; // the same photo can be chosen again
    if (!file) return;
    try {
      onChange(await readPhoto(file));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }
  return (
    <div>
      <p className="text-xl font-semibold">
        {t("photo")} <span className="text-base font-normal text-[var(--color-indigo-muted)]">({t("optional")})</span>
      </p>
      {value && <Picture src={value} alt={t("photo")} className="mt-2 h-44 w-44 rounded-2xl" />}
      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label className={`cursor-pointer focus-within:ring-2 focus-within:ring-indigo ${OTHER_BUTTON}`}>
          <ImagePlus aria-hidden="true" className="size-6" />
          {t("photoAdd")}
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => onFile(event.target)} className="sr-only" />
        </label>
        {value && (
          <button type="button" onClick={() => onChange(null)} className={OTHER_BUTTON}>
            <Trash2 aria-hidden="true" className="size-5" />
            {t("photoRemove")}
          </button>
        )}
      </div>
      {failed && <Wrong what="photoFailed" />}
    </div>
  );
}

/** "Is this right?" before anything is saved or removed. */
export function YesNo({ onYes, onNo }: { onYes: () => void; onNo: () => void }) {
  const { t } = useLanguage();
  return (
    <div className="grid grid-cols-2 gap-4">
      <button type="button" onClick={onYes} className="min-h-16 rounded-2xl bg-forest text-2xl font-bold text-white">{t("yes")}</button>
      <button type="button" onClick={onNo} className="min-h-16 rounded-2xl bg-coral text-2xl font-bold text-white">{t("no")}</button>
    </div>
  );
}
