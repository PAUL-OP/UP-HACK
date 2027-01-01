"use client";

import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";

import { MARKET_ON } from "@/lib/market-on";
import { cameFromHere } from "../pwa/app";
import { usePageFade } from "../pwa/fade";
import { HeritageFooter, HeritageHeader } from "../ui";
import { Notice, useMarket } from "./parts";

/** The frame of the customer's marketplace pages: the same header and footer as upload, design, request and status. */
export function MarketShell({ children }: { children: ReactNode }) {
  const { language, t } = useMarket();
  const router = useRouter();
  const path = usePathname() ?? "";
  const fade = usePageFade(path);
  // The installed app has no back button of its own on an iPhone. Somebody who came by a link goes to the list.
  const inside = /^\/market\/./.test(path);
  const back = () => (cameFromHere() ? router.back() : router.push("/market"));
  return (
    <div lang={language} className="flex min-h-[100dvh] flex-col overflow-x-clip bg-parchment text-indigo-ink">
      <HeritageHeader onBack={inside ? back : undefined} />
      <main ref={fade} className="flex flex-1 flex-col items-center px-4 pt-8 pb-12 sm:px-6">
        <div className="w-full max-w-7xl">{MARKET_ON ? children : <Notice>{t("errNotSetUp")}</Notice>}</div>
      </main>
      <HeritageFooter />
    </div>
  );
}
