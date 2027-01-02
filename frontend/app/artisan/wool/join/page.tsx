"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

import { useAccount } from "../../../../components/market/account";
import { NeedAccount } from "../../../../components/market/SignIn";
import { BackLink, CARD, MAIN_BUTTON } from "../../../../components/voice/ScreenParts";
import { isNotReady, TextInput, useChange, useWool, Wrong, type Group } from "../../../../components/wool/kit";

/** Join a wool group. The link from WhatsApp brings the code along. */
export default function JoinPage() {
  const { t } = useWool();
  const router = useRouter();
  const who = useAccount();
  const off = who.state === "off";
  useEffect(() => {
    if (off) router.replace("/artisan/wool"); // no accounts here: the sample page
  }, [off, router]);
  if (off) return null;
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4">
      <div><BackLink href="/artisan/wool" /><h1 className="text-3xl font-bold">{t("join")}</h1></div>
      <NeedAccount role="artisan"><JoinForm /></NeedAccount>
    </div>
  );
}

function JoinForm() {
  const { t } = useWool();
  const router = useRouter();
  const [code, setCode] = useState(useSearchParams().get("code")?.slice(0, 20) ?? "");
  const [bad, setBad] = useState(false);
  const { busy, code: wrong, send } = useChange<Group>((group) => router.replace(`/artisan/wool/groups/${group.id}`), () => {});
  useEffect(() => {
    if (isNotReady(wrong ?? undefined)) router.replace("/artisan/wool");
  }, [wrong, router]);
  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const clean = code.replace(/[^A-Za-z0-9]/g, "");
    setBad(clean.length !== 8);
    if (clean.length === 8) send("POST", "/wool-groups/join", { code: clean });
  }
  return (
    <form onSubmit={onSubmit} noValidate className={`flex flex-col gap-5 p-4 ${CARD}`}>
      <TextInput name="code" label={t("code")} value={code} onChange={(text) => setCode(text.toUpperCase())} hint={t("codeHint")} max={20} />
      <p className="rounded-xl bg-sand-wash p-3 text-lg">{t("joinPrivacy")}</p>
      <Wrong text={bad ? "badCode" : null} code={bad ? null : wrong} />
      <button type="submit" disabled={busy} className={MAIN_BUTTON}>{t(busy ? "sending" : "joinNow")}</button>
    </form>
  );
}
