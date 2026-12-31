"use client";

import { sendRecording } from "./artisanApi";
import { useLanguage, type MessageKey } from "./language";
import type { Ask, Draft } from "./quote";
import { RecordButton } from "./RecordButton";

const UNCLEAR: Record<Ask, MessageKey> = {
  both: "micUnclear",
  price: "micUnclearPrice",
  days: "micUnclearDays",
};

export type Heard = Draft & { transcript: string };

type Props = {
  ask: Ask; // what the screen is asking for right now
  onHeard: (heard: Heard) => void;
  onBusy: (busy: boolean) => void;
};

/** Records a quote and gives back the price and days it heard. */
export function MicButton({ ask, onHeard, onBusy }: Props) {
  const { language } = useLanguage();

  async function onAudio(audio: Blob, left: () => boolean): Promise<MessageKey | null> {
    const heard = await sendRecording(audio, ask, language);
    if (left()) return null;
    onHeard(heard);
    const answered = ask === "both" ? heard.price !== null || heard.days !== null : heard[ask] !== null;
    if (answered) return null;
    return heard.transcript ? UNCLEAR[ask] : "micNothingHeard";
  }

  return <RecordButton onAudio={onAudio} onBusy={onBusy} />;
}
