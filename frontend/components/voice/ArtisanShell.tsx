"use client";

import { ClipboardList, House, ShoppingBag, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";

import { usePageFade } from "../pwa/fade";
import { ArchEdge, HEADER_LINK, HeritageFooter } from "../ui/HeritageChrome";
import { Logo } from "../ui/Logo";
import { USE_MOCKS } from "./artisanApi";
import { LanguageButton, useLanguage, type MessageKey } from "./language";
import { Loading } from "./ScreenParts";
import { TOOL_GROUPS } from "./tools";

const ICON_LINK = HEADER_LINK + " min-w-11 shrink-0 justify-center";

/** Speaking a price and the profile: one thing at a time, so the page stays narrow. */
const oneThing = (path: string) => /\/(quote|profile)$/.test(path);

/**
 * The frame around every artisan screen. On a laptop the menu stands at the side. Phones and
 * tablets have the bar at the bottom (components/pwa/BottomNav.tsx).
 */
export function ArtisanShell({ children }: { children: ReactNode }) {
  const { language, t } = useLanguage();
  const path = usePathname() ?? "";
  const fade = usePageFade(path);
  return (
    <div lang={language} className="flex min-h-dvh w-full flex-col bg-parchment text-indigo-ink [font-family:var(--font-noto-sans-devanagari),var(--font-plus-jakarta-sans),sans-serif]">
      <header className="sticky top-0 z-30 bg-indigo">
        <div className="mx-auto flex h-14 max-w-[90rem] items-center justify-between gap-1 px-2 sm:px-6 lg:h-16">
          <Link href="/artisan" className="inline-flex min-h-11 items-center rounded-lg px-1 sm:px-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marigold">
            <Logo onDark className="text-xl min-[360px]:text-2xl" />
          </Link>
          <div className="flex items-center gap-1">
            <LanguageButton />
            <Link href="/artisan/profile" aria-label={t("menuProfile")} className={ICON_LINK}>
              <UserRound aria-hidden="true" className="size-6" />
            </Link>
            <Link href="/" aria-label={t("menuCustomer")} className={ICON_LINK}>
              <ShoppingBag aria-hidden="true" className="size-6" />
              <span className="hidden sm:inline">{t("menuCustomer")}</span>
            </Link>
          </div>
        </div>
        <ArchEdge />
      </header>
      <div className="mx-auto flex w-full max-w-[90rem] flex-1 lg:gap-8 lg:px-6">
        <SideMenu path={path} />
        <div className="min-w-0 flex-1 px-4 pt-6 pb-12 sm:px-6 lg:px-0">
          <div className={oneThing(path) ? "mx-auto max-w-xl" : ""}>
            {USE_MOCKS && (
              <p className="mb-3 rounded-xl bg-marigold px-3 py-2 text-center font-semibold text-indigo-ink">
                {t("sampleNotice")}
              </p>
            )}
            <main ref={fade}>
              {/* Next.js needs this because the order id is only known in the browser. */}
              <Suspense fallback={<Loading />}>{children}</Suspense>
            </main>
          </div>
        </div>
      </div>
      <HeritageFooter />
    </div>
  );
}

function SideMenu({ path }: { path: string }) {
  const { t } = useLanguage();
  const known = TOOL_GROUPS.flatMap((group) => group.tools).some(({ href }) => href === path) || path === "/artisan" || path === "/artisan/more";
  const groups: { title: MessageKey | null; links: { href: string; icon: typeof House; title: MessageKey; here: boolean }[] }[] = [
    {
      title: null, links: [
        { href: "/artisan", icon: House, title: "groupOverview", here: path === "/artisan" },
        { href: "/artisan/orders", icon: ClipboardList, title: "listTitle", here: !known },
      ],
    },
    ...TOOL_GROUPS.map(({ title, tools }) => ({ title, links: tools.map((tool) => ({ ...tool, here: tool.href === path })) })),
  ];
  return (
    <nav aria-label={t("sideMenu")} className="hidden w-60 shrink-0 border-r border-sand-border pt-8 pr-4 lg:block">
      <div className="sticky top-24 flex flex-col gap-5">
        {groups.map(({ title, links }) => (
          <div key={title ?? "first"}>
            {title && <p className="mb-1 px-3 text-sm font-semibold text-[var(--color-indigo-muted)]">{t(title)}</p>}
            <ul className="flex flex-col gap-0.5">
              {links.map(({ href, icon: Icon, title: name, here }) => (
                <li key={href}>
                  <Link href={href} aria-current={here ? "page" : undefined}
                    className={`flex min-h-11 items-center gap-3 rounded-xl px-3 py-1.5 text-base leading-tight font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo ${here ? "bg-indigo text-ivory" : "hover:bg-sand-wash"}`}>
                    <Icon aria-hidden="true" className={`size-5 shrink-0 ${here ? "text-marigold" : "text-[var(--color-terracotta-dark)]"}`} />
                    {t(name)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
}
