"use client";

import { cn } from "@/lib/utils";
import { forwardRef, useId } from "react";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, label, error, id, ...props }, ref) => {
    const reactId = useId();
    const inputId = id || reactId;

    return (
      <div className="w-full">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-[11px] font-bold text-indigo uppercase tracking-[0.08em] mb-1.5"
          >
            {label}
          </label>
        )}
        <input
          id={inputId}
          type={type}
          className={cn(
            "w-full min-h-[46px] px-3.5 rounded-xl border-[1.5px] bg-ivory text-indigo text-base tabular-nums",
            "border-sand-line hover:border-indigo/40",
            "focus:outline-none focus:border-terracotta focus:ring-2 focus:ring-terracotta/25",
            "placeholder:text-indigo-muted/60 transition-all duration-200",
            "disabled:opacity-60 disabled:cursor-not-allowed",
            error && "border-coral ring-2 ring-coral/20 focus:border-coral focus:ring-coral/30",
            className
          )}
          ref={ref}
          {...props}
        />
        {error && (
          <p className="mt-1.5 text-xs text-coral font-semibold">{error}</p>
        )}
      </div>
    );
  }
);

Input.displayName = "Input";

export { Input };
