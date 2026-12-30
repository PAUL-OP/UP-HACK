"use client";

import { cn } from "@/lib/utils";
import { Button } from "./Button";

export interface ErrorBoxProps {
  message: string;
  title?: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

export function ErrorBox({
  message,
  title,
  onRetry,
  retryLabel = "Try again",
  className,
}: ErrorBoxProps) {
  return (
    <div
      className={cn(
        "bg-error-bg border border-error-border rounded-xl p-3.5",
        "flex items-start gap-3",
        className
      )}
    >
      <div className="flex-shrink-0 mt-0.5">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      </div>
      <div className="flex-1">
        {title && (
          <h3 className="text-sm font-semibold text-foreground mb-1">
            {title}
          </h3>
        )}
        <p className="text-sm text-foreground">{message}</p>
        {onRetry && (
          <Button
            variant="secondary"
            size="sm"
            className="mt-2"
            onClick={onRetry}
          >
            {retryLabel}
          </Button>
        )}
      </div>
    </div>
  );
}