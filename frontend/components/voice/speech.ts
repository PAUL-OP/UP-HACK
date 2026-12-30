// Reads text aloud. First choice: Sarvam, through our backend.
// If that fails: the phone's own voice. If that fails too: throw, and the
// button tells the artisan to read the text on screen.

import { speakText, USE_MOCKS } from "./artisanApi";
import type { Language } from "./language";

const VOICE_START_TIMEOUT_MS = 4_000;
// A few samples of silence. See unlockSound().
const SILENCE =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQQAAAAAAAAA";

let player: HTMLAudioElement | null = null;
let stopCurrent: (() => void) | null = null;

/** Stop whatever is being read. Safe to call at any time. */
export function stopSpeaking() {
  stopCurrent?.();
  stopCurrent = null;
}

/**
 * Phones only allow sound that starts during a tap. Our audio arrives a moment
 * after the tap, so we play silence right away on the same player.
 */
function unlockSound(): HTMLAudioElement {
  player ??= new Audio();
  player.src = SILENCE;
  player.play().catch(() => {});
  // The same for the phone's own voice, in case we need it later.
  window.speechSynthesis?.speak(new SpeechSynthesisUtterance(""));
  return player;
}

/** Resolves when the reading ends or is stopped. Call it directly from a tap. */
export function speak(text: string, language: Language, onStart: () => void): Promise<void> {
  stopSpeaking();
  const audio = unlockSound();

  return new Promise((resolve, reject) => {
    let stopped = false;
    let cleanUp = () => {};
    const finish = () => {
      stopped = true;
      cleanUp();
      resolve();
    };
    stopCurrent = finish;

    const start = async () => {
      if (!USE_MOCKS) {
        try {
          const blob = await speakText(text, language);
          if (stopped) return;
          const url = URL.createObjectURL(blob);
          cleanUp = () => {
            audio.onended = audio.onerror = null;
            audio.pause();
            URL.revokeObjectURL(url);
          };
          await playFile(audio, url, onStart);
          return;
        } catch {
          cleanUp();
          cleanUp = () => {};
        }
      }
      if (stopped) return;
      cleanUp = () => window.speechSynthesis?.cancel();
      await playPhoneVoice(text, language, onStart, () => stopped);
    };

    start().then(
      () => {
        if (!stopped) finish();
      },
      (error) => {
        if (stopped) return;
        stopped = true;
        cleanUp();
        reject(error);
      },
    );
  });
}

function playFile(audio: HTMLAudioElement, url: string, onStart: () => void): Promise<void> {
  return new Promise((resolve, reject) => {
    audio.onended = () => resolve();
    audio.onerror = () => reject(new Error("audio could not be played"));
    audio.src = url;
    audio.play().then(onStart, reject);
  });
}

async function playPhoneVoice(
  text: string,
  language: Language,
  onStart: () => void,
  isStopped: () => boolean,
): Promise<void> {
  const synth = window.speechSynthesis;
  if (!synth) throw new Error("no phone voice");

  const voices = await loadVoices(synth);
  if (isStopped()) return;
  const voice = voices.find((v) => v.lang.toLowerCase().startsWith(language));
  // An English voice cannot read Hindi, so do not pretend that it can.
  if (voices.length > 0 && !voice) throw new Error("no voice for this language");

  return new Promise((resolve, reject) => {
    const speech = new SpeechSynthesisUtterance(text);
    speech.lang = language === "hi" ? "hi-IN" : "en-IN";
    if (voice) speech.voice = voice;
    speech.rate = 0.9;
    const timer = setTimeout(() => reject(new Error("phone voice did not start")), VOICE_START_TIMEOUT_MS);
    speech.onstart = () => {
      clearTimeout(timer);
      onStart();
    };
    speech.onend = () => {
      clearTimeout(timer);
      resolve();
    };
    speech.onerror = () => {
      clearTimeout(timer);
      reject(new Error("phone voice failed"));
    };
    synth.cancel();
    synth.speak(speech);
  });
}

/** Some browsers fill the voice list a moment after the page opens. */
function loadVoices(synth: SpeechSynthesis): Promise<SpeechSynthesisVoice[]> {
  const voices = synth.getVoices();
  if (voices.length > 0) return Promise.resolve(voices);
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      synth.removeEventListener("voiceschanged", done);
      resolve(synth.getVoices());
    };
    const timer = setTimeout(done, 1_000);
    synth.addEventListener("voiceschanged", done);
  });
}
