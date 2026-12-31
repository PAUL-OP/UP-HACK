"use client";

import { useText } from "@/components/voice/language";
import { cn } from "@/lib/utils";

/** The कलाSetu logo. The same one in every header and footer. */
export function Logo({ className = "", onDark = false }: { className?: string; onDark?: boolean }) {
  const { t } = useText("common");
  const name = t("appName");
  const latin = name.search(/[A-Za-z]/); // the Hindi half and the English half have their own colours
  return (
    <span className={cn("font-body whitespace-nowrap text-2xl font-bold leading-none", onDark ? "text-ivory" : "text-indigo", className)}>
      <span lang="hi" className={onDark ? "text-marigold" : "text-terracotta-dark"}>{name.slice(0, latin)}</span>
      {name.slice(latin)}
    </span>
  );
}
