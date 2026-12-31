"use client";

import { cn } from "@/lib/utils";
import { useText } from "@/components/voice/language";

export interface SampleBadgeProps {
  className?: string;
  children?: React.ReactNode;
}

export function SampleBadge({ className, children }: SampleBadgeProps) {
  const { t: c } = useText("common");
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em] bg-marigold text-indigo rounded-full border border-marigold-dark/40 shadow-[0_1px_0_rgba(28,31,74,0.12)]",
        className
      )}
    >
      <span className="w-1.5 h-1.5 bg-indigo rounded-full animate-pulse-lotus" />
      {children || c("sample")}
    </span>
  );
}
