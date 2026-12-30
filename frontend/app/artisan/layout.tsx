import type { Metadata } from "next";
import type { ReactNode } from "react";

import { ArtisanShell } from "../../components/voice/ArtisanShell";
import hi from "../../messages/hi.json";

export const metadata: Metadata = { title: hi.artisan.appName };

export default function ArtisanLayout({ children }: { children: ReactNode }) {
  return <ArtisanShell>{children}</ArtisanShell>;
}
