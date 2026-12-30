"use client";

import { cn } from "@/lib/utils";

export interface CardProps {
  variant?: "default" | "heritage" | "sand" | "framed";
  className?: string;
  children?: React.ReactNode;
}

export function Card({ variant = "default", className, children }: CardProps) {
  return (
    <div
      className={cn(
        "relative rounded-2xl p-4 transition-shadow duration-200",
        variant === "default" &&
          "bg-ivory border border-sand-border shadow-heritage",
        variant === "heritage" &&
          "bg-ivory border border-sand-border shadow-heritage overflow-hidden",
        variant === "sand" &&
          "bg-sand-wash/75 border border-sand-border/80",
        variant === "framed" &&
          "bg-ivory border border-sand-border heritage-double-frame",
        className
      )}
    >
      {variant === "heritage" && (
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[3.5px] weave-stripe"
        />
      )}
      {children}
    </div>
  );
}
