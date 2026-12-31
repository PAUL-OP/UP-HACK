"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

import { sendAnswer, type ProfileQuestion } from "../../../components/voice/artisanApi";
import { ArtisanIntro } from "../../../components/voice/ArtisanIntro";
import { useLanguage, type MessageKey } from "../../../components/voice/language";
import { ListenButton } from "../../../components/voice/ListenButton";
import { readText, readYears, type Profile } from "../../../components/voice/quote";
import { RecordButton } from "../../../components/voice/RecordButton";
import { BackLink, CARD, Loading, MAIN_BUTTON, OTHER_BUTTON } from "../../../components/voice/ScreenParts";
import { reloadAccount, signOut, useAccount, useArtisanProfile } from "../../../components/market/account";
import { saveShop } from "../../../components/market/api";
import { useAction, useMarket, Wrong } from "../../../components/market/parts";
import { clearProfile, saveProfile } from "../../../components/voice/useProfile";

/** The artisan's details: spoken or typed, and checked. In the account, or without one in this browser. */
export default function ArtisanProfilePage() {
  const profile = useArtisanProfile();
  const who = useAccount();
  const shop = who.state === "in" ? who.shop : null;
  const { busy, code, run } = useAction();
  const router = useRouter();
  const orderId = useSearchParams().get("order"); // came here from this order's quote
  const [editing, setEditing] = useState(false);

  // Next.js can keep this screen after the artisan leaves. Start fresh next time.
  useEffect(() => () => setEditing(false), []);

  const quoteScreen = orderId && `/artisan/${encodeURIComponent(orderId)}/quote`;

  async function onSaved(next: Profile) {
    if (busy) return;
    if (shop) {
      if (!(await run(async () => {
        await saveShop({ ...shop, ...next });
        await reloadAccount();
      }))) return;
    } else {
      saveProfile(next);
    }
    setEditing(false);
    if (quoteScreen) router.replace(quoteScreen);
  }

  return (
    <>
      <BackLink href={orderId ? `/artisan/${encodeURIComponent(orderId)}` : "/artisan"} />
      <Wrong code={code} />
      {profile === undefined ? (
        <Loading />
      ) : profile && !editing && !(shop && shop.experience_years === null) ? (
        <SavedProfile account={shop !== null} profile={profile} onEdit={() => setEditing(true)} />
      ) : (
        <ProfileSteps account={shop !== null} start={profile} onSaved={onSaved} />
      )}
    </>
  );
}

function SavedProfile({ account, profile, onEdit }: { account: boolean; profile: Profile; onEdit: () => void }) {
  const { t } = useLanguage();
  const { t: market } = useMarket();
  const [clearing, setClearing] = useState(false);
  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-3xl font-bold">{t("menuProfile")}</h1>
      <p className="text-lg">{t("profileSeen")}</p>
      <ArtisanIntro artisan={profile} />
      <p className="text-lg text-[var(--color-indigo-muted)]">{account ? market("profileInAccount") : t("profileNote")}</p>
      {clearing ? (
        <div role="alert" className="rounded-2xl border-2 border-coral bg-ivory p-4 text-center">
          <p className="text-xl font-semibold">{t("profileClearAsk")}</p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <button type="button" onClick={clearProfile} className="min-h-14 rounded-2xl bg-coral text-xl font-bold text-white">
              {t("yes")}
            </button>
            <button type="button" onClick={() => setClearing(false)} className={OTHER_BUTTON}>{t("no")}</button>
          </div>
        </div>
      ) : (
        <>
          <button type="button" onClick={onEdit} className={MAIN_BUTTON}>
            <Pencil aria-hidden="true" className="size-6" />
            {t("profileEdit")}
          </button>
          {account ? (
            <button type="button" onClick={signOut} className={OTHER_BUTTON}>{market("signOut")}</button>
          ) : (
            <button type="button" onClick={() => setClearing(true)} className={OTHER_BUTTON}>
              <Trash2 aria-hidden="true" className="size-5" />
              {t("profileClear")}
            </button>
          )}
        </>
      )}
    </div>
  );
}

const STEPS: ProfileQuestion[] = ["name", "place", "years"];
const TEXT = {
  name: { ask: "askName", example: "askNameExample", unclear: "unclearName", invalid: "invalidName" },
  place: { ask: "askPlace", example: "askPlaceExample", unclear: "unclearPlace", invalid: "invalidPlace" },
  years: { ask: "askYears", example: "askYearsExample", unclear: "unclearYears", invalid: "invalidYears" },
} as const satisfies Record<ProfileQuestion, Record<string, MessageKey>>;

type Answers = Record<ProfileQuestion, string>;

/** One question at a time, then everything together to check. */
function ProfileSteps({ account, start, onSaved }: { account: boolean; start: Profile | null; onSaved: (profile: Profile) => void }) {
  const { t } = useLanguage();
  const { t: market } = useMarket();
  const [answers, setAnswers] = useState<Answers>({
    name: start?.name ?? "",
    place: start?.place ?? "",
    years: start ? String(start.experience_years) : "",
  });
  const [step, setStep] = useState(0);

  const name = readText(answers.name);
  const place = readText(answers.place);
  const years = readYears(answers.years);

  if (step === STEPS.length && name !== null && place !== null && years !== null) {
    const yearsText = t(years === 1 ? "oneYear" : "yearsValue", { years });
    return (
      <div className="flex flex-col gap-5">
        <h1 className="text-center text-2xl font-bold">{t("confirmTitle")}</h1>
        <dl className="rounded-3xl border-2 border-[var(--color-terracotta-dark)] bg-ivory p-5 text-center">
          <Answer label={t("labelName")}>{name}</Answer>
          <Answer label={t("labelPlace")}>{place}</Answer>
          <Answer label={t("labelYears")}>{yearsText}</Answer>
        </dl>
        <ListenButton text={t("speechProfile", { name, place, years: yearsText })} />
        <div className="grid grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => onSaved({ name, place, experience_years: years })}
            className="min-h-20 rounded-2xl bg-forest text-3xl font-bold text-white"
          >
            {t("yes")}
          </button>
          <button type="button" onClick={() => setStep(0)} className="min-h-20 rounded-2xl bg-coral text-3xl font-bold text-white">
            {t("no")}
          </button>
        </div>
        <p className="text-center text-lg text-[var(--color-indigo-muted)]">{account ? market("profileInAccount") : t("profileNote")}</p>
      </div>
    );
  }

  const ask = STEPS[Math.min(step, STEPS.length - 1)];
  return (
    <Question
      key={ask}
      ask={ask}
      number={step + 1}
      value={answers[ask]}
      valid={{ name, place, years }[ask] !== null}
      onChange={(text) => setAnswers((all) => ({ ...all, [ask]: text }))}
      onNext={() => setStep(step + 1)}
      onBack={step > 0 ? () => setStep(step - 1) : undefined}
    />
  );
}

function Answer({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-4 last:mb-0">
      <dt className="text-lg text-[var(--color-indigo-muted)]">{label}</dt>
      <dd className="text-3xl leading-tight font-extrabold break-words">{children}</dd>
    </div>
  );
}

type QuestionProps = {
  ask: ProfileQuestion;
  number: number;
  value: string;
  valid: boolean;
  onChange: (text: string) => void;
  onNext: () => void;
  onBack?: () => void;
};

function Question({ ask, number, value, valid, onChange, onNext, onBack }: QuestionProps) {
  const { language, t } = useLanguage();
  const [micBusy, setMicBusy] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [checked, setChecked] = useState(false);
  const text = TEXT[ask];

  async function onAudio(audio: Blob, left: () => boolean): Promise<MessageKey | null> {
    const heard = await sendAnswer(audio, ask, language);
    if (left()) return null;
    setTranscript(heard.transcript);
    if (heard.text === null) return heard.transcript ? text.unclear : "micNothingHeard";
    onChange(heard.text);
    return null;
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    setChecked(true);
    if (valid && !micBusy) onNext();
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <div>
        <p className="text-lg text-[var(--color-indigo-muted)]">{t("stepOf", { number, total: STEPS.length })}</p>
        <div aria-hidden="true" className="mt-2 grid grid-cols-3 gap-2">
          {STEPS.map((step, index) => (
            <span key={step} className={`h-2 rounded-full ${index < number ? "bg-[var(--color-terracotta-dark)]" : "bg-sand-border"}`} />
          ))}
        </div>
      </div>
      <div className={`p-5 text-center ${CARD}`}>
        <h1 className="text-3xl font-bold">{t(text.ask)}</h1>
        <p className="mt-1 text-xl text-[var(--color-indigo-muted)]">{t(text.example)}</p>
      </div>
      <RecordButton onAudio={onAudio} onBusy={setMicBusy} />
      {transcript && (
        <p className="text-center text-lg text-[var(--color-indigo-muted)]">{t("youSaid", { text: transcript })}</p>
      )}
      <label className="text-xl font-semibold">
        {t("typeOrCorrect")}
        <input
          name={ask}
          inputMode={ask === "years" ? "numeric" : "text"}
          autoComplete="off"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="mt-2 w-full rounded-2xl border-2 border-[var(--color-indigo-muted)] bg-ivory px-4 py-3 text-2xl font-bold"
        />
      </label>
      {checked && !valid && <p role="alert" className="text-lg text-coral">{t(text.invalid)}</p>}
      <button type="submit" disabled={micBusy} className={MAIN_BUTTON}>{t("typeNext")}</button>
      {/* Off while recording, or the microphone would hear our own question. */}
      <ListenButton disabled={micBusy} text={`${t(text.ask)} ${t(text.example)}`} />
      {onBack && <button type="button" onClick={onBack} className={OTHER_BUTTON}>{t("previousQuestion")}</button>}
    </form>
  );
}
