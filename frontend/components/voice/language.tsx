"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

import en from "../../messages/en.json";
import hi from "../../messages/hi.json";
import { fill } from "./quote";

export type Language = "hi" | "en";
export type MessageKey = keyof typeof hi.artisan;

const MESSAGES: Record<Language, Record<MessageKey, string>> = {
  hi: hi.artisan,
  en: en.artisan,
};
const STORAGE_KEY = "kalasetu-artisan-language";

/** One message in the given language, for code that is not a component. */
export function messageIn(language: Language, key: MessageKey): string {
  return MESSAGES[language][key];
}

type LanguageValue = {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (key: MessageKey, values?: Record<string, string | number>) => string;
};

const LanguageContext = createContext<LanguageValue | null>(null);

/** Artisan screens start in Hindi. The choice is remembered on this phone. */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setCurrent] = useState<Language>("hi");

  useEffect(() => {
    try {
      if (localStorage.getItem(STORAGE_KEY) === "en") setCurrent("en");
    } catch {
      // Storage can be blocked. Hindi still works.
    }
  }, []);

  function setLanguage(next: Language) {
    setCurrent(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Not remembered, but the screen still changes.
    }
  }

  const value: LanguageValue = {
    language,
    setLanguage,
    t: (key, values) => fill(MESSAGES[language][key], values),
  };
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageValue {
  const value = useContext(LanguageContext);
  if (!value) throw new Error("useLanguage must be used inside LanguageProvider");
  return value;
}
