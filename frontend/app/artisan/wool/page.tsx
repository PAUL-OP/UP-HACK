"use client";

import { useEffect, useState, type ReactNode } from "react";

import { ColourSwatch } from "@/components/chart/ColourSwatch";
import { getApiBase } from "@/lib/api";
import { USE_MOCKS } from "@/components/voice/artisanApi";
import { useLanguage, type Language } from "@/components/voice/language";
import { BackLink, CARD, Loading, OrderName, Problem } from "@/components/voice/ScreenParts";

const TIMEOUT_MS = 15_000;

// GET /api/wool-pool, see AGENTS.md section 5.
type Money = { separate_cost_inr: number; cost_inr: number; saving_inr: number };
type WoolPool = Money & {
  total_wool_kg: number;
  colours: (Money & { name: string; hexes: string[]; orders: number; wool_kg: number; price_inr_per_kg: number })[];
  orders: (Money & { order_id: string; wool_kg: number })[];
  skipped_orders: number;
  sample_prices: { from_kg: number; price_inr_per_kg: number }[];
};

// All visible text of this page. Can move to messages/ later.
const TEXT = {
  hi: {
    title: "साथ मिलकर ऊन खरीदें",
    intro: "पक्के ऑर्डरों की ऊन एक साथ खरीदने पर दाम कम हो सकता है।",
    samplePrices: "नमूना दाम, किसी असली सप्लायर का भाव नहीं",
    totalWool: "कुल ऊन",
    estimate: "अनुमान",
    saving: "बचत",
    separate: "अलग-अलग खरीदें",
    together: "साथ खरीदें",
    oneOrder: "अभी एक ही पक्का ऑर्डर है, इसलिए बचत नहीं है। एक ही रंग वाले और ऑर्डर आने पर दाम कम हो सकता है।",
    noSaving: "अभी इन ऑर्डरों को साथ खरीदने से दाम कम नहीं होता।",
    empty: "अभी कोई पक्का ऑर्डर नहीं है।",
    emptyHint: "ग्राहक जब आपका दाम मान लेगा, तब उसकी ऊन यहाँ दिखेगी।",
    colours: "हर रंग की ऊन",
    shades: "मिलते-जुलते शेड एक साथ जोड़े गए हैं। खरीदने से पहले सही शेड पक्का करें।",
    orders: "हर ऑर्डर का हिस्सा",
    total: "कुल",
    inOrders: (n: number) => `${n} ऑर्डर में`,
    prices: "नमूना दाम (एक रंग के लिए)",
    fromKg: (kg: number) => (kg === 0 ? "कम ऊन" : `${kg} किलो या ज़्यादा`),
    perKg: (price: string) => `${price} प्रति किलो`,
    kg: (kg: string) => `${kg} किलो`,
    skipped: (n: number) => `${n} पक्के ऑर्डर का डिज़ाइन नहीं मिला। उसकी ऊन इसमें नहीं है।`,
  },
  en: {
    title: "Buy wool together",
    intro: "Buying the wool of confirmed orders together can lower the price.",
    samplePrices: "Sample prices, not a real supplier quote",
    totalWool: "Total wool",
    estimate: "estimate",
    saving: "Saving",
    separate: "Buying separately",
    together: "Buying together",
    oneOrder: "There is only one confirmed order, so there is no saving yet. More orders with the same colours can lower the price.",
    noSaving: "Buying these orders together does not lower the price yet.",
    empty: "There are no confirmed orders yet.",
    emptyHint: "When a customer accepts your price, the wool for that order shows here.",
    colours: "Wool for each colour",
    shades: "Similar shades are grouped. Confirm the exact shade before buying.",
    orders: "Each order's share",
    total: "Total",
    inOrders: (n: number) => (n === 1 ? "in 1 order" : `in ${n} orders`),
    prices: "Sample prices (for one colour)",
    fromKg: (kg: number) => (kg === 0 ? "Small amounts" : `${kg} kg or more`),
    perKg: (price: string) => `${price} per kg`,
    kg: (kg: string) => `${kg} kg`,
    skipped: (n: number) => `Confirmed orders without a design: ${n}. Their wool is not included.`,
  },
};

const HINDI_COLOURS: Record<string, string> = {
  white: "सफ़ेद", "off-white": "ऑफ़-व्हाइट", cream: "क्रीम", beige: "बेज", grey: "स्लेटी", black: "काला",
  brown: "भूरा", maroon: "मैरून", red: "लाल", pink: "गुलाबी", mauve: "जामुनी", purple: "बैंगनी",
  orange: "नारंगी", yellow: "पीला", olive: "जैतूनी", green: "हरा", teal: "फ़िरोज़ी", blue: "नीला",
  light: "हल्का", dark: "गहरा",
};

/** "Dark brown 2" -> "गहरा भूरा 2". A word we do not know stays as it is. */
function colourName(name: string, language: Language): string {
  if (language === "en") return name;
  return name.split(" ").map((word) => HINDI_COLOURS[word.toLowerCase()] ?? word).join(" ");
}

const showKg = (kg: number) => kg.toLocaleString("en-IN", { minimumFractionDigits: 3 });
const showPrice = (rupees: number) => `₹${rupees.toLocaleString("en-IN")}`;
// Always show paise, so that the rows visibly add up to the total.
const showMoney = (rupees: number) =>
  `₹${rupees.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Sample mode sends nothing. Its only accepted order has no design.
const MOCK_POOL: WoolPool = {
  total_wool_kg: 0, separate_cost_inr: 0, cost_inr: 0, saving_inr: 0,
  colours: [], orders: [], skipped_orders: 1, sample_prices: [],
};

async function loadPool(): Promise<WoolPool> {
  if (USE_MOCKS) return MOCK_POOL;
  const base = (getApiBase() || "http://localhost:8000").replace(/\/+$/, "");
  const response = await fetch(`${base}/api/wool-pool`, {
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

/** Artisan screen: the wool of all confirmed orders, bought together. */
export default function WoolPoolPage() {
  const { language } = useLanguage();
  const text = TEXT[language];
  const [pool, setPool] = useState<WoolPool | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    setFailed(false);
    loadPool().then(
      (loaded) => current && setPool(loaded),
      () => current && setFailed(true),
    );
    return () => {
      current = false;
    };
  }, [attempt]);

  return (
    <>
      <BackLink href="/artisan" />
      <h1 className="text-3xl font-bold">{text.title}</h1>
      <p className="mt-1 mb-4 text-lg">{text.intro}</p>
      {failed ? (
        <Problem message="errorNetwork" onRetry={() => setAttempt((n) => n + 1)} />
      ) : !pool ? (
        <Loading />
      ) : (
        <div className="flex flex-col gap-5">
          {pool.orders.length === 0 ? (
            <div className={`p-6 text-center ${CARD}`}>
              <p className="text-xl font-semibold">{text.empty}</p>
              <p className="mt-2 text-lg">{text.emptyHint}</p>
            </div>
          ) : (
            <Pool pool={pool} />
          )}
          {pool.skipped_orders > 0 && <p className="text-base">{text.skipped(pool.skipped_orders)}</p>}
        </div>
      )}
    </>
  );
}

function Pool({ pool }: { pool: WoolPool }) {
  const { language } = useLanguage();
  const text = TEXT[language];
  return (
    <>
      <p className="rounded-xl bg-marigold px-3 py-2 text-center text-lg font-semibold">{text.samplePrices}</p>

      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:grid-rows-[auto_1fr] lg:items-start lg:gap-x-8">
      <div className="flex flex-col gap-5">
      <dl className="grid grid-cols-2 gap-3 text-center">
        <div className={`px-2 py-4 ${CARD}`}>
          <dt className="text-base text-[var(--color-indigo-muted)]">{text.totalWool} ({text.estimate})</dt>
          <dd className="mt-1 text-2xl font-bold">{text.kg(showKg(pool.total_wool_kg))}</dd>
        </div>
        <div className="rounded-2xl border border-peacock/40 bg-peacock-soft px-2 py-4">
          <dt className="text-base">{text.saving}</dt>
          <dd className="mt-1 text-2xl font-bold">{showMoney(pool.saving_inr)}</dd>
        </div>
      </dl>

      <Box>
        <Row label={text.separate} value={showMoney(pool.separate_cost_inr)} />
        <Row label={text.together} value={showMoney(pool.cost_inr)} strong />
        {pool.saving_inr === 0 && (
          <p className="pt-2 text-lg">{pool.orders.length === 1 ? text.oneOrder : text.noSaving}</p>
        )}
      </Box>

      </div>

      <Box title={text.colours} className="lg:col-start-2 lg:row-start-1 lg:row-span-2">
        <p className="mb-2 rounded-xl bg-sand-wash px-3 py-2 text-base font-semibold">{text.shades}</p>
        <ul className="divide-y divide-sand-border">
          {pool.colours.map((colour) => (
            <li key={colour.name} className="py-3">
              <div className="flex items-center justify-between gap-3 text-lg font-semibold">
                <span className="flex min-w-0 flex-wrap items-center gap-1.5">
                  {colour.hexes.map((hex) => (
                    <ColourSwatch key={hex} hex={hex} className="inline-block size-6 rounded border border-[var(--color-indigo-muted)]" />
                  ))}
                  {colourName(colour.name, language)}
                </span>
                <span className="whitespace-nowrap">{text.kg(showKg(colour.wool_kg))}</span>
              </div>
              <div className="mt-1 flex justify-between gap-3 text-base">
                <span>
                  {text.inOrders(colour.orders)} · {text.perKg(showPrice(colour.price_inr_per_kg))}
                </span>
                <span className="whitespace-nowrap">{showMoney(colour.cost_inr)}</span>
              </div>
              {colour.saving_inr > 0 && <Saving amount={colour.saving_inr} />}
            </li>
          ))}
        </ul>
      </Box>

      <div className="flex flex-col gap-5 lg:col-start-1">
      <Box title={text.orders}>
        <ul className="divide-y divide-sand-border">
          {pool.orders.map((order) => (
            <li key={order.order_id} className="py-3">
              <Row label={<OrderName id={order.order_id} />} value={showMoney(order.cost_inr)} strong />
              <div className="text-base">{text.kg(showKg(order.wool_kg))}</div>
              {order.saving_inr > 0 && <Saving amount={order.saving_inr} />}
            </li>
          ))}
        </ul>
        <div className="border-t-2 border-indigo pt-2">
          <Row label={text.total} value={showMoney(pool.cost_inr)} strong />
        </div>
      </Box>

      <Box title={text.prices}>
        {pool.sample_prices.map((step) => (
          <Row key={step.from_kg} label={text.fromKg(step.from_kg)} value={text.perKg(showPrice(step.price_inr_per_kg))} />
        ))}
        <p className="mt-2 text-base font-semibold">{text.samplePrices}</p>
      </Box>
      </div>
      </div>
    </>
  );
}

function Saving({ amount }: { amount: number }) {
  const { language } = useLanguage();
  return (
    <p className="text-right text-base font-semibold text-peacock-dark">
      {TEXT[language].saving} {showMoney(amount)}
    </p>
  );
}

function Box({ title, children, className = "" }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`p-4 ${CARD} ${className}`}>
      {title && <h2 className="mb-2 text-xl font-semibold">{title}</h2>}
      {children}
    </section>
  );
}

function Row({ label, value, strong }: { label: ReactNode; value: string; strong?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 py-1 text-lg ${strong ? "font-bold" : ""}`}>
      <span>{label}</span>
      <span className="whitespace-nowrap">{value}</span>
    </div>
  );
}
