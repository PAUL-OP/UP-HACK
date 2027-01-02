import { HandHeart, Landmark, Package, Spool, Store, UserRound, type LucideIcon } from "lucide-react";

import { MARKET_ON } from "@/lib/market-on";
import type { MessageKey } from "./language";

/** Everything on the artisan side except the orders. The home page, the menu at the side and "more" all use this list. */
export type Tool = { href: string; icon: LucideIcon; title: MessageKey; text: MessageKey; local?: boolean };
export const TOOL_GROUPS: { id: string; title: MessageKey; tools: Tool[] }[] = [
  {
    id: "business", title: "businessTitle", tools: [
      { href: "/artisan/shop", icon: Store, title: "menuShop", text: "menuShopText", local: !MARKET_ON },
      { href: "/artisan/products", icon: Package, title: "menuProducts", text: "menuProductsText", local: !MARKET_ON },
      { href: "/artisan/profile", icon: UserRound, title: "menuProfile", text: "menuProfileText" },
    ],
  },
  {
    id: "opportunities", title: "groupOpportunities", tools: [
      { href: "/artisan/wool", icon: Spool, title: "menuWool", text: "menuWoolText" }, // Lakshya's page
      { href: "/artisan/opportunities", icon: Landmark, title: "menuOpportunities", text: "menuOpportunitiesText" }, // Pranjal's page
    ],
  },
  ...(MARKET_ON ? [{
    id: "learning", title: "groupLearning", tools: [{ href: "/artisan/workshops", icon: HandHeart, title: "menuWorkshops", text: "menuWorkshopsText" }],
  } as const].map((group) => ({ ...group, tools: [...group.tools] })) : []),
];
