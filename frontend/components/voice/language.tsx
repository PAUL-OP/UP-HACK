"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import en from "../../messages/en.json";
import hi from "../../messages/hi.json";
import { fill } from "./quote";
import { storedValue } from "./stored";

// One language for the whole site. No provider is needed: any client component
// can call useText("status") and gets the text of that part of messages/*.json.

export type Language = "hi" | "en";
type Messages = typeof hi;
export type Section = keyof Messages;
export type KeyOf<S extends Section> = keyof Messages[S] & string;
export type MessageKey = KeyOf<"artisan">;
type Values = Record<string, string | number>;

const MESSAGES: Record<Language, Messages> = { hi, en }; // a missing text is a type error
const choice = storedValue<Language>("kalasetu-language", (raw) => (raw === "hi" || raw === "en" ? raw : null));

export function setLanguage(language: Language) {
  choice.set(language, language);
}

/** One message in the given language, for code that is not a component. */
export function messageIn(language: Language, key: MessageKey): string {
  return MESSAGES[language].artisan[key];
}

/** Until someone chooses, artisan pages are in Hindi and customer pages in English. */
function useCurrentLanguage(): Language {
  const start = usePathname()?.startsWith("/artisan") ? "hi" : "en";
  return choice.use() ?? start;
}

/** const { t } = useText("status");  t("title")  t("daysValue", { days: 20 }) */
export function useText<S extends Section>(section: S) {
  const language = useCurrentLanguage();
  const messages = MESSAGES[language][section] as Record<string, string>;
  return {
    language,
    setLanguage,
    t: (key: KeyOf<S>, values?: Values) => fill(messages[key], values),
  };
}

/** The same for the artisan screens. */
export function useLanguage() {
  return useText("artisan");
}

/** "Dark brown 2" -> "गहरा भूरा 2". The backend names colours in English. */
export function useColourName() {
  const { language } = useText("common");
  const words = MESSAGES[language].colourWords as Record<string, string>;
  return (name: string) =>
    language === "en" ? name : name.split(" ").map((word) => words[word.toLowerCase()] ?? word).join(" ");
}

const CHOICES = [
  { language: "en", short: "englishShort", name: "english" },
  { language: "hi", short: "hindi", name: "hindi" },
] as const;

/** EN | हिन्दी. Put it once in the header of every page. */
export function LanguageButton({ className = "" }: { className?: string }) {
  const { language, t } = useText("common");

  useEffect(() => {
    document.documentElement.lang = language; // for screen readers and translation tools
  }, [language]);

  return (
    <div role="group" aria-label={t("language")} className={`inline-flex shrink-0 rounded-full border border-sand-line bg-ivory p-0.5 ${className}`}>
      {CHOICES.map((choice) => (
        <button
          key={choice.language}
          type="button"
          lang={choice.language}
          aria-label={t(choice.name)}
          aria-pressed={language === choice.language}
          onClick={() => setLanguage(choice.language)}
          className={`min-h-11 min-w-11 rounded-full px-2 text-sm font-semibold ${
            language === choice.language ? "bg-[var(--color-terracotta-dark)] text-white" : "text-indigo-ink"
          }`}
        >
          {t(choice.short)}
        </button>
      ))}
    </div>
  );
}
