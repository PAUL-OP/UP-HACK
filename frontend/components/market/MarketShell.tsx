"use client";

import { ClipboardList, Search, Sparkles } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { MARKET_ON } from "@/lib/market-on";
import { HeritageFooter, HeritageHeader } from "../ui";
import { Notice, useMarket } from "./parts";

const LINKS = [
  { href: "/market", icon: Search, text: "explore" },
  { href: "/account", icon: ClipboardList, text: "myAccount" },
  { href: "/create", icon: Sparkles, text: "ownDesign" },
] as const;

/** The frame of the customer's marketplace pages: the same header, footer and width as upload, design, request and status. */
export function MarketShell({ children }: { children: ReactNode }) {
  const { language, t } = useMarket();
  const path = usePathname() ?? "";
  return (
    <div lang={language} className="flex min-h-[100dvh] flex-col overflow-x-clip bg-parchment text-indigo-ink">
      <HeritageHeader />
      <nav aria-label={t("marketTitle")} className="border-b border-sand-border bg-ivory">
        <ul className="mx-auto grid max-w-lg grid-cols-3 px-4 pt-2.5 lg:max-w-2xl">
          {LINKS.map(({ href, icon: Icon, text }) => {
            const here = path.startsWith(href);
            return (
              <li key={href}>
                <Link href={href} aria-current={here ? "page" : undefined} className={`flex min-h-11 items-center justify-center gap-1.5 border-b-2 px-1 text-center text-xs leading-tight font-semibold sm:text-sm ${here ? "border-[var(--color-terracotta-dark)] text-[var(--color-terracotta-dark)]" : "border-transparent"}`}>
                  <Icon aria-hidden="true" className="size-4 shrink-0" />
                  {t(text)}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <main className="flex flex-1 flex-col items-center px-4 pt-6 pb-12 sm:px-6">
        <div className="w-full max-w-md lg:max-w-6xl">{MARKET_ON ? children : <Notice>{t("errNotSetUp")}</Notice>}</div>
      </main>
      <HeritageFooter />
    </div>
  );
}
