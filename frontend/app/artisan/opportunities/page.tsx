"use client";

import Link from "next/link";

import { useLanguage } from "../../../components/voice/language";
import { CARD, MAIN_BUTTON } from "../../../components/voice/ScreenParts";
import data from "./opportunities.json";

type Localized = { en: string; hi: string };

type Opportunity = {
  id: string;
  type: "scheme" | "mela";
  name: Localized;
  who: Localized;
  benefit: Localized;
  documents: Localized;
  last_date: Localized;
  official_url: string;
  checked_date: string;
};

const ITEMS = data as Opportunity[];

const LABELS = {
  en: {
    back: "← Back to orders",
    title: "Schemes & Melas",
    subtitle: "Official government support and craft fairs for artisans. Always confirm details on the official site before applying.",
    scheme: "Scheme",
    mela: "Mela / Fair",
    who: "Who it is for",
    benefit: "Benefit",
    documents: "Documents",
    lastDate: "Last date",
    checked: "Link checked",
    openSite: "Open official site →",
  },
  hi: {
    back: "← ऑर्डर पर वापस जाएँ",
    title: "योजनाएँ और मेले",
    subtitle: "कारीगरों के लिए आधिकारिक सरकारी सहायता और शिल्प मेले। आवेदन से पहले हमेशा आधिकारिक वेबसाइट पर जानकारी जाँच लें।",
    scheme: "योजना",
    mela: "मेला / बाज़ार",
    who: "किसके लिए है",
    benefit: "लाभ",
    documents: "दस्तावेज़",
    lastDate: "अंतिम तिथि",
    checked: "लिंक जाँचा गया",
    openSite: "आधिकारिक वेबसाइट खोलें →",
  },
} as const;

export default function ArtisanOpportunitiesPage() {
  const { language } = useLanguage();
  const labels = LABELS[language];

  return (
    <div className="pb-6">
      <Link
        href="/artisan"
        className="mb-3 inline-flex min-h-12 items-center text-lg font-semibold text-[var(--color-terracotta-dark)]"
      >
        {labels.back}
      </Link>

      <h1 className="text-3xl font-bold">{labels.title}</h1>
      <p className="mt-2 text-lg leading-relaxed text-[var(--color-indigo-muted)]">
        {labels.subtitle}
      </p>

      <ul className="mt-5 grid gap-4 lg:grid-cols-2 lg:gap-6">
        {ITEMS.map((item) => (
          <li
            key={item.id}
            className={`flex flex-col items-start p-5 ${CARD}`}
          >
            <span
              className={`inline-block rounded-full px-3 py-1 text-base font-semibold ${
                item.type === "scheme"
                  ? "bg-marigold/30 text-indigo-ink"
                  : "bg-terracotta/15 text-[var(--color-terracotta-dark)]"
              }`}
            >
              {item.type === "scheme" ? labels.scheme : labels.mela}
            </span>

            <h2 className="mt-2 text-xl font-bold">{item.name[language]}</h2>

            <dl className="mt-3 mb-5 space-y-2 text-base leading-relaxed">
              <div>
                <dt className="font-semibold text-[var(--color-indigo-muted)]">{labels.who}</dt>
                <dd>{item.who[language]}</dd>
              </div>
              <div>
                <dt className="font-semibold text-[var(--color-indigo-muted)]">{labels.benefit}</dt>
                <dd>{item.benefit[language]}</dd>
              </div>
              <div>
                <dt className="font-semibold text-[var(--color-indigo-muted)]">{labels.documents}</dt>
                <dd>{item.documents[language]}</dd>
              </div>
              <div>
                <dt className="font-semibold text-[var(--color-indigo-muted)]">{labels.lastDate}</dt>
                <dd>{item.last_date[language]}</dd>
              </div>
              <div>
                <dt className="font-semibold text-[var(--color-indigo-muted)]">{labels.checked}</dt>
                <dd>{item.checked_date}</dd>
              </div>
            </dl>

            <a
              href={item.official_url}
              target="_blank"
              rel="noopener noreferrer"
              className={`mt-auto text-center ${MAIN_BUTTON}`}
            >
              {labels.openSite}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
