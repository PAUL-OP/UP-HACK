"use client";

import { cn } from "@/lib/utils";
import { AlertCircle } from "lucide-react";
import { Button } from "./Button";
import { useText } from "@/components/voice/language";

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
  retryLabel,
  className,
}: ErrorBoxProps) {
  const { t: c } = useText("common");
  return (
    <div
      role="alert"
      className={cn(
        "animate-error-in bg-error-bg border-[1.5px] border-error-border/80 rounded-2xl p-4",
        "flex items-start gap-3 shadow-[0_4px_12px_-4px_rgba(200,62,43,0.18)]",
        className
      )}
    >
      <div className="flex-shrink-0 mt-0.5 text-coral">
        <AlertCircle className="w-5 h-5" strokeWidth={2.2} />
      </div>
      <div className="flex-1 min-w-0">
        {title && (
          <h3 className="text-sm font-bold text-indigo mb-0.5">{title}</h3>
        )}
        <p className="text-sm text-indigo/90 leading-relaxed">{message}</p>
        {onRetry && (
          <Button
            variant="secondary"
            size="sm"
            className="mt-3"
            onClick={onRetry}
          >
            {retryLabel ?? c("retry")}
          </Button>
        )}
      </div>
    </div>
  );
}
