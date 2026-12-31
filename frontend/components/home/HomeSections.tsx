"use client";

import { ArrowRight, CalendarDays, Camera, Grid3X3, Handshake, IndianRupee, Mic, Scale, Sparkles, Users } from "lucide-react";
import Link from "next/link";

import { useText } from "@/components/voice/language";

const STEPS = [
  { icon: Camera, title: "step1", text: "step1Text", colour: "bg-terracotta-dark" },
  { icon: Sparkles, title: "step2", text: "step2Text", colour: "bg-peacock-dark" },
  { icon: Mic, title: "step3", text: "step3Text", colour: "bg-indigo" },
  { icon: Handshake, title: "step4", text: "step4Text", colour: "bg-forest" },
] as const;

const DIFFERENT = [
  { icon: Grid3X3, title: "diff1", text: "diff1Text" },
  { icon: Scale, title: "diff2", text: "diff2Text" },
  { icon: IndianRupee, title: "diff3", text: "diff3Text" },
] as const;

const KARIGAR = [
  { icon: Mic, title: "voice", text: "voiceText", href: "/artisan" },
  { icon: Users, title: "wool", text: "woolText", href: "/artisan/wool" },
  { icon: CalendarDays, title: "schemes", text: "schemesText", href: "/artisan/opportunities" },
] as const;

const HEADING = "font-display text-3xl font-bold leading-tight text-balance sm:text-4xl";
const WIDTH = "mx-auto w-full max-w-6xl px-5 sm:px-8";
const FOCUS = "focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-offset-2";

/** The part of the home page below the mela scene. */
export function HomeSections() {
  const { t, language } = useText("home");
  return (
    <div lang={language}>
      <div aria-hidden="true" className="weave-stripe h-2" />

      <section id="how-it-works" className={`${WIDTH} scroll-mt-4 py-14 lg:py-20`}>
        <h2 className={HEADING}>{t("menuHow")}</h2>
        <ol className="mt-8 grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(({ icon: Icon, title, text, colour }, i) => (
            <li key={title} className="flex gap-4 lg:block">
              <span className={`relative flex size-14 shrink-0 items-center justify-center rounded-t-full rounded-b-lg text-ivory ${colour}`}>
                <Icon aria-hidden="true" className="size-6" />
                <span className="absolute -right-2 -top-1 flex size-6 items-center justify-center rounded-full bg-marigold text-sm font-bold text-indigo">{i + 1}</span>
              </span>
              <div className="lg:mt-4">
                <h3 className="text-lg font-bold">{t(title)}</h3>
                <p className="mt-1 leading-relaxed text-indigo-muted">{t(text)}</p>
              </div>
            </li>
          ))}
        </ol>
        <Link href="/create" className={`mt-9 inline-flex min-h-12 items-center gap-2 rounded-xl bg-terracotta-dark px-6 font-bold text-ivory hover:bg-indigo focus-visible:ring-indigo ${FOCUS}`}>
          {t("menuCreate")}
          <ArrowRight aria-hidden="true" className="size-5" />
        </Link>
      </section>

      <section className="border-y border-sand-border bg-sand-wash">
        <div className={`${WIDTH} grid gap-8 py-14 lg:grid-cols-[1fr_2fr] lg:gap-14 lg:py-20`}>
          <h2 className={HEADING}>{t("different")}</h2>
          <ul className="divide-y divide-sand-line">
            {DIFFERENT.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4 py-5 first:pt-0 last:pb-0">
                <Icon aria-hidden="true" className="mt-0.5 size-7 shrink-0 text-terracotta-dark" />
                <div>
                  <h3 className="text-xl font-bold">{t(title)}</h3>
                  <p className="mt-1 max-w-prose leading-relaxed text-indigo-muted">{t(text)}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="bg-indigo text-ivory">
        <div className={`${WIDTH} py-14 lg:py-20`}>
          <h2 className={HEADING}>{t("forKarigars")}</h2>
          <p className="mt-2 max-w-prose text-lg text-sand-wash">{t("forKarigarsText")}</p>
          <ul className="mt-8 grid gap-4 md:grid-cols-3">
            {KARIGAR.map(({ icon: Icon, title, text, href }) => (
              <li key={title}>
                <Link href={href} className={`flex h-full flex-col rounded-2xl border border-ivory/25 p-5 hover:border-marigold hover:bg-ivory/8 focus-visible:ring-marigold focus-visible:ring-offset-indigo ${FOCUS}`}>
                  <Icon aria-hidden="true" className="size-8 text-marigold" />
                  <h3 className="mt-3 flex items-center justify-between gap-2 text-xl font-bold">
                    {t(title)}
                    <ArrowRight aria-hidden="true" className="size-5 shrink-0 text-marigold" />
                  </h3>
                  <p className="mt-1 leading-relaxed text-sand-wash">{t(text)}</p>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
