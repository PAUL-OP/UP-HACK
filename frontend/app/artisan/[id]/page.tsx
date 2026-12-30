"use client";

import Link from "next/link";
import { useParams } from "next/navigation";

import { imageUrl, type Chart, type Order } from "../../../components/voice/artisanApi";
import { useLanguage } from "../../../components/voice/language";
import { ListenButton } from "../../../components/voice/ListenButton";
import { formatNumber } from "../../../components/voice/quote";
import { BackLink, Days, Loading, OrderName, Problem, StatusBadge, useDuration } from "../../../components/voice/ScreenParts";
import { useOrder } from "../../../components/voice/useOrder";

function woolKg(chart: Chart): number {
  return chart.colours.reduce((sum, colour) => sum + colour.wool_kg, 0);
}

/** Artisan screen 2: one request, which can be read aloud. */
export default function ArtisanOrderPage() {
  const { id } = useParams<{ id: string }>();
  const { order, problem, retry } = useOrder(decodeURIComponent(id));
  return (
    <>
      <BackLink href="/artisan" />
      {problem ? <Problem message={problem} onRetry={retry} /> : order ? <Detail order={order} /> : <Loading />}
    </>
  );
}

function Detail({ order }: { order: Order }) {
  const { t } = useLanguage();
  const duration = useDuration();
  const { chart, customer, quote } = order;

  // Say the same things that are written on the screen.
  const speech = customer ? [t("speechCustomer", { name: customer.name, city: customer.city })] : [];
  speech.push(t("speechRequest", { budget: order.budget_inr, duration: duration(order.deadline_days) }));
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
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold"><OrderName id={order.id} /></h1>
        <StatusBadge status={order.status} />
      </div>

      {customer && (
        <p className="text-xl break-words">
          <span className="text-[var(--color-indigo-muted)]">{t("customer")} </span>
          <span className="font-bold">{customer.name}, {customer.city}</span>
        </p>
      )}

      <dl className="grid grid-cols-2 gap-3 text-center">
        <Fact label={t("budget")} value={`₹${formatNumber(order.budget_inr)}`} />
        <Fact label={t("deadline")} value={<Days days={order.deadline_days} />} />
      </dl>

      <ListenButton text={speech.join(" ")} />

      <section className="rounded-2xl border border-sand-wash bg-ivory p-4">
        <h2 className="mb-2 text-xl font-semibold">{t("designTitle")}</h2>
        {chart ? <Design chart={chart} /> : <p className="text-lg">{t("designMissing")}</p>}
      </section>

      {quote && (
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
        <p className="rounded-2xl bg-green-200 p-4 text-center text-xl font-semibold text-green-950">
          {t("acceptedNote")}
        </p>
      ) : (
        <Link
          href={`/artisan/${encodeURIComponent(order.id)}/quote`}
          className="flex min-h-16 items-center justify-center rounded-2xl bg-[var(--color-terracotta-dark)] px-4 text-2xl font-bold text-white"
        >
          {t(quote ? "changeQuote" : "giveQuote")}
        </Link>
      )}
    </div>
  );
}

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-sand-wash bg-ivory p-4">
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
        // eslint-disable-next-line @next/next/no-img-element -- served by our backend
        <img
          src={imageUrl(chart.preview_url)}
          alt={t("designImage")}
          className="mx-auto mb-4 max-h-96 w-auto max-w-full rounded-lg"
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
              <span
                key={index}
                aria-hidden="true"
                className="inline-block size-6 rounded border border-[var(--color-indigo-muted)]"
                style={{ backgroundColor: colour.hex }}
              />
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
