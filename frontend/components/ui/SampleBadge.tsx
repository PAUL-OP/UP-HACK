"use client";

import { cn } from "@/lib/utils";

export interface SampleBadgeProps {
  className?: string;
  children?: React.ReactNode;
}

export function SampleBadge({ className, children }: SampleBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-bold uppercase bg-marigold text-indigo rounded-full",
        className
      )}
    >
      <span className="w-1.5 h-1.5 bg-indigo rounded-full" />
      {children || "Sample"}
    </span>
  );
}