"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";

import { useLanguage } from "./language";
import { CARD } from "./ScreenParts";
import { TOOL_GROUPS } from "./tools";

export function ToolCards() {
  const { t } = useLanguage();
  return TOOL_GROUPS.map((group) => (
    <nav key={group.id} aria-labelledby={group.id}>
      <h2 id={group.id} className="mb-3 text-2xl font-bold">{t(group.title)}</h2>
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {group.tools.map(({ href, icon: Icon, title, text, local }) => (
          <li key={href}>
            <Link href={href} className={`flex h-full min-h-20 items-center gap-4 p-4 hover:border-terracotta ${CARD}`}>
              <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-terracotta-soft text-[var(--color-terracotta-dark)]">
                <Icon aria-hidden="true" className="size-6" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xl leading-tight font-bold">{t(title)}</span>
                <span className="mt-1 block text-base leading-snug text-[var(--color-indigo-muted)]">{t(text)}</span>
                {local && <span className="mt-1.5 inline-block rounded-full bg-marigold-soft px-2.5 py-0.5 text-sm font-semibold">{t("onlyHere")}</span>}
              </span>
              <ChevronRight aria-hidden="true" className="size-6 shrink-0 text-[var(--color-terracotta-dark)]" />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  ));
}
