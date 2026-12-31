"use client";

import Link from "next/link";
import { ArrowLeft, Check, ClipboardList } from "lucide-react";
import { cn } from "@/lib/utils";
import { SampleBadge } from "./SampleBadge";
import { LanguageButton, useText } from "@/components/voice/language";

/** Tiny 8-petal folk marigold/lotus glyph used in marquee & accents */
export function LotusGlyph({
  className,
  color = "#D95B32",
}: {
  className?: string;
  color?: string;
}) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      <circle cx="12" cy="12" r="2.6" fill="#1C1F4A" />
      <path
        d="M12 2.5c1.5 2.4 1.5 4.8 0 6.5-1.5-1.7-1.5-4.1 0-6.5Z"
        fill={color}
      />
      <path
        d="M12 21.5c1.5-2.4 1.5-4.8 0-6.5-1.5 1.7-1.5 4.1 0 6.5Z"
        fill={color}
      />
      <path
        d="M2.5 12c2.4-1.5 4.8-1.5 6.5 0-1.7 1.5-4.1 1.5-6.5 0Z"
        fill={color}
      />
      <path
        d="M21.5 12c-2.4-1.5-4.8-1.5-6.5 0 1.7 1.5 4.1 1.5 6.5 0Z"
        fill={color}
      />
      <path
        d="M5.3 5.3c2.6.5 4.3 2.2 4.3 4.3-2.1 0-3.8-1.7-4.3-4.3Z"
        fill={color}
        opacity="0.82"
      />
      <path
        d="M18.7 5.3c-.5 2.6-2.2 4.3-4.3 4.3 0-2.1 1.7-3.8 4.3-4.3Z"
        fill={color}
        opacity="0.82"
      />
      <path
        d="M5.3 18.7c.5-2.6 2.2-4.3 4.3-4.3 0 2.1-1.7 3.8-4.3 4.3Z"
        fill={color}
        opacity="0.82"
      />
      <path
        d="M18.7 18.7c-2.6-.5-4.3-2.2-4.3-4.3 2.1 0 3.8 1.7 4.3 4.3Z"
        fill={color}
        opacity="0.82"
      />
    </svg>
  );
}

/** Symmetrical woodblock corner ornament for woven carpet frames */
export function RugCorner({
  position,
  className,
}: {
  position: "tl" | "tr" | "bl" | "br";
  className?: string;
}) {
  const rotate = {
    tl: "rotate-0",
    tr: "rotate-90",
    br: "rotate-180",
    bl: "-rotate-90",
  }[position];

  const posClass = {
    tl: "top-2 left-2",
    tr: "top-2 right-2",
    br: "bottom-2 right-2",
    bl: "bottom-2 left-2",
  }[position];

  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={cn("absolute pointer-events-none", posClass, rotate, className)}
    >
      <path
        d="M2 20V6C2 3.79 3.79 2 6 2H20"
        stroke="#D95B32"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M6 14V8C6 6.9 6.9 6 8 6H14"
        stroke="#1C1F4A"
        strokeWidth="1.1"
        strokeOpacity="0.45"
        strokeLinecap="round"
      />
      <circle cx="8" cy="8" r="2" fill="#F6C33D" stroke="#1C1F4A" strokeWidth="1" />
    </svg>
  );
}

/** Hanging woven carpet tassels / fringe row */
export function RugFringe({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("w-full flex justify-around px-3 overflow-hidden", className)}
    >
      {Array.from({ length: 18 }).map((_, i) => (
        <div key={i} className="flex flex-col items-center">
          <span
            className="w-[2px] h-2.5 rounded-b-full"
            style={{
              backgroundColor: i % 3 === 0 ? "#D95B32" : i % 3 === 1 ? "#C9B390" : "#1E8C7F",
              opacity: i % 3 === 1 ? 0.9 : 0.7,
            }}
          />
          <span
            className="w-[4px] h-[4px] rounded-full -mt-[1px]"
            style={{
              backgroundColor: i % 2 === 0 ? "#F6C33D" : "#D9CBB3",
            }}
          />
        </div>
      ))}
    </div>
  );
}

