"use client";

import { isArtisan, useAccount } from "../../../components/market/account";
import { USE_MOCKS } from "../../../components/voice/artisanApi";
import { Loading } from "../../../components/voice/ScreenParts";
import { MyWool } from "../../../components/wool/MyWool";
import { SampleWool } from "../../../components/wool/SampleWool";

/** A signed-in karigar sees their own wool. Everybody else sees the page with sample prices. */
export default function WoolPage() {
  const who = useAccount();
  if (!USE_MOCKS && who.state === "loading") return <Loading />;
  return !USE_MOCKS && isArtisan(who) ? <MyWool /> : <SampleWool />;
}
