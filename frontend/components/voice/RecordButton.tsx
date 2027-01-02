"use client";

import { LoaderCircle, Mic, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useLanguage, type MessageKey } from "./language";
import { stopSpeaking } from "./speech";

const MAX_SECONDS = 20; // Sarvam accepts up to 30 seconds
// Chrome and Android record WebM, iPhones record MP4.
const TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];

type Props = {
  /** Work out what was said. Returns what to tell the artisan if it was not clear. */
  onAudio: (audio: Blob, left: () => boolean) => Promise<MessageKey | null>;
  onBusy: (busy: boolean) => void; // true while the microphone is in use
  small?: "field" | "customer"; // next to a text field; on a customer page the text is smaller too
};

/** Tap to record, tap again to stop. */
export function RecordButton({ onAudio, onBusy, small }: Props) {
  const { t } = useLanguage();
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

    if (!navigator.onLine) {
      fail("micOffline"); // before speaking, not after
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
      const unclear = await onAudio(audio, left);
      if (left()) return;
      if (unclear) fail(unclear);
      else setState("idle");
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
  const customer = small === "customer";
  const waiting = state === "starting" || state === "working";
  const Icon = waiting ? LoaderCircle : state === "recording" ? Square : Mic;
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <button
        type="button"
        onClick={state === "recording" ? stopRecording : startRecording}
        disabled={waiting}
        className={`flex items-center justify-center rounded-full text-white shadow-heritage-lg ${small === "customer" ? "size-16 ring-4" : small ? "size-20 ring-8" : "size-36 ring-8"} ${
          state === "recording" ? "animate-pulse bg-coral ring-error-bg" : waiting ? "bg-[var(--color-indigo-muted)] ring-sand-wash" : "bg-[var(--color-terracotta-dark)] ring-terracotta-soft"
        }`}
        aria-label={t(label[state])}
      >
        <Icon aria-hidden="true" className={`${small === "customer" ? "size-7" : small ? "size-9" : "size-16"} ${waiting ? "animate-spin" : ""}`} />
      </button>
      <p aria-live="polite" className={`${customer ? "text-sm" : "text-xl"} font-semibold`}>{t(label[state])}</p>
      {state === "recording" && (
        <p className={`${customer ? "text-sm" : "text-lg"} text-[var(--color-indigo-muted)]`}>{t("secondsLeft", { seconds: secondsLeft })}</p>
      )}
      {problem && <p role="alert" className={`${customer ? "text-sm" : "text-lg"} text-coral`}>{t(problem)}</p>}
    </div>
  );
}
