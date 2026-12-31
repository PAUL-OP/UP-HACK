"use client";

import { useState, type FormEvent, type ReactNode } from "react";

import { readText } from "../voice/quote";
import { CARD, MAIN_BUTTON, OTHER_BUTTON } from "../voice/ScreenParts";
import { askNewPassword, reloadAccount, signIn, signOut, signUp, useAccount } from "./account";
import { change, type Profile } from "./api";
import { Failed, Notice, useAction, useMarket, Waiting, Wrong, type Key } from "./parts";

const FORM = `mx-auto flex w-full max-w-md flex-col gap-5 p-5 ${CARD}`;
const FIELD = "mt-1.5 w-full rounded-xl border-2 border-[var(--color-indigo-muted)] bg-ivory px-3.5 py-3 text-lg";

export function Field({ label, note, children }: { label: string; note?: string; children: ReactNode }) {
  return (
    <label className="block text-lg font-semibold">
      {label}
      {children}
      {note && <span className="mt-1 block text-sm font-normal text-[var(--color-indigo-muted)]">{note}</span>}
    </label>
  );
}

type Role = Profile["role"];

/** Shows children only to a signed-in person with the right role. The server checks it again. */
export function NeedAccount({ role, children }: { role?: Role; children: ReactNode }) {
  const { t } = useMarket();
  const who = useAccount();
  if (who.state === "loading") return <Waiting />;
  if (who.state === "off") return <Notice>{t("errNotSetUp")}</Notice>;
  if (who.state === "problem") return <Failed code={who.code} again={reloadAccount} />;
  if (who.state === "out") return <SignIn />;
  if (!who.profile) return <Finish role={role} />;
  if (role && who.profile.role !== role) {
    return (
      <div className={FORM}>
        <p className="text-lg">{t(role === "artisan" ? "needArtisan" : "needCustomer")}</p>
        <button type="button" onClick={signOut} className={OTHER_BUTTON}>{t("signOut")}</button>
      </div>
    );
  }
  return children;
}

const RESULT: Record<string, Key> = {
  checkEmail: "authCheckEmail", wrongLogin: "authWrong", weakPassword: "authWeak", emailUsed: "authUsed", unavailable: "errUnavailable",
};

function SignIn() {
  const { t } = useMarket();
  const [mode, setMode] = useState<"in" | "up" | "forgot">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Key | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setMessage("authEmail");
    if (mode !== "forgot" && password.length < 8) return setMessage("authWeak");
    setBusy(true);
    setMessage(null);
    const result = await (mode === "forgot" ? askNewPassword(email.trim()) : (mode === "in" ? signIn : signUp)(email.trim(), password));
    setBusy(false);
    if (result !== "ok") setMessage(RESULT[result]);
    else if (mode === "forgot") setMessage("authSent"); // the same whether the account exists or not
  }
  function open(next: typeof mode) {
    setMode(next);
    setMessage(null);
  }

  return (
    <form onSubmit={onSubmit} noValidate className={FORM}>
      <h2 className="text-2xl font-bold">{t(mode === "in" ? "signIn" : mode === "up" ? "signUp" : "forgot")}</h2>
      <Field label={t("email")}>
        <input name="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={FIELD} />
      </Field>
      {mode !== "forgot" && (
        <Field label={t("password")} note={mode === "up" ? t("passwordNote") : undefined}>
          <input name="password" type="password" autoComplete={mode === "in" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} className={FIELD} />
        </Field>
      )}
      {message && <p role="alert" className="text-base font-semibold text-coral">{t(message)}</p>}
      <button type="submit" disabled={busy} className={MAIN_BUTTON}>{t(mode === "in" ? "signIn" : mode === "up" ? "signUp" : "sendLink")}</button>
      <button type="button" onClick={() => open(mode === "in" ? "up" : "in")} className={OTHER_BUTTON}>{t(mode === "in" ? "newHere" : "haveAccount")}</button>
      {mode === "in" && <button type="button" onClick={() => open("forgot")} className="min-h-11 text-base underline underline-offset-4">{t("forgot")}</button>}
    </form>
  );
}

/** Once after signing up: customer or artisan, name and town. Nothing else is asked. */
function Finish({ role }: { role?: Role }) {
  const { t } = useMarket();
  const [chosen, setChosen] = useState<Role | null>(role ?? null);
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [bad, setBad] = useState(false);
  const { busy, code, run } = useAction();

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const values = { role: chosen, name: readText(name), city: readText(city) };
    setBad(!values.role || !values.name || !values.city);
    if (!busy && values.role && values.name && values.city) run(async () => {
      await change("POST", "/me", values);
      await reloadAccount();
    });
  }
  return (
    <form onSubmit={onSubmit} noValidate className={FORM}>
      <h2 className="text-2xl font-bold">{t("finishTitle")}</h2>
      <fieldset>
        <legend className="text-lg font-semibold">{t("iAm")}</legend>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {(["customer", "artisan"] as const).map((value) => (
            <label key={value} className="flex min-h-14 cursor-pointer items-center gap-2 rounded-xl border-2 border-sand-line px-3 text-lg has-checked:border-[var(--color-terracotta-dark)] has-checked:bg-terracotta-soft">
              <input type="radio" name="role" checked={chosen === value} onChange={() => setChosen(value)} className="size-5 shrink-0 accent-[var(--color-terracotta-dark)]" />
              {t(value === "customer" ? "roleCustomer" : "roleArtisan")}
            </label>
          ))}
        </div>
        <p className="mt-1 text-sm text-[var(--color-indigo-muted)]">{t("roleNote")}</p>
      </fieldset>
      <Field label={t("yourName")}><input name="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={FIELD} /></Field>
      <Field label={t("yourCity")} note={t("cityNote")}><input name="city" autoComplete="address-level2" value={city} onChange={(e) => setCity(e.target.value)} className={FIELD} /></Field>
      {bad && <p role="alert" className="text-base font-semibold text-coral">{t("finishBad")}</p>}
      <Wrong code={code} />
      <button type="submit" disabled={busy} className={MAIN_BUTTON}>{t("save")}</button>
      <button type="button" onClick={signOut} className={OTHER_BUTTON}>{t("signOut")}</button>
    </form>
  );
}
