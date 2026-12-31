"use client";

import Link from "next/link";

import { Card } from "../ui";
import { useAccount } from "./account";
import { get, type Page, type ShopCard } from "./api";
import { chooseArtisan, useChosenArtisan } from "./chosen";
import { useLoad, useMarket, Wrong } from "./parts";

/** On the request page: which artisan should weave this carpet? */
export function ChooseArtisan() {
  const { t } = useMarket();
  const who = useAccount();
  const chosen = useChosenArtisan();
  const { data, code } = useLoad(() => get<Page<ShopCard>>("/artisans?custom=true"), "custom artisans");
  const shops = data?.items ?? [];
  const known = !chosen || shops.some((shop) => shop.id === chosen.id);
  const customer = who.state === "in" && who.profile?.role === "customer";
  return (
    <Card variant="heritage" className="space-y-3 p-5">
      <h2 className="font-display text-xl font-bold">{t("chooseTitle")}</h2>
      <p className="text-sm text-indigo-muted">{t("chooseNote")}</p>
      <Wrong code={code} />
      <select name="artisan" aria-label={t("chooseTitle")} value={chosen?.id ?? ""}
        onChange={(event) => {
          const shop = shops.find((one) => one.id === event.target.value);
          chooseArtisan(shop ? { id: shop.id, name: shop.name } : null);
        }}
        className="heritage-select min-h-[48px] w-full rounded-xl border-[1.5px] border-sand-line bg-ivory pl-3.5 text-base font-medium">
        <option value="">{t("chooseNobody")}</option>
        {!known && chosen && <option value={chosen.id}>{chosen.name}</option>}
        {shops.map((shop) => <option key={shop.id} value={shop.id}>{`${shop.name}, ${shop.district}`}</option>)}
      </select>
      {chosen && !customer && (
        <p className="text-base">{t("signInFirst")} <Link href="/account?next=/request" className="font-semibold underline underline-offset-4">{t("signIn")}</Link></p>
      )}
    </Card>
  );
}
