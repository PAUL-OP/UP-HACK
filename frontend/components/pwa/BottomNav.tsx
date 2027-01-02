"use client";

import { ClipboardList, House, Menu, Search, Sparkles, Store, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { MARKET_ON } from "@/lib/market-on";
import { useText } from "../voice/language";

// Shown up to 1023 px, in the browser and in the installed app. Wider windows have their links
// in the header (customers) or at the side (artisans), so there is never more than one.

const CUSTOMER = [
  { href: "/", icon: House, text: "home", also: [] as string[] },
  ...(MARKET_ON ? [{ href: "/market", icon: Search, text: "explore", also: [] }] as const : []),
  { href: "/create", icon: Sparkles, text: "design", also: ["/design", "/request"] },
  { href: "/orders", icon: ClipboardList, text: "orders", also: ["/status", "/accept", "/passport", "/account/orders"] },
  MARKET_ON ? { href: "/account", icon: UserRound, text: "account", also: [] } as const : { href: "/artisan", icon: Store, text: "artisanSide", also: [] } as const,
] as const;
const ARTISAN = [
  { href: "/artisan", icon: House, text: "home", also: [] as string[] },
  { href: "/artisan/orders", icon: ClipboardList, text: "orders", also: [] },
  { href: "/artisan/shop", icon: Store, text: "myShop", also: ["/artisan/products"] },
  { href: "/artisan/more", icon: Menu, text: "more", also: ["/artisan/profile", "/artisan/workshops", "/artisan/wool", "/artisan/opportunities"] },
] as const;

const under = (path: string, start: string) => path === start || path.startsWith(`${start}/`);

/** The tab a page belongs to: the longest address that fits. Customer and artisan "home" fit only themselves. */
export function currentTab(path: string): string | undefined {
  const artisan = under(path, "/artisan");
  const fits = (artisan ? ARTISAN : CUSTOMER).flatMap(({ href, also }) =>
    [href, ...also].filter((start) => (start === "/" || start === "/artisan" ? path === start : under(path, start))).map((start) => ({ href, length: start.length })));
  const best = fits.sort((a, b) => b.length - a.length)[0]?.href;
  return best ?? (artisan ? "/artisan/orders" : undefined); // /artisan/<an order>
}

export function BottomNav() {
  const { t, language } = useText("nav");
  const path = usePathname() ?? "/";
  if (/^\/artisan\/[^/]+\/quote$/.test(path)) return null; // while speaking a price, one wrong tap would lose it
  const tabs = under(path, "/artisan") ? ARTISAN : CUSTOMER;
  const here = currentTab(path);
  return (
    <nav lang={language} aria-label={t("main")} className="fixed inset-x-0 bottom-0 z-40 border-t border-sand-line bg-ivory pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] shadow-[0_-2px_10px_-4px_rgba(28,31,74,0.2)] lg:hidden print:hidden">
      <ul className="mx-auto flex h-[3.75rem] max-w-xl">
        {tabs.map(({ href, icon: Icon, text }) => (
          <li key={href} className="min-w-0 flex-1">
            <Link href={href} aria-current={here === href ? "page" : undefined}
              className={`relative flex h-full flex-col items-center justify-center gap-0.5 px-0.5 text-center text-[13px] leading-tight font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo focus-visible:ring-inset ${here === href ? "text-terracotta-dark before:absolute before:top-0 before:h-1 before:w-10 before:rounded-b-full before:bg-terracotta-dark" : "text-indigo"}`}>
              <Icon aria-hidden="true" className="size-6" strokeWidth={here === href ? 2.4 : 1.9} />
              <span className="max-w-full truncate">{t(text)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
