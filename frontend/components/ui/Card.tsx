"use client";

import { cn } from "@/lib/utils";

export interface CardProps {
  variant?: "default" | "heritage";
  className?: string;
  children?: React.ReactNode;
}

export function Card({ variant = "default", className, children }: CardProps) {
  return (
    <div
      className={cn(
        "bg-ivory border border-sand-wash rounded-2xl p-4",
        variant === "heritage" && "border-l-4 border-terracotta",
        className
      )}
    >
      {children}
    </div>
  );
}