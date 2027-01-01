"use client";

import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";

import { useProfile as usePhoneProfile } from "../voice/useProfile";
import { forgetDrafts } from "../voice/draft";
import type { Profile as QuoteProfile } from "../voice/quote";
import { codeOf, get, type Profile, type Shop } from "./api";

// Who is signed in, for the whole site. Supabase keeps the session and the password;
// this app never sees more than the token.

export type Account =
  | { state: "loading" }
  | { state: "off" } // Supabase is not set up in this version
  | { state: "out" }
  | { state: "problem"; code: string }
  | { state: "in"; id: string; email: string; profile: Profile | null; shop: Shop | null };

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const START: Account = { state: "loading" };

let client: SupabaseClient | null = null;
let account: Account = START;
let started = false;
let run = 0;
const listeners = new Set<() => void>();

function set(next: Account) {
  account = next;
  listeners.forEach((listener) => listener());
}

async function load(session: Session | null) {
  const mine = ++run;
  if (!session) return set({ state: "out" });
  try {
    const me = await get<{ profile: Profile | null; shop: Shop | null }>("/me");
    if (mine === run) set({ state: "in", id: session.user.id, email: session.user.email ?? "", ...me });
  } catch (error) {
    if (mine !== run) return;
    if (codeOf(error) === "signed_out") return set({ state: "out" });
    if (account.state === "in" && account.id === session.user.id) return; // the connection is gone, not the person
    set({ state: "problem", code: codeOf(error) });
  }
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  if (!URL || !KEY) return set({ state: "off" });
  client = createClient(URL, KEY);
  client.auth.onAuthStateChange((event, session) => {
    const same = account.state === "in" && account.id === session?.user.id;
    if (event === "TOKEN_REFRESHED" || (event === "SIGNED_IN" && same)) return; // the same person, nothing new
    if (!session && account.state === "in") forgetDrafts(); // the next person on this phone must not see them
    setTimeout(() => load(session)); // Supabase must finish its own work first
  });
}

export function useAccount(): Account {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      start();
      return () => listeners.delete(listener);
    },
    () => account,
    () => START,
  );
}

/** The account as soon as it is known. */
export function accountReady(): Promise<Account> {
  start();
  return new Promise((resolve) => {
    const check = () => {
      if (account.state === "loading") return;
      listeners.delete(check);
      resolve(account);
    };
    listeners.add(check);
    check();
  });
}

export async function token(): Promise<string | null> {
  start();
  return client ? ((await client.auth.getSession()).data.session?.access_token ?? null) : null;
}

/** Read the profile and shop again after a change. */
export async function reloadAccount() {
  if (client) await load((await client.auth.getSession()).data.session);
}

export function signedOut() {
  client?.auth.signOut({ scope: "local" });
}

type Result = "ok" | "checkEmail" | "wrongLogin" | "weakPassword" | "emailUsed" | "unavailable";
const RESULTS: Record<string, Result> = {
  invalid_credentials: "wrongLogin", email_not_confirmed: "checkEmail", weak_password: "weakPassword",
  user_already_exists: "emailUsed", email_exists: "emailUsed",
};
const read = (error: { code?: string } | null): Result => (error ? (RESULTS[error.code ?? ""] ?? "unavailable") : "ok");

export async function signIn(email: string, password: string): Promise<Result> {
  return client ? read((await client.auth.signInWithPassword({ email, password })).error) : "unavailable";
}

export async function signUp(email: string, password: string): Promise<Result> {
  if (!client) return "unavailable";
  const { data, error } = await client.auth.signUp({ email, password });
  return error ? read(error) : data.session ? "ok" : "checkEmail";
}

export async function signOut() {
  await client?.auth.signOut({ scope: "local" }); // other devices stay signed in
}

export async function askNewPassword(email: string): Promise<Result> {
  if (!client) return "unavailable";
  return read((await client.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/account/reset` })).error);
}

export async function setPassword(password: string): Promise<Result> {
  return client ? read((await client.auth.updateUser({ password })).error) : "unavailable";
}

export const isArtisan = (who: Account) => who.state === "in" && who.profile?.role === "artisan";

/** The artisan's details: from the account, or from this phone in the demo without an account. */
export function useArtisanProfile(): QuoteProfile | null | undefined {
  const who = useAccount();
  const phone = usePhoneProfile();
  if (who.state === "loading") return undefined;
  if (who.state !== "in" || !who.shop) return phone;
  return { name: who.shop.name, place: who.shop.place, experience_years: who.shop.experience_years ?? 0 };
}
