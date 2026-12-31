"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import { setPassword, useAccount } from "@/components/market/account";
import { Notice, useMarket, Waiting } from "@/components/market/parts";
import { Field } from "@/components/market/SignIn";
import { CARD, MAIN_BUTTON } from "@/components/voice/ScreenParts";

/** The link in the "forgot password" email opens this page, already signed in. */
export default function ResetPage() {
  const { t } = useMarket();
  const who = useAccount();
  const [password, setText] = useState("");
  const [result, setResult] = useState<"ok" | "authWeak" | "errUnavailable" | null>(null);
  const [busy, setBusy] = useState(false);
  if (who.state === "loading") return <Waiting />;
  if (who.state === "off") return <Notice>{t("errNotSetUp")}</Notice>;
  if (who.state === "out") return <Notice>{t("linkOld")} <Link href="/account" className="font-semibold underline">{t("myAccount")}</Link></Notice>;
  if (result === "ok") {
    return (
      <div role="status" className={`mx-auto flex w-full max-w-md flex-col gap-4 p-5 ${CARD}`}>
        <p className="text-xl font-bold">{t("passwordSaved")}</p>
        <Link href="/account" className={MAIN_BUTTON}>{t("myAccount")}</Link>
      </div>
    );
  }
  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (password.length < 8) return setResult("authWeak");
    setBusy(true);
    const done = await setPassword(password);
    setResult(done === "ok" ? "ok" : done === "weakPassword" ? "authWeak" : "errUnavailable");
    setBusy(false);
  }
  return (
    <form onSubmit={onSubmit} noValidate className={`mx-auto flex w-full max-w-md flex-col gap-5 p-5 ${CARD}`}>
      <h1 className="text-2xl font-bold">{t("newPassword")}</h1>
      <Field label={t("password")} note={t("passwordNote")}>
        <input name="password" type="password" autoComplete="new-password" value={password} onChange={(e) => setText(e.target.value)} className="mt-1.5 w-full rounded-xl border-2 border-[var(--color-indigo-muted)] bg-ivory px-3.5 py-3 text-lg" />
      </Field>
      {result && <p role="alert" className="text-base font-semibold text-coral">{t(result)}</p>}
      <button type="submit" disabled={busy} className={MAIN_BUTTON}>{t("save")}</button>
    </form>
  );
}
