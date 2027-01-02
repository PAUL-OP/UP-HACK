"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";

import { useAccount } from "../../../../../components/market/account";
import { NeedAccount } from "../../../../../components/market/SignIn";
import { BackLink } from "../../../../../components/voice/ScreenParts";
import { GroupPage } from "../../../../../components/wool/GroupPage";

/** One wool group, for its members only. */
export default function WoolGroupPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const off = useAccount().state === "off";
  useEffect(() => {
    if (off) router.replace("/artisan/wool"); // no accounts here: the sample page
  }, [off, router]);
  if (off) return null;
  return (
    <div className="flex flex-col gap-4">
      <BackLink href="/artisan/wool" />
      <NeedAccount role="artisan"><GroupPage id={id} /></NeedAccount>
    </div>
  );
}
