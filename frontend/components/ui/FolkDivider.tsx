"use client";

import { cn } from "@/lib/utils";

export interface FolkDividerProps {
  className?: string;
  activeColor?: "terracotta" | "marigold";
}

export function FolkDivider({
  className,
  activeColor = "terracotta",
}: FolkDividerProps) {
  const activeHex = activeColor === "marigold" ? "#F6C33D" : "#D95B32";

  return (
    <div
      className={cn(
        "flex items-center justify-center gap-2 my-6",
        className
      )}
    >
      <div className="h-px flex-1 border-t border-sand-wash" />
      <span
        className="text-xs font-bold uppercase tracking-wider"
        style={{ color: activeHex }}
      >
        ✦
      </span>
      <div className="h-px flex-1 border-t border-sand-wash" />
    </div>
  );
}