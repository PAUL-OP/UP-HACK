"use client";

import { LogOut, ShoppingBag } from "lucide-react";
import Link from "next/link";

import { signOut, useAccount } from "../../../components/market/account";
import { useMarket } from "../../../components/market/parts";
import { InstallButton } from "../../../components/pwa/Install";
import { useLanguage } from "../../../components/voice/language";
import { OTHER_BUTTON } from "../../../components/voice/ScreenParts";
import { ToolCards } from "../../../components/voice/ToolCards";

/** What the bar at the bottom of a phone has no room for. */
export default function ArtisanMorePage() {
  const { t } = useLanguage();
  const { t: market } = useMarket();
  const who = useAccount();
  return (
    <div className="flex flex-col gap-7">
      <h1 className="text-3xl font-bold">{t("moreTitle")}</h1>
      <ToolCards />
      <section aria-labelledby="app" className="flex flex-col gap-3">
        <h2 id="app" className="text-2xl font-bold">{t("menuApp")}</h2>
        <InstallButton />
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          <Link href="/" className={OTHER_BUTTON}><ShoppingBag aria-hidden="true" className="size-5" />{t("menuCustomer")}</Link>
          {who.state === "in" && <button type="button" onClick={signOut} className={OTHER_BUTTON}><LogOut aria-hidden="true" className="size-5" />{market("signOut")}</button>}
        </div>
      </section>
    </div>
  );
}
