"use client";

import { cn } from "@/lib/utils";

export interface FolkDividerProps {
  className?: string;
  activeColor?: "terracotta" | "marigold" | "peacock" | "rani";
}

const COLOR_MAP = {
  terracotta: "#D95B32",
  marigold: "#D9A21B",
  peacock: "#1E8C7F",
  rani: "#D83F7D",
};

/**
 * Symmetrical diamond-lotus hairline divider inspired by
 * frontend/design-inspiration/1.jpeg & 3.jpeg
 */
export function FolkDivider({
  className,
  activeColor = "terracotta",
}: FolkDividerProps) {
  const accent = COLOR_MAP[activeColor];

  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex items-center justify-center gap-3 my-5",
        className
      )}
    >
      <div className="h-px flex-1 bg-gradient-to-r from-transparent via-sand-line to-indigo/25" />
      <svg
        width="44"
        height="16"
        viewBox="0 0 44 16"
        fill="none"
        className="shrink-0"
      >
        <circle cx="5" cy="8" r="1.5" fill={accent} opacity="0.65" />
        <path
          d="M11 8H16M28 8H33"
          stroke="#1C1F4A"
          strokeWidth="1"
          strokeOpacity="0.35"
          strokeLinecap="round"
        />
        <path
          d="M22 1.5L25.2 6L29.5 8L25.2 10L22 14.5L18.8 10L14.5 8L18.8 6L22 1.5Z"
          fill={accent}
          fillOpacity="0.2"
          stroke="#1C1F4A"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <circle cx="22" cy="8" r="1.8" fill={accent} />
        <circle cx="39" cy="8" r="1.5" fill={accent} opacity="0.65" />
      </svg>
      <div className="h-px flex-1 bg-gradient-to-l from-transparent via-sand-line to-indigo/25" />
    </div>
  );
}
