"use client";

import { MapPin, Mic } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";

import { ColourSwatch } from "@/components/chart/ColourSwatch";
import { imageUrl, isMarketOrder, type Chart, type Order } from "../../../components/voice/artisanApi";
import { ArtisanActions, Messages, OPEN, Ordered, PassportLink, Progress, QuoteHistory } from "../../../components/market/OrderParts";
import { useLanguage } from "../../../components/voice/language";
import { ListenButton } from "../../../components/voice/ListenButton";
import { formatNumber } from "../../../components/voice/quote";
import { BackLink, CARD, Days, Loading, MAIN_BUTTON, OrderName, Picture, Problem, StatusBadge, useDuration } from "../../../components/voice/ScreenParts";
import { useOrder } from "../../../components/voice/useOrder";

function woolKg(chart: Chart): number {
  return chart.colours.reduce((sum, colour) => sum + colour.wool_kg, 0);
}

/** Artisan screen 2: one request, which can be read aloud. */
export default function ArtisanOrderPage() {
  const { id } = useParams<{ id: string }>();
  const { order, problem, retry, show } = useOrder(decodeURIComponent(id), true);
  return (
    <>
      <BackLink href="/artisan" />
      {problem ? <Problem message={problem} onRetry={retry} /> : order ? <Detail order={order} show={show} again={retry} /> : <Loading />}
    </>
  );
}

function Detail({ order, show, again }: { order: Order; show: (order: Order) => void; again: () => void }) {
  const { t } = useLanguage();
  const duration = useDuration();
  const { chart, customer, quote } = order;
  const market = isMarketOrder(order) ? order : null;
  const open = OPEN.includes(order.status);

  // Say the same things that are written on the screen.
  const speech = customer ? [t("speechCustomer", { name: customer.name, city: customer.city })] : [];
  speech.push(t("speechRequest", { budget: order.budget_inr, duration: duration(order.deadline_days) }));
  if (market?.product) speech.push(t("speechProduct", { name: market.product.name, count: market.quantity }));
  if (market?.note) speech.push(t("speechWishes", { text: market.note }));
  if (chart?.width_ft && chart.length_ft) {
    speech.push(t("speechSize", { width: formatNumber(chart.width_ft), length: formatNumber(chart.length_ft) }));
  }
  if (chart) {
    speech.push(t(chart.is_estimate ? "speechDesignEstimate" : "speechDesign", { colours: chart.colours.length, kg: formatNumber(woolKg(chart)) }));
  }
  if (quote) speech.push(t("speechQuoted", { price: quote.price_inr, duration: duration(quote.days) }));
  if (order.status === "accepted") speech.push(t("speechAccepted"));
  if (order.status === "requested") speech.push(t("speechAsk"));

  return (
    // On a laptop the design stands on the left and everything else on the right.
    <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:grid-rows-[auto_auto_1fr] lg:items-start lg:gap-x-8">
      <div className="flex items-center justify-between gap-2 lg:col-span-2">
        <h1 className="text-2xl font-bold"><OrderName id={order.id} /></h1>
        <StatusBadge status={order.status} />
      </div>

      <div className="flex flex-col gap-5 lg:col-start-2">
      {customer && (
        <p className={`flex items-center gap-3 p-4 text-xl ${CARD}`}>
          <MapPin aria-hidden="true" className="size-6 shrink-0 text-[var(--color-terracotta-dark)]" />
          <span className="min-w-0 break-words">
            <span className="text-[var(--color-indigo-muted)]">{t("customer")} </span>
            <span className="font-bold">{customer.name}, {customer.city}</span>
          </span>
        </p>
      )}

      <dl className="grid grid-cols-2 gap-3 text-center">
        <Fact label={t("budget")} value={`₹${formatNumber(order.budget_inr)}`} />
        <Fact label={t("deadline")} value={<Days days={order.deadline_days} />} />
      </dl>

      <ListenButton text={speech.join(" ")} />
      </div>

      <div className="flex flex-col gap-5 lg:col-start-1 lg:row-start-2 lg:row-span-2">
      {market && (market.product || market.note) && <Ordered order={market} />}
      {(chart || !market) && (
        <section className={`p-4 ${CARD}`}>
          <h2 className="mb-2 text-xl font-semibold">{t("designTitle")}</h2>
          {chart ? <Design chart={chart} /> : <p className="text-lg">{t("designMissing")}</p>}
        </section>
      )}
      </div>

      <div className="flex flex-col gap-5 lg:col-start-2">
      {quote && !market && (
        <section>
          <h2 className="mb-2 text-xl font-semibold">{t("yourQuote")}</h2>
          <dl className="grid grid-cols-2 gap-3 text-center">
            <Fact label={t("price")} value={`₹${formatNumber(quote.price_inr)}`} />
            <Fact label={t("days")} value={<Days days={quote.days} />} />
          </dl>
          {quote.artisan && (
            <p className="mt-2 text-lg break-words text-[var(--color-indigo-muted)]">
              {t("sentAs", { name: quote.artisan.name, place: quote.artisan.place })}
            </p>
          )}
        </section>
      )}

      {order.status === "accepted" ? (
        <p className="rounded-2xl bg-forest p-4 text-center text-xl font-semibold text-white">
          {t("acceptedNote")}
        </p>
      ) : open && (
        <Link
          href={`/artisan/${encodeURIComponent(order.id)}/quote`}
          className={MAIN_BUTTON}
        >
          <Mic aria-hidden="true" className="size-6" />
          {t(quote ? "changeQuote" : "giveQuote")}
        </Link>
      )}
      {market && (
        <>
          <ArtisanActions order={market} show={show} again={again} />
          <QuoteHistory order={market} />
          <Progress order={market} />
          {!open && market.quote && <PassportLink id={market.id} />}
          <Messages order={market} show={show} again={again} side="artisan" />
        </>
      )}
      </div>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className={`p-4 ${CARD}`}>
      <dt className="text-base text-[var(--color-indigo-muted)]">{label}</dt>
      <dd className="mt-1 text-2xl font-bold break-words">{value}</dd>
    </div>
  );
}

function Design({ chart }: { chart: Chart }) {
  const { t } = useLanguage();
  return (
    <>
      {chart.preview_url && (
        <Picture
          src={imageUrl(chart.preview_url)}
          alt={t("designImage")}
          className="mx-auto mb-4 max-h-96 lg:max-h-[34rem] min-h-24 w-auto max-w-full min-w-24 rounded-lg"
        />
      )}
      <dl className="flex flex-col gap-2 text-lg">
        {chart.width_ft && chart.length_ft && (
          <Row label={t("size")}>
            {t("sizeValue", { width: formatNumber(chart.width_ft), length: formatNumber(chart.length_ft) })}
          </Row>
        )}
        <Row label={t("knots")}>
          {t("knotsValue", {
            width: chart.grid_width,
            height: chart.grid_height,
            total: formatNumber(chart.total_knots),
          })}
        </Row>
        <Row label={t("wool")}>
          {t("woolValue", { kg: formatNumber(woolKg(chart)) })}
          {chart.is_estimate && ` (${t("estimate")})`}
        </Row>
        <Row label={t("colours")}>
          <span className="flex flex-wrap items-center justify-end gap-1">
            {chart.colours.length}
            {chart.colours.map((colour, index) => (
              <ColourSwatch key={index} hex={colour.hex} className="inline-block size-6 rounded border border-[var(--color-indigo-muted)]" />
            ))}
          </span>
        </Row>
      </dl>
    </>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="text-[var(--color-indigo-muted)]">{label}</dt>
      <dd className="text-right font-semibold">{children}</dd>
    </div>
  );
}
