"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, Clock, IndianRupee, MessageSquareText } from "lucide-react";
import { useOrderState } from "@/lib/order-context";
import { getOrder, isNotFound } from "@/lib/api";
import { useMyOrders } from "@/lib/my-orders";
import {
  Button,
  Card,
  ErrorBox,
  HeritageFooter,
  HeritageHeader,
  JourneyStepper,
  LotusGlyph,
} from "@/components/ui";
import { CarpetPreview } from "@/components/chart/KnotChart";
import { ArtisanIntro } from "@/components/voice/ArtisanIntro";
import { useText } from "@/components/voice/language";

const POLLING_INTERVAL = 5000; // 5 seconds

export default function StatusPage() {
  // Next.js needs Suspense because the address is only known in the browser.
  return (
    <Suspense>
      <OrderStatus />
    </Suspense>
  );
}

function OrderStatus() {
  const { t } = useText("status");
  const { t: c } = useText("common");
  const router = useRouter();
  const { state, dispatch } = useOrderState();
  const myOrders = useMyOrders();
  const [missingId, setMissingId] = useState<string>();

  // The order in the address, else the current one, else this browser's latest.
  const orderId = useSearchParams().get("order") ?? state.order?.id ?? myOrders?.[0];

  useEffect(() => {
    if (!orderId) return;

    const fetchOrder = async () => {
      const result = await getOrder(orderId);

      if ("error" in result) {
        if (isNotFound(result)) setMissingId(orderId);
        dispatch({
          type: "setError",
          payload: "status",
        });
      } else {
        dispatch({ type: "setOrder", payload: result });

        // If order is accepted, navigate to passport page
        if (result.status === "accepted") {
          dispatch({ type: "proceedToPassport" });
          router.push(`/passport/${result.id}`);
        }
      }
    };

    fetchOrder();
    const interval = setInterval(fetchOrder, POLLING_INTERVAL);

    return () => clearInterval(interval);
  }, [orderId, router, dispatch]);

  const order = state.order?.id === orderId ? state.order : undefined;
  if (!order) {
    const isLoading = orderId ? missingId !== orderId : myOrders === undefined;
    return (
      <div className="min-h-[100dvh] bg-parchment text-indigo-ink flex flex-col">
        <HeritageHeader onBack={() => router.push("/")} />
        <main className="flex-1 flex items-center justify-center p-4">
          <Card
            className="w-full max-w-sm p-6 text-center space-y-4 animate-fade-up"
          >
            <div className="w-12 h-12 mx-auto rounded-full bg-marigold-soft border border-marigold flex items-center justify-center">
              <LotusGlyph className="w-6 h-6" color="#D95B32" />
            </div>
            <p role="status" className="text-sm text-indigo-muted">
              {isLoading ? t("loading") : orderId ? t("missing") : t("none")}
            </p>
            {isLoading && state.error && (
              <p role="alert" className="text-sm font-semibold text-indigo">{t("failed")}</p>
            )}
            {!isLoading && (
              <Button onClick={() => router.push("/create")} className="w-full">
                {c("startOver")}
              </Button>
            )}
          </Card>
        </main>
        <HeritageFooter />
      </div>
    );
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "requested":
        return "bg-marigold-soft text-indigo border border-marigold-dark/40";
      case "quoted":
        return "bg-rani-soft text-rani border border-rani/35";
      case "accepted":
        return "bg-peacock-soft text-peacock-dark border border-peacock/40";
      default:
        return "bg-sand-wash text-indigo border border-sand-line";
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "requested":
        return t("requested");
      case "quoted":
        return t("quoted");
      case "accepted":
        return t("accepted");
      default:
        return status.charAt(0).toUpperCase() + status.slice(1);
    }
  };

  const handleAccept = async () => {
    if (!order.id || order.status !== "quoted") return;

    dispatch({ type: "proceedToAccept" });
    router.push(`/accept/${order.id}`);
  };

  const handleBack = () => {
    router.back();
  };

  const stepIndex =
    order.status === "accepted" ? 2 : order.status === "quoted" ? 1 : 0;

  return (
    <div className="min-h-[100dvh] bg-parchment text-indigo-ink flex flex-col overflow-x-clip">
      <HeritageHeader onBack={handleBack} />
      <JourneyStepper current="order" />

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center px-4 sm:px-6 pt-4 pb-12">
        <div className="w-full max-w-md md:max-w-3xl lg:max-w-6xl space-y-5">
          {/* Heading */}
          <div className="text-center space-y-1.5 animate-fade-up">
            <h1 className="font-display font-bold text-[30px] sm:text-[34px] leading-[1.12] text-indigo">
              {t("title")}
            </h1>
            <p className="text-sm text-indigo-muted">
              {t("intro")}
            </p>
          </div>

          <div className={order.chart ? "flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-8" : "mx-auto max-w-xl"}>
          {order.chart && (
            <Card className="order-last p-4 sm:p-6 lg:order-none">
              <div className="mx-auto max-w-sm"><CarpetPreview chart={order.chart} /></div>
            </Card>
          )}
          <div className="space-y-5">
          {/* Status Hero + 3-Step Order Tracker */}
          <div className="animate-fade-up stagger-1">
            <Card variant="heritage" className="p-5 sm:p-6 space-y-5">
              <div className="text-center space-y-2.5">
                <div
                  className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-[0.06em] ${getStatusColor(
                    order.status
                  )}`}
                >
                  {order.status === "requested" && (
                    <span className="w-2 h-2 rounded-full bg-terracotta animate-pulse-lotus" />
                  )}
                  {getStatusLabel(order.status)}
                </div>

                <p className="text-xs text-indigo-muted flex items-center justify-center gap-1.5 tabular-nums">
                  <Clock className="w-3.5 h-3.5" />
                  {c("updated", { time: new Date().toLocaleTimeString("en-IN", { hour12: false }) })}
                </p>
              </div>

              {/* 3-Step Heritage Stepper */}
              <div className="grid grid-cols-3 gap-2 pt-1">
                {[
                  { label: t("stepRequested"), icon: MessageSquareText },
                  { label: t("stepQuoted"), icon: IndianRupee },
                  { label: t("stepAccepted"), icon: Check },
                ].map((s, idx) => {
                  const done = idx < stepIndex || (idx === 2 && order.status === "accepted");
                  const active = idx === stepIndex && order.status !== "accepted";
                  return (
                    <div
                      key={s.label}
                      className={`rounded-xl border p-2.5 text-center transition-all duration-300 ${
                        done
                          ? "bg-peacock-soft border-peacock/40 text-peacock-dark"
                          : active
                          ? "bg-marigold-soft border-marigold-dark/45 text-indigo shadow-sm"
                          : "bg-parchment border-sand-border text-indigo-muted/70"
                      }`}
                    >
                      <div
                        className={`w-7 h-7 mx-auto rounded-full flex items-center justify-center mb-1 ${
                          done
                            ? "bg-peacock text-ivory"
                            : active
                            ? "bg-marigold text-indigo"
                            : "bg-sand-wash text-indigo-muted"
                        }`}
                      >
                        <s.icon className="w-3.5 h-3.5" strokeWidth={2.3} />
                      </div>
                      <span className="text-[11px] font-bold block">
                        {s.label}
                      </span>
                    </div>
                  );
                })}
              </div>

              {order.status === "requested" && (
                <div className="rounded-xl bg-parchment border border-dashed border-sand-line px-3.5 py-2.5 text-center text-xs text-indigo-muted flex items-center justify-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-marigold-dark animate-pulse-lotus" />
                  <span>{t("waiting")}</span>
                </div>
              )}
            </Card>
          </div>

          {state.error && (
            <ErrorBox
              title={t("failedTitle")}
              message={t("failed")}
              onRetry={() => {}}
            />
          )}

          {/* Order Details */}
          <div className="animate-fade-up stagger-2">
            <Card className="p-5 sm:p-6 space-y-4">
              <h2 className="text-xl font-display font-bold text-indigo">
                {t("details")}
              </h2>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-parchment border border-sand-border p-3.5">
                  <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-indigo-muted">
                    {t("budget")}
                  </p>
                  <p className="text-lg font-bold text-indigo tabular-nums mt-0.5">
                    ₹{order.budget_inr.toLocaleString()}
                  </p>
                </div>
                <div className="rounded-xl bg-parchment border border-sand-border p-3.5">
                  <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-indigo-muted">
                    {t("deadline")}
                  </p>
                  <p className="text-lg font-bold text-indigo tabular-nums mt-0.5">
                    {c(order.deadline_days === 1 ? "oneDay" : "daysValue", { days: order.deadline_days })}
                  </p>
                </div>
              </div>

              {order.quote && (
                <div className="animate-stamp-in">
                  <div className="rounded-2xl bg-peacock-soft/80 border-[1.5px] border-peacock/40 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display font-bold text-lg text-indigo">
                        {t("quote")}
                      </h3>
                      <span className="text-[10px] font-bold uppercase tracking-[0.08em] px-2 py-0.5 rounded-full bg-peacock text-ivory">
                        {t("ready")}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="bg-ivory rounded-xl p-3 border border-peacock/20">
                        <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-indigo-muted">
                          {t("price")}
                        </p>
                        <p className="text-xl font-bold text-peacock-dark tabular-nums mt-0.5">
                          ₹{order.quote.price_inr.toLocaleString()}
                        </p>
                      </div>
                      <div className="bg-ivory rounded-xl p-3 border border-peacock/20">
                        <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-indigo-muted">
                          {t("days")}
                        </p>
                        <p className="text-xl font-bold text-peacock-dark tabular-nums mt-0.5">
                          {c(order.quote.days === 1 ? "oneDay" : "daysValue", { days: order.quote.days })}
                        </p>
                      </div>
                    </div>
                    <ArtisanIntro artisan={order.quote.artisan} />
                  </div>
                </div>
              )}
            </Card>
          </div>

          <div className="flex gap-3 animate-fade-up stagger-3">
            <Button variant="secondary" onClick={handleBack} className="flex-1">
              {c("back")}
            </Button>
            {order.status === "quoted" && (
              <Button
                variant="primary"
                onClick={handleAccept}
                className="flex-[1.35]"
              >
                <Check className="w-4 h-4" strokeWidth={2.6} />
                {t("accept")}
              </Button>
            )}
          </div>

          <div className="animate-fade-up stagger-4">
            <Card variant="sand" className="p-4 text-center space-y-1">
              <h3 className="font-display font-bold text-base text-indigo">
                {t("nextTitle")}
              </h3>
              <p className="text-xs sm:text-sm text-indigo-muted leading-relaxed">
                {t("next")}
              </p>
            </Card>
          </div>
          </div>
          </div>
        </div>
      </main>

      <HeritageFooter />
    </div>
  );
}
