"use client";

import { ClipboardList, Search, Sparkles } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { HeritageFooter, HeritageHeader } from "../ui";
import { useMarket } from "./parts";

const LINKS = [
  { href: "/market", icon: Search, text: "explore" },
  { href: "/account", icon: ClipboardList, text: "myAccount" },
  { href: "/", icon: Sparkles, text: "ownDesign" },
] as const;

/** The frame of the customer's marketplace pages. */
export function MarketShell({ children }: { children: ReactNode }) {
  const { language, t } = useMarket();
  const path = usePathname() ?? "";
  return (
    <div lang={language} className="flex min-h-[100dvh] flex-col bg-parchment text-indigo-ink">
      <HeritageHeader />
      <nav aria-label={t("marketTitle")} className="border-b border-sand-border bg-ivory">
        <ul className="mx-auto grid max-w-3xl grid-cols-3">
          {LINKS.map(({ href, icon: Icon, text }) => {
            const here = href !== "/" && path.startsWith(href);
            return (
              <li key={href}>
                <Link href={href} aria-current={here ? "page" : undefined} className={`flex min-h-14 flex-col items-center justify-center gap-0.5 border-b-2 px-1 text-center text-sm leading-tight font-semibold ${here ? "border-[var(--color-terracotta-dark)] text-[var(--color-terracotta-dark)]" : "border-transparent"}`}>
                  <Icon aria-hidden="true" className="size-5" />
                  {t(text)}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-5 pb-12">{children}</main>
      <HeritageFooter />
    </div>
  );
}
