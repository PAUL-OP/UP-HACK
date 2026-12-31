"use client";

import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";
import { buttonVariants } from "../ui/Button";
import { CARD, MAIN_BUTTON, OTHER_BUTTON } from "../voice/ScreenParts";

// The app has two sets of sizes. Customer pages (upload, design, request, status) are a
// 448 px column with small text. Artisan pages are large, for people who read little.
// The marketplace uses the set of the side it is on. No other sizes are made up here.

const CUSTOMER = {
  pad: "p-5",
  title: "font-display text-xl font-bold", // of a card or a part of the page
  // The names follow the artisan's sizes, from small to large.
  tiny: "text-xs",
  small: "text-sm",
  text: "text-sm",
  large: "text-base",
  big: "text-xl",
  label: "mb-1.5 block text-[11px] font-bold tracking-[0.08em] text-indigo uppercase",
  input: "min-h-[46px] w-full rounded-xl border-[1.5px] border-sand-line bg-ivory px-3.5 text-base font-normal text-indigo",
  area: "w-full rounded-xl border-[1.5px] border-sand-line bg-ivory px-3.5 py-2.5 text-base font-normal text-indigo",
  tick: "size-5",
  main: cn(buttonVariants(), "w-full bg-terracotta-dark text-center"),
  other: cn(buttonVariants({ variant: "secondary" }), "w-full text-center"),
  accept: cn(buttonVariants({ variant: "accept" }), "w-full bg-peacock-dark"),
  danger: cn(buttonVariants({ variant: "accept" }), "w-full bg-coral shadow-none hover:bg-coral"),
};
type Look = typeof CUSTOMER;

const ARTISAN: Look = {
  pad: "p-4",
  title: "text-xl font-bold",
  tiny: "text-sm",
  small: "text-base",
  text: "text-lg",
  large: "text-xl",
  big: "text-2xl",
  label: "mb-1.5 block text-lg font-semibold",
  input: "w-full rounded-xl border-2 border-[var(--color-indigo-muted)] bg-ivory px-3.5 py-3 text-lg font-normal",
  area: "w-full rounded-xl border-2 border-[var(--color-indigo-muted)] bg-ivory px-3.5 py-3 text-lg font-normal",
  tick: "size-6",
  main: MAIN_BUTTON,
  other: OTHER_BUTTON,
  accept: "min-h-16 w-full rounded-2xl bg-forest text-xl font-bold text-white disabled:opacity-60",
  danger: "min-h-14 w-full rounded-2xl bg-coral text-lg font-bold text-white disabled:opacity-60",
};

export { CARD };
export const useIsArtisanSide = () => usePathname()?.startsWith("/artisan") ?? false;
export const useLook = (): Look => (useIsArtisanSide() ? ARTISAN : CUSTOMER);
