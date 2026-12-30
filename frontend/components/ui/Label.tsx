"use client";

import { cn } from "@/lib/utils";

export interface LabelProps {
  className?: string;
  children?: React.ReactNode;
  htmlFor?: string;
  id?: string;
}

export function Label({ className, children, htmlFor, id }: LabelProps) {
  return (
    <label
      htmlFor={htmlFor}
      id={id}
      className={cn(
        "block text-[11px] font-bold text-indigo uppercase tracking-[0.08em] mb-1.5",
        className
      )}
    >
      {children}
    </label>
  );
}
