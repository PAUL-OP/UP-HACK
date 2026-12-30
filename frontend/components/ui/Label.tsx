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
        "block text-xs font-semibold text-indigo uppercase tracking-wide mb-1.5",
        className
      )}
    >
      {children}
    </label>
  );
}