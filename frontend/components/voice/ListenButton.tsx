"use client";

import { LoaderCircle, Square, Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useLanguage } from "./language";
import { speak, stopSpeaking } from "./speech";

type State = "idle" | "loading" | "playing" | "failed";

/** Reads the text aloud. The same words should also be visible on screen. */
export function ListenButton({ text, disabled = false }: { text: string; disabled?: boolean }) {
  const { language, t } = useLanguage();
  const [state, setState] = useState<State>("idle");
  const run = useRef(0); // ignores results from an older tap

  // Stop when the text or language changes, and when leaving the screen.
  useEffect(() => {
    setState("idle");
    return () => {
      if (run.current > 0) stopSpeaking();
      run.current += 1;
    };
  }, [text, language]);

  async function onTap() {
    if (state === "loading" || state === "playing") {
      stopSpeaking();
      return;
    }
    const mine = ++run.current;
    const update = (next: State) => {
      if (run.current === mine) setState(next);
    };
    update("loading");
    try {
      await speak(text, language, () => update("playing"));
      update("idle");
    } catch {
      update("failed");
    }
  }

  const busy = state === "loading" || state === "playing";
  const label = state === "loading" ? "listenLoading" : state === "playing" ? "listenStop" : "listen";
  const Icon = state === "loading" ? LoaderCircle : state === "playing" ? Square : Volume2;
  return (
    <div>
      <button
        type="button"
        onClick={onTap}
        disabled={disabled}
        className={`flex min-h-14 w-full items-center justify-center gap-3 rounded-2xl border-2 border-[var(--color-terracotta-dark)] px-4 text-xl font-semibold disabled:opacity-40 ${
          busy ? "bg-[var(--color-terracotta-dark)] text-white" : "bg-ivory text-[var(--color-terracotta-dark)]"
        }`}
      >
        <Icon aria-hidden="true" className={`size-6 ${state === "loading" ? "animate-spin" : ""}`} />
        {t(label)}
      </button>
      {state === "failed" && (
        <p role="alert" className="mt-2 text-base text-coral">{t("listenFailed")}</p>
      )}
    </div>
  );
}
