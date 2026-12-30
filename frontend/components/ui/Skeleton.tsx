"use client";

import { cn } from "@/lib/utils";

export interface SkeletonProps {
  className?: string;
  children?: React.ReactNode;
}

export function Skeleton({ className, children }: SkeletonProps) {
  return (
    <div
      className={cn(
        "animate-pulse bg-sand-wash rounded-xl",
        className
      )}
    >
      {children}
    </div>
  );
}