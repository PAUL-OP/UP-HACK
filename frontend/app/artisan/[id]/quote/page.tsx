"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { sendQuote, type Order } from "../../../../components/voice/artisanApi";
import { useLanguage, type MessageKey } from "../../../../components/voice/language";
import { ListenButton } from "../../../../components/voice/ListenButton";
import { MicButton, type Heard } from "../../../../components/voice/MicButton";
import { EMPTY_DRAFT, formatNumber, mergeDraft, whatToAsk, type Draft } from "../../../../components/voice/quote";
import { QuoteConfirm } from "../../../../components/voice/QuoteConfirm";
import { QuoteForm } from "../../../../components/voice/QuoteForm";
import { BackLink, Days, Loading, OrderName, Problem } from "../../../../components/voice/ScreenParts";
import { sendProblem, useOrder } from "../../../../components/voice/useOrder";

const QUESTION = {
  both: { ask: "sayBoth", example: "sayBothExample", speech: "speechHowTo" },
  price: { ask: "sayPrice", example: "sayPriceExample", speech: "speechSayPrice" },
  days: { ask: "sayDays", example: "sayDaysExample", speech: "speechSayDays" },
} as const;

/** Artisan screen 3: speak (or type) a quote, check it, tap हाँ. */
export default function ArtisanQuotePage() {
  const id = decodeURIComponent(useParams<{ id: string }>().id);
  const { order, problem, retry } = useOrder(id);
  const { t } = useLanguage();
  return (
    <>
      <BackLink href={`/artisan/${encodeURIComponent(id)}`} />
      {problem ? (
        <Problem message={problem} onRetry={retry} />
      ) : !order ? (
        <Loading />
      ) : order.status === "accepted" ? (
        <p className="rounded-2xl bg-ivory p-5 text-center text-xl">{t("alreadyAccepted")}</p>
      ) : (
        <>
          <p className="mb-2 text-lg font-semibold text-[var(--color-indigo-muted)]"><OrderName id={order.id} /></p>
          <QuoteSteps key={order.id} order={order} />
        </>
      )}
    </>
  );
}

function QuoteSteps({ order }: { order: Order }) {
  const { t } = useLanguage();
  const [way, setWay] = useState<"speak" | "type">("speak");
  const [step, setStep] = useState<"enter" | "confirm" | "sent">("enter");
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [transcript, setTranscript] = useState("");
  const [micBusy, setMicBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<MessageKey | null>(null);
  const alreadySending = useRef(false); // a fast double tap must send only once

  const visit = useRef(0); // goes up when the artisan leaves the screen

  // Next.js can keep this screen after the artisan leaves. Start fresh next time.
  useEffect(() => {
    return () => {
      visit.current += 1;
      setMicBusy(false);
      setWay("speak");
      setStep("enter");
      setDraft(EMPTY_DRAFT);
      setTranscript("");
      setProblem(null);
    };
  }, []);

  function onHeard(heard: Heard) {
    const next = mergeDraft(draft, heard);
    setTranscript(heard.transcript);
    if (next === draft) return; // nothing new was understood
    setDraft(next);
    if (next.price !== null && next.days !== null) setStep("confirm");
  }

  function onTyped(price: number, days: number) {
    setTranscript("");
    setDraft({ price, days });
    setStep("confirm");
  }

  function changeWay() {
    setTranscript("");
    // A full quote that was refused must not come back when speaking again.
    if (way === "type" && draft.price !== null && draft.days !== null) setDraft(EMPTY_DRAFT);
    setWay(way === "speak" ? "type" : "speak");
  }

  function onNo() {
    setProblem(null);
    setTranscript("");
    if (way === "speak") setDraft(EMPTY_DRAFT); // say it again from the start
    setStep("enter");
  }

  function onCorrect() {
    setProblem(null);
    setTranscript("");
    setWay("type"); // the form starts with the numbers on screen
    setStep("enter");
  }

  async function onYes() {
    if (alreadySending.current || draft.price === null || draft.days === null) return;
    const thisVisit = visit.current;
    alreadySending.current = true;
    setSending(true);
    setProblem(null);
    try {
      await sendQuote(order.id, draft.price, draft.days);
      if (visit.current === thisVisit) setStep("sent");
    } catch (error) {
      if (visit.current === thisVisit) setProblem(sendProblem(error));
    } finally {
      alreadySending.current = false;
      setSending(false);
    }
  }

  if (step === "sent") {
    return (
      <div role="status" className="flex flex-col gap-5 rounded-3xl bg-ivory p-6 text-center">
        <p aria-hidden="true" className="text-6xl">✅</p>
        <h1 className="text-3xl font-bold">{t("sentTitle")}</h1>
        <p className="text-2xl font-semibold">
          ₹{formatNumber(draft.price ?? 0)} · <Days days={draft.days ?? 0} />
        </p>
        <p className="text-xl">{t("sentNote")}</p>
        <Link
          href="/artisan"
          className="flex min-h-16 items-center justify-center rounded-2xl bg-[var(--color-terracotta-dark)] text-xl font-bold text-white"
        >
          {t("backToList")}
        </Link>
      </div>
    );
  }

  const heardLine = transcript && (
    <p className="text-center text-lg text-[var(--color-indigo-muted)]">
      {t("youSaid", { text: transcript })}
    </p>
  );

  if (step === "confirm" && draft.price !== null && draft.days !== null) {
    return (
      <div className="flex flex-col gap-5">
        {heardLine}
        <QuoteConfirm price={draft.price} days={draft.days} sending={sending} onYes={onYes} onNo={onNo} onCorrect={onCorrect} />
        {problem && (
          <p role="alert" className="text-center text-xl text-coral">{t(problem)}</p>
        )}
      </div>
    );
  }

  const ask = whatToAsk(draft);
  const question = QUESTION[ask];
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-bold">{t("quoteTitle")}</h1>

      {way === "speak" ? (
        <>
          <div className="text-center">
            {draft.price !== null && <p className="text-3xl font-bold">₹{formatNumber(draft.price)} ✓</p>}
            {draft.days !== null && (
              <p className="text-3xl font-bold"><Days days={draft.days} /> ✓</p>
            )}
            <p className="mt-2 text-2xl font-semibold">{t(question.ask)}</p>
            <p className="mt-1 text-xl text-[var(--color-indigo-muted)]">{t(question.example)}</p>
          </div>
          <MicButton ask={ask} onHeard={onHeard} onBusy={setMicBusy} />
          {heardLine}
          {/* Off while recording, or the microphone would hear our own example. */}
          <ListenButton
            disabled={micBusy}
            text={t(question.speech)}
          />
        </>
      ) : (
        <QuoteForm start={draft} onDone={onTyped} />
      )}

      <button
        type="button"
        onClick={changeWay}
        className="min-h-14 rounded-2xl border-2 border-[var(--color-indigo-muted)] bg-ivory text-xl font-semibold"
      >
        {way === "speak" ? `⌨️ ${t("typeInstead")}` : `🎤 ${t("speakInstead")}`}
      </button>
    </div>
  );
}
