"use client";

import { useEffect, useRef, useState } from "react";

import { sendRecording } from "./artisanApi";
import { useLanguage, type MessageKey } from "./language";
import type { Ask, Draft } from "./quote";
import { stopSpeaking } from "./speech";

const MAX_SECONDS = 20; // Sarvam accepts up to 30 seconds
// Chrome and Android record WebM, iPhones record MP4.
const TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];

const UNCLEAR: Record<Ask, MessageKey> = {
  both: "micUnclear",
  price: "micUnclearPrice",
  days: "micUnclearDays",
};

export type Heard = Draft & { transcript: string };

type Props = {
  ask: Ask; // what the screen is asking for right now
  onHeard: (heard: Heard) => void;
  onBusy: (busy: boolean) => void; // true while the microphone is in use
};

/** Tap to record, tap again to stop. Gives back the price and days it heard. */
export function MicButton({ ask, onHeard, onBusy }: Props) {
  const { language, t } = useLanguage();
  const [state, setState] = useState<"idle" | "starting" | "recording" | "working">("idle");
  const [secondsLeft, setSecondsLeft] = useState(MAX_SECONDS);
  const [problem, setProblem] = useState<MessageKey | null>(null);

  const recorder = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const visit = useRef(0); // goes up when the artisan leaves the screen

  useEffect(() => {
    return () => {
      visit.current += 1;
      stopRecording(); // turns the microphone off
      setState("idle"); // Next.js can keep this screen and show it again later
      setProblem(null);
    };
  }, []);

  useEffect(() => {
    onBusy(state !== "idle");
  }, [state, onBusy]);

  function stopRecording() {
    clearInterval(timer.current);
    if (recorder.current?.state === "recording") recorder.current.stop();
  }

  function fail(message: MessageKey) {
    setProblem(message);
    setState("idle");
  }

  async function startRecording() {
    stopSpeaking(); // do not record our own voice
    setProblem(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      fail("micNotSupported");
      return;
    }

    const thisVisit = visit.current;
    const left = () => visit.current !== thisVisit;
    setState("starting");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (error) {
      const blocked = error instanceof DOMException && error.name === "NotAllowedError";
      if (!left()) fail(blocked ? "micNotAllowed" : "micNotSupported");
      return;
    }
    const microphoneOff = () => stream.getTracks().forEach((track) => track.stop());
    if (left()) {
      microphoneOff();
      return;
    }

    try {
      const mimeType = TYPES.find((type) => MediaRecorder.isTypeSupported(type));
      const current = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      const parts: Blob[] = [];
      current.ondataavailable = (event) => parts.push(event.data);
      current.onstop = () => {
        clearInterval(timer.current);
        microphoneOff();
        if (!left()) understand(new Blob(parts, { type: current.mimeType }), left);
      };
      current.start();
      recorder.current = current;
    } catch {
      microphoneOff();
      fail("micNotSupported");
      return;
    }

    const endsAt = Date.now() + MAX_SECONDS * 1000;
    setSecondsLeft(MAX_SECONDS);
    setState("recording");
    timer.current = setInterval(() => {
      const seconds = Math.ceil((endsAt - Date.now()) / 1000);
      setSecondsLeft(Math.max(seconds, 0));
      if (seconds <= 0) stopRecording();
    }, 250);
  }

  async function understand(audio: Blob, left: () => boolean) {
    if (audio.size === 0) {
      fail("micNothingHeard");
      return;
    }
    setState("working");
    try {
      const heard = await sendRecording(audio, ask, language);
      if (left()) return;
      const answered = ask === "both" ? heard.price !== null || heard.days !== null : heard[ask] !== null;
      if (!answered) {
        fail(heard.transcript ? UNCLEAR[ask] : "micNothingHeard");
      } else {
        setState("idle");
      }
      onHeard(heard);
    } catch {
      if (!left()) fail("micFailed");
    }
  }

  const label: Record<typeof state, MessageKey> = {
    idle: "micStart",
    starting: "micStarting",
    recording: "micStop",
    working: "micWorking",
  };
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <button
        type="button"
        onClick={state === "recording" ? stopRecording : startRecording}
        disabled={state === "starting" || state === "working"}
        className={`flex size-36 items-center justify-center rounded-full text-6xl text-white shadow-lg disabled:opacity-60 ${
          state === "recording" ? "animate-pulse bg-coral" : "bg-[var(--color-terracotta-dark)]"
        }`}
        aria-label={t(label[state])}
      >
        <span aria-hidden="true">{state === "recording" ? "⏹" : "🎤"}</span>
      </button>
      <p aria-live="polite" className="text-xl font-semibold">{t(label[state])}</p>
      {state === "recording" && (
        <p className="text-lg text-[var(--color-indigo-muted)]">{t("secondsLeft", { seconds: secondsLeft })}</p>
      )}
      {problem && <p role="alert" className="text-lg text-coral">{t(problem)}</p>}
    </div>
  );
}