/** Top marigold announcement ribbon */
export function BazaarMarquee() {
  const { t: c } = useText("common");
  const isMock = process.env.NEXT_PUBLIC_USE_MOCKS === "true";
  const items = isMock
    ? [
        c("bannerSample"),
        c("bannerHeritage"),
        c("bannerPlaces"),
        c("bannerCharts"),
      ]
    : [
        c("bannerHeritage"),
        c("bannerPhoto"),
        c("bannerDirect"),
        c("bannerWool"),
      ];

  const row = (prefix: string) => (
    <div className="flex items-center shrink-0">
      {items.map((text, idx) => (
        <span
          key={`${prefix}-${idx}`}
          className="inline-flex items-center gap-4 px-4 text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.12em] text-indigo whitespace-nowrap"
        >
          <span>{text}</span>
          <LotusGlyph
            className="w-3.5 h-3.5"
            color={idx % 2 === 0 ? "#C83E2B" : "#1E8C7F"}
          />
        </span>
      ))}
    </div>
  );

  return (
    <div
      role="region"
      aria-label={c("bannerLabel")}
      className="w-full h-7 bg-marigold border-b border-marigold-dark/40 overflow-hidden flex items-center select-none"
    >
      <div className="animate-marquee">
        {row("a")}
        {row("b")}
      </div>
    </div>
  );
}

export interface HeritageHeaderProps {
  onBack?: () => void;
  backLabel?: string;
  showSampleBadge?: boolean;
  rightSlot?: React.ReactNode;
}

/** Clean ivory editorial header with lotus-accented wordmark (inspired by 1.jpeg & 4.jpeg) */
export function HeritageHeader({
  onBack,
  backLabel,
  showSampleBadge = true,
  rightSlot,
}: HeritageHeaderProps) {
  const { t: c } = useText("common");
  const isMock = process.env.NEXT_PUBLIC_USE_MOCKS === "true";

  return (
    <header className="sticky top-0 z-30 bg-ivory/90 backdrop-blur-md border-b border-sand-border">
      <div className="max-w-lg mx-auto px-2 sm:px-4 h-14 flex items-center justify-between gap-1 sm:gap-2">
        <div className="sm:min-w-[72px] flex items-center">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              aria-label={backLabel ?? c("back")}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:-ml-2 rounded-lg text-sm font-semibold text-indigo hover:bg-sand-wash/80 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta"
            >
              <ArrowLeft className="w-4 h-4" strokeWidth={2.2} />
              <span className="hidden sm:inline">{backLabel ?? c("back")}</span>
            </button>
          ) : (
            <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-terracotta whitespace-nowrap hidden sm:inline">
              {c("region")}
            </span>
          )}
        </div>

        <Link
          href="/"
          className="group inline-flex flex-col items-center leading-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta rounded-lg px-1 sm:px-2 py-1"
        >
          <span className="relative font-display font-bold text-lg min-[360px]:text-xl tracking-[0.06em] text-indigo">
            KALA
            <span className="text-terracotta italic font-semibold tracking-normal">
              Setu
            </span>
            <span
              aria-hidden="true"
              className="absolute -top-0.5 right-0 w-1.5 h-1.5 rounded-full bg-rani transition-transform duration-300 group-hover:scale-125"
            />
          </span>
          <span className="text-[8px] font-bold uppercase tracking-[0.12em] text-indigo-muted mt-0.5 whitespace-nowrap hidden sm:inline">
            {c("tagline")}
          </span>
        </Link>

        <div className="sm:min-w-[72px] shrink-0 flex items-center justify-end gap-1">
          <Link
            href="/orders"
            aria-label={c("myOrders")}
            title={c("myOrders")}
            className="hidden min-[350px]:inline-flex min-h-11 min-w-9 items-center justify-center gap-1 rounded-lg text-[11px] font-bold text-indigo hover:bg-sand-wash/70 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta"
          >
            <ClipboardList className="w-5 h-5" strokeWidth={2.1} />
            <span className="hidden sm:inline">{c("myOrders")}</span>
          </Link>
          <LanguageButton />
          {rightSlot ?? ((showSampleBadge && isMock) ? <SampleBadge /> : (
            <Link
              href="/artisan"
              className="text-[11px] font-bold text-indigo hover:text-terracotta font-body-hindi transition-colors px-2 py-1 rounded-lg hover:bg-sand-wash/70 whitespace-nowrap"
            >
              {c("artisanShort")}
            </Link>
          ))}
        </div>
      </div>
    </header>
  );
}

