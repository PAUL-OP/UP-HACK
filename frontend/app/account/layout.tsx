import type { ReactNode } from "react";

import { MarketShell } from "@/components/market/MarketShell";

export default function Layout({ children }: { children: ReactNode }) {
  return <MarketShell>{children}</MarketShell>;
}
