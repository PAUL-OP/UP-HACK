"use client";

import { useParams } from "next/navigation";
import QRCode from "qrcode";
import { useEffect, useState } from "react";

import { get, type Passport } from "@/components/market/api";
import { Ordered } from "@/components/market/OrderParts";
import { Failed, PageTitle, Place, STATUS, StatusPill, useDate, useLoad, useMarket, useYears, Waiting } from "@/components/market/parts";
import { CARD } from "@/components/voice/ScreenParts";

/** What the QR code opens. Anybody may see it: no customer, no price. */
export default function MarketPassportPage() {
  const { t, l } = useMarket();
  const date = useDate();
  const years = useYears();
  const id = decodeURIComponent(useParams<{ id: string }>().id);
  const [qr, setQr] = useState<string | null>(null);
  const { data, code, again } = useLoad(() => get<Passport>(`/passport/${encodeURIComponent(id)}`), id);
  useEffect(() => {
    QRCode.toDataURL(`${location.origin}/market/passport/${encodeURIComponent(id)}`, { width: 320, margin: 2, color: { dark: "#1C1F4A", light: "#FFFDF9" } }).then(setQr, () => setQr(null));
  }, [id]);
  if (code) return <Failed code={code} again={again} />;
  if (!data) return <Waiting />;
  const finished = data.status === "completed";
  return (
    <div className="flex flex-col gap-5">
      <PageTitle>{t("passport")}</PageTitle>
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-8">
      <div className={`flex flex-col items-center gap-3 p-5 text-center ${CARD}`}>
        <p className={l.text}>{t("orderNumber", { id: data.id.slice(0, 6).toUpperCase() })}</p>
        <StatusPill status={data.status} />
        <p className={`${l.text} font-semibold`}>{finished ? t("isFinished") : t("notFinished", { step: t(STATUS[data.status]) })}</p>
        {/* eslint-disable-next-line @next/next/no-img-element -- made in the browser */}
        {qr && <img src={qr} alt={t("qrCode")} width={220} height={220} className="rounded-xl" />}
        <p className={l.small}>{t("agreedOn", { date: date(data.accepted_at) })}</p>
      </div>
      <div className="flex flex-col gap-5">
      <section className={`p-5 ${CARD}`}>
        <h2 className={`${l.small} text-[var(--color-indigo-muted)]`}>{t(finished ? "madeBy" : "beingMade")}</h2>
        <p className={`${l.big} font-bold break-words`}>{data.artisan.name}</p>
        <Place place={data.artisan.place} district={data.artisan.district} />
        <p className={l.small}>{years(data.artisan.experience_years)}</p>
        <p className={`mt-2 ${l.tiny} text-[var(--color-indigo-muted)]`}>{t("selfDeclared")}</p>
      </section>
      <Ordered order={{ ...data, note: "" }} />
      <p className={`${l.tiny} text-[var(--color-indigo-muted)]`}>{t("passportNote")}</p>
      </div>
      </div>
    </div>
  );
}