const JOURNEY_STEPS = [
  { key: "upload", label: "stepUpload" },
  { key: "design", label: "stepDesign" },
  { key: "order", label: "stepOrder" },
  { key: "passport", label: "stepPassport" },
] as const;

export type JourneyStep = (typeof JOURNEY_STEPS)[number]["key"];

/** Compact woven-thread 4-step journey bar for customer pages */
export function JourneyStepper({ current }: { current: JourneyStep }) {
  const { t: c } = useText("common");
  const currentIdx = JOURNEY_STEPS.findIndex((s) => s.key === current);

  return (
    <nav
      aria-label={c("journey")}
      className="w-full max-w-md mx-auto px-4 pt-4 pb-1"
    >
      <ol className="flex items-center justify-between gap-1">
        {JOURNEY_STEPS.map((step, idx) => {
          const isComplete = idx < currentIdx;
          const isCurrent = idx === currentIdx;

          return (
            <li
              key={step.key}
              className={cn(
                "flex items-center",
                idx < JOURNEY_STEPS.length - 1 ? "flex-1" : "shrink-0"
              )}
            >
              <div className="flex flex-col items-center gap-1">
                <span
                  aria-current={isCurrent ? "step" : undefined}
                  className={cn(
                    "w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold transition-all duration-300 border-[1.5px]",
                    isComplete &&
                      "bg-peacock border-peacock text-ivory shadow-[0_2px_6px_-1px_rgba(30,140,127,0.4)]",
                    isCurrent &&
                      "bg-terracotta border-terracotta text-ivory shadow-[0_0_0_4px_rgba(217,91,50,0.18)]",
                    !isComplete &&
                      !isCurrent &&
                      "bg-ivory border-sand-line text-indigo-muted"
                  )}
                >
                  {isComplete ? (
                    <Check className="w-3.5 h-3.5" strokeWidth={3} />
                  ) : (
                    idx + 1
                  )}
                </span>
                <span
                  className={cn(
                    "text-[10px] font-bold uppercase tracking-[0.06em] whitespace-nowrap",
                    isCurrent
                      ? "text-terracotta"
                      : isComplete
                      ? "text-peacock-dark"
                      : "text-indigo-muted"
                  )}
                >
                  {c(step.label)}
                </span>
              </div>
              {idx < JOURNEY_STEPS.length - 1 && (
                <div
                  aria-hidden="true"
                  className={cn(
                    "h-[2px] flex-1 mx-1.5 -mt-4 rounded-full transition-colors duration-500",
                    idx < currentIdx ? "bg-peacock" : "bg-sand-border"
                  )}
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** Subtle heritage footer with UP textile note & artisan portal shortcut */
export function HeritageFooter() {
  const { t: c } = useText("common");
  return (
    <footer className="mt-auto border-t border-sand-border/80 bg-ivory/60">
      <div className="max-w-md mx-auto px-4 py-5 flex flex-col items-center gap-2 text-center">
        <div className="flex items-center gap-2 text-xs font-semibold text-indigo-muted">
          <LotusGlyph className="w-3.5 h-3.5" color="#D95B32" />
          <span>{c("footerNote")}</span>
          <LotusGlyph className="w-3.5 h-3.5" color="#1E8C7F" />
        </div>
        <div className="flex items-center gap-3 text-[11px] font-semibold">
          <Link
            href="/"
            className="text-indigo-muted hover:text-terracotta transition-colors"
          >
            {c("newDesign")}
          </Link>
          <span className="text-sand-line" aria-hidden="true">•</span>
          <Link
            href="/orders"
            className="text-indigo-muted hover:text-terracotta transition-colors"
          >
            {c("myOrders")}
          </Link>
          <span className="text-sand-line" aria-hidden="true">•</span>
          <Link
            href="/artisan"
            className="text-indigo hover:text-terracotta font-body-hindi transition-colors"
          >
            {c("artisanPortal")}
          </Link>
        </div>
      </div>
    </footer>
  );
}
