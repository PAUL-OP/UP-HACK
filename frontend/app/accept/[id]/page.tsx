"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Check, CheckCircle2, Sparkles } from "lucide-react";
import { useOrderState } from "@/lib/order-context";
import { acceptOrder, getOrder } from "@/lib/api";
import {
  Button,
  Card,
  ErrorBox,
  HeritageFooter,
  HeritageHeader,
  JourneyStepper,
  RugCorner,
  Skeleton,
} from "@/components/ui";
import { CarpetPreview } from "@/components/chart/KnotChart";
import { ArtisanIntro } from "@/components/voice/ArtisanIntro";
import { useText } from "@/components/voice/language";

export default function AcceptPage() {
  const { t } = useText("accept");
  const { t: c } = useText("common");
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { state, dispatch } = useOrderState();
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [localOrder, setLocalOrder] = useState(state.order);

  useEffect(() => {
    // Fetch order from API if not already in state (handles direct URL navigation)
    if (!state.order?.id && params.id) {
      const fetchOrder = async () => {
        const result = await getOrder(params.id);
        if ("error" in result) {
          dispatch({
            type: "setError",
            payload: t("failed"),
          });
        } else {
          setLocalOrder(result);
          dispatch({ type: "setOrder", payload: result });
        }
      };
      fetchOrder();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- t only changes the wording
  }, [params.id, state.order, dispatch]);

  // Update local order when state order changes
  useEffect(() => {
    if (state.order) {
      setLocalOrder(state.order);
    }
  }, [state.order]);

  const handleAccept = async () => {
    if (!params.id) return;

    setShowConfirmation(true);

    try {
      const result = await acceptOrder(params.id);

      if ("error" in result) {
        dispatch({
          type: "setError",
          payload: t("failed"),
        });
        setShowConfirmation(false);
      } else {
        dispatch({ type: "setOrder", payload: result });
        dispatch({ type: "proceedToPassport" });
        router.push(`/passport/${result.id}`);
      }
    } catch {
      dispatch({ type: "setError", payload: t("failed") });
      setShowConfirmation(false);
    }
  };

  const handleCancel = () => {
    setShowConfirmation(false);
    router.push("/status");
  };

  if (!localOrder) {
    return (
      <div className="min-h-[100dvh] bg-parchment text-indigo-ink flex flex-col">
        <HeritageHeader onBack={() => router.push("/status")} />
        <main className="flex-1 flex items-center justify-center p-4">
          <Card className="w-full max-w-sm p-6 space-y-4">
            <Skeleton className="w-16 h-16 rounded-full mx-auto" />
            <Skeleton className="h-6 w-40 mx-auto" />
            <Skeleton className="h-4 w-56 mx-auto" />
            <Skeleton className="h-12 w-full" />
            <p className="text-center text-xs text-indigo-muted">
              {t("loading")}
            </p>
          </Card>
        </main>
        <HeritageFooter />
      </div>
    );
  }

  const order = localOrder;

  const days = order.quote?.days ?? order.deadline_days;
  // Calculate savings
  const savings =
    order.quote && order.quote.price_inr < order.budget_inr
      ? order.budget_inr - order.quote.price_inr
      : 0;

  return (
    <div className="min-h-[100dvh] bg-parchment text-indigo-ink flex flex-col overflow-x-clip">
      <HeritageHeader onBack={handleCancel} />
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
              {t("introStart")}{" "}
              <span className="italic font-display font-semibold text-peacock-dark text-[15px]">
                {t("introEnd")}
              </span>
            </p>
          </div>

          <div className={order.chart ? "flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-8" : "mx-auto max-w-xl"}>
          {order.chart && (
            <Card className="order-last p-4 sm:p-6 lg:order-none">
              <div className="mx-auto max-w-sm"><CarpetPreview chart={order.chart} /></div>
            </Card>
          )}
          <div className="space-y-5">
          {/* Celebratory Heritage Seal Card */}
          <div className="animate-stamp-in stagger-1">
            <Card className="p-6 text-center space-y-4 relative">
              <RugCorner position="tl" className="top-3.5 opacity-60" />
              <RugCorner position="tr" className="top-3.5 opacity-60" />

              <div className="w-16 h-16 mx-auto rounded-full bg-peacock text-ivory flex items-center justify-center shadow-[0_8px_20px_-6px_rgba(30,140,127,0.55)] ring-4 ring-peacock-soft">
                <CheckCircle2 className="w-8 h-8" strokeWidth={2.2} />
              </div>

              <div className="space-y-1.5">
                <h2 className="text-2xl font-display font-bold text-indigo">
                  {t("readyTitle")}
                </h2>
                <p className="text-sm text-indigo-muted">
                  {t("readyText")}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="rounded-xl bg-parchment border border-sand-border p-3">
                  <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-indigo-muted">
                    {t("price")}
                  </p>
                  <p className="text-xl font-bold text-indigo tabular-nums mt-0.5">
                    ₹{(order.quote?.price_inr ?? order.budget_inr).toLocaleString()}
                  </p>
                </div>
                <div className="rounded-xl bg-parchment border border-sand-border p-3">
                  <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-indigo-muted">
                    {t("duration")}
                  </p>
                  <p className="text-xl font-bold text-indigo tabular-nums mt-0.5">
                    {c(days === 1 ? "oneDay" : "daysValue", { days: days })}
                  </p>
                </div>
              </div>

              {order.quote && <ArtisanIntro artisan={order.quote.artisan} />}

              {savings > 0 && (
                <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-marigold text-indigo text-xs font-bold tabular-nums border border-marigold-dark/40 shadow-sm">
                  <Sparkles className="w-3.5 h-3.5" />
                  {t("saveUnder", { amount: savings.toLocaleString("en-IN") })}
                </div>
              )}
            </Card>
          </div>

          {state.error && (
            <ErrorBox
              title={t("failedTitle")}
              message={state.error}
              onRetry={handleAccept}
            />
          )}

          {showConfirmation && (
            <div className="animate-stamp-in">
              <Card variant="framed" className="p-6 text-center space-y-4">
                <h3 className="text-xl font-display font-bold text-indigo">
                  {t("confirmTitle")}
                </h3>
                <p className="text-sm text-indigo-muted tabular-nums leading-relaxed">
                  {t("priceLabel")}{" "}
                  <strong className="text-indigo">
                    ₹
                    {order.quote?.price_inr.toLocaleString() ||
                      order.budget_inr.toLocaleString()}
                  </strong>
                  <br />
                  {t("durationLabel")}{" "}
                  <strong className="text-indigo">
                    {c(days === 1 ? "oneDay" : "daysValue", { days: days })}
                  </strong>
                </p>

                {savings > 0 && (
                  <p className="text-peacock-dark font-bold text-sm tabular-nums">
                    {t("save", { amount: savings.toLocaleString("en-IN") })}
                  </p>
                )}

                <div className="flex gap-3 justify-center pt-1">
                  <Button
                    variant="ghost"
                    onClick={handleCancel}
                    className="flex-1"
                  >
                    {t("cancel")}
                  </Button>
                  <Button
                    variant="primary"
                    onClick={() => {
                      setShowConfirmation(false);
                      handleAccept();
                    }}
                    className="flex-[1.4] font-body-hindi"
                  >
                    <Check className="w-4 h-4" strokeWidth={2.6} />
                    {t("confirm")}
                  </Button>
                </div>
              </Card>
            </div>
          )}

          {!showConfirmation && (
            <div className="animate-fade-up stagger-2">
              <Button
                variant="primary"
                size="lg"
                onClick={() => setShowConfirmation(true)}
                className="w-full"
                disabled={state.isLoading || order.status !== "quoted"}
              >
                <Check className="w-5 h-5" strokeWidth={2.6} />
                {state.isLoading ? t("processing") : t("accept")}
              </Button>
            </div>
          )}

          <div className="animate-fade-up stagger-3">
            <Card variant="sand" className="p-4 text-center space-y-1">
              <h3 className="font-display font-bold text-base text-indigo">
                {t("noteTitle")}
              </h3>
              <p className="text-xs sm:text-sm text-indigo-muted leading-relaxed">
                {t("note")}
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
