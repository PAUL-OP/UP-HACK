import { readFileSync } from "node:fs";
import { join } from "node:path";

import { MARKET_ON } from "@/lib/market-on";

// Made once, when the site is built.
export const dynamic = "force-static";

const SHELLS = ["/", "/create", "/orders", "/artisan", "/artisan/orders", "/artisan/more", "/artisan/opportunities", ...(MARKET_ON ? ["/market", "/account"] : [])];

export function GET() {
  const version = process.env.VERCEL_GIT_COMMIT_SHA || Date.now().toString(36);
  const code = readFileSync(join(process.cwd(), "components/pwa/worker.js"), "utf8")
    .replace("__VERSION__", version)
    .replace("__SHELLS__", JSON.stringify(SHELLS));
  return new Response(code, {
    headers: { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-cache, max-age=0" },
  });
}
