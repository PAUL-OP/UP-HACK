"use client";

import { useCallback, useEffect, useState } from "react";

import { ApiError, getOrder, type Order } from "./artisanApi";
import type { MessageKey } from "./language";
import { useAccount } from "../market/account";

/** What to show when orders could not be loaded. */
export function loadProblem(error: unknown): MessageKey {
  return error instanceof ApiError && error.problem === "notFound" ? "errorNotFound" : "errorNetwork";
}

/** What to show when a quote could not be sent. */
export function sendProblem(error: unknown): MessageKey {
  const problem = error instanceof ApiError ? error.problem : "network";
  if (problem === "stale") return "errorStale";
  if (problem === "rejected") return "errorRejected";
  if (problem === "notFound") return "errorNotFound";
  // The quote may have arrived although the reply did not, so do not say "not sent".
  return "errorUnsure";
}

/** Load one order, with a way to try again. */
export function useOrder(id: string) {
  const [order, setOrder] = useState<Order | null>(null);
  const [problem, setProblem] = useState<MessageKey | null>(null);
  const [attempt, setAttempt] = useState(0);
  const account = useAccount().state; // somebody else's orders after signing in or out

  useEffect(() => {
    let current = true;
    setProblem(null);
    getOrder(id).then(
      (loaded) => current && setOrder(loaded),
      (error) => current && setProblem(loadProblem(error)),
    );
    return () => {
      current = false;
    };
  }, [id, attempt, account]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const show = useCallback((next: Order) => setOrder(next), []);
  // While another order is loading, never show the previous one.
  return { order: order?.id === id ? order : null, problem, retry, show };
}
