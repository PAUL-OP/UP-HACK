"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import { HeritageFooter, HeritageHeader, LotusGlyph } from "../ui";
import { useText } from "../voice/language";

/** A whole page with one message: no internet, no such page, or something broke. */
export function Stop({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  const { t, language } = useText("pwa");
  return (
    <div lang={language} className="flex min-h-dvh flex-col bg-parchment text-indigo-ink">
      <HeritageHeader />
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-4 px-5 py-12 text-center">
        <LotusGlyph className="size-12" />
        <h1 className="font-display text-3xl font-bold">{title}</h1>
        <p className="text-lg text-indigo-muted">{text}</p>
        {children}
        <Link href="/" className="inline-flex min-h-12 items-center font-semibold text-terracotta-dark underline underline-offset-4">{t("toHome")}</Link>
      </main>
      <HeritageFooter />
    </div>
  );
}
export const STOP_BUTTON = "min-h-12 w-full max-w-xs rounded-xl bg-marigold px-5 text-lg font-bold text-indigo-ink shadow-[0_3px_0_#D9A21B] hover:bg-[#ffd661]";
