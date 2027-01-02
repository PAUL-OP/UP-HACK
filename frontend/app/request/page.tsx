"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Palette,
  RefreshCw,
  Ruler,
  SlidersHorizontal,
} from "lucide-react";
import { useOrderState } from "@/lib/order-context";
import { MARKET_ON } from "@/lib/market-on";
import { createOrder, makeChart } from "@/lib/api";
import { rememberOrder } from "@/lib/my-orders";
import { ColourSwatch } from "@/components/chart/ColourSwatch";
import { DesignOptions } from "@/components/chart/DesignOptions";
import { KnotChart } from "@/components/chart/KnotChart";
import { WoolTable } from "@/components/chart/WoolTable";
import {
  Button,
  Card,
  ErrorBox,
  HeritageFooter,
  HeritageHeader,
  Input,
  JourneyStepper,
  Label,
  LotusGlyph,
  WeavingLoader,
} from "@/components/ui";
import { useColourName, useText } from "@/components/voice/language";
import { readText } from "@/components/voice/quote";
import { useAccount } from "@/components/market/account";
import { change, codeOf, newKey, type MarketOrder } from "@/components/market/api";
import { chooseArtisan, useChosenArtisan } from "@/components/market/chosen";
import { ChooseArtisan } from "@/components/market/ChooseArtisan";
import { errorKey, useMarket } from "@/components/market/parts";

export default function RequestPage() {
  const { t } = useText("request");
  const { t: c } = useText("common");
  const colourName = useColourName();
  const router = useRouter();
  const { state, dispatch } = useOrderState();
  const { t: m } = useMarket();
  const who = useAccount();
  const stored = useChosenArtisan();
  const chosen = MARKET_ON ? stored : null;
  // With an artisan and an account it is a private order, otherwise the open demo as before.
  const seller = who.state === "in" && who.profile?.role === "customer" ? chosen : null;
  const orderKey = useRef(newKey());

  const [budget, setBudget] = useState<string>("");
  const [deadline, setDeadline] = useState<string>("60");
  const [customerName, setCustomerName] = useState<string>("");
  const [customerCity, setCustomerCity] = useState<string>("");
  const [localError, setLocalError] = useState<string | null>(null);
  const [isDrawing, setIsDrawing] = useState(false); // a new chart, not the order

  // Customization state
  const [widthFt, setWidthFt] = useState<number>(state.dimensions?.width_ft ?? 5);
  const [lengthFt, setLengthFt] = useState<number>(state.dimensions?.length_ft ?? 7);
  const [knotsPerInch, setKnotsPerInch] = useState<number>(state.knots_per_inch ?? 8);
  const [maxColours, setMaxColours] = useState<number>(state.chart?.colours.length ?? 5);
  const [look, setLook] = useState(state.look ?? { background_colour: null, border: true });

  // The order is for the chart on screen, so changes must be applied before ordering.
  const choice = {
    width_ft: widthFt,
    length_ft: lengthFt,
    knots_per_inch: knotsPerInch,
    max_colours: maxColours,
    ...look,
  };
  const [applied, setApplied] = useState(choice);
  const hasChanges = JSON.stringify(choice) !== JSON.stringify(applied);

  if (!state.chart) {
    return (
      <div className="min-h-[100dvh] bg-parchment text-indigo-ink flex flex-col">
        <HeritageHeader onBack={() => router.back()} />
        <main className="flex-1 flex items-center justify-center p-4">
          <Card className="w-full max-w-sm p-6 text-center space-y-4 animate-fade-up">
            <div className="w-12 h-12 mx-auto rounded-full bg-marigold-soft border border-marigold flex items-center justify-center">
              <LotusGlyph className="w-6 h-6" color="#D95B32" />
            </div>
            <p className="text-sm text-indigo-muted">
              {t("noChart")}
            </p>
            <Button onClick={() => router.back()} className="w-full">
              {c("goBack")}
            </Button>
          </Card>
        </main>
        <HeritageFooter />
      </div>
    );
  }

  const chart = state.chart;
  const totalWoolKg = chart.colours.reduce((s, c) => s + c.wool_kg, 0);

  const handleRegenerateChart = async () => {
    if (!state.motif) return;
    setIsDrawing(true);
    dispatch({ type: "setLoader", payload: true });
    dispatch({ type: "clearError" });

    try {
      const result = await makeChart({
        design_id: state.motif.design_id,
        ...choice,
      });

      if ("error" in result) {
        throw new Error(result.error || "Failed to regenerate chart");
      }

      dispatch({ type: "setChart", payload: result });
      dispatch({
        type: "setDesignDimensions",
        payload: { width_ft: widthFt, length_ft: lengthFt },
      });
      dispatch({ type: "setKnotsPerInch", payload: knotsPerInch });
      dispatch({ type: "setDesignLook", payload: look });
      setApplied(choice);
      setLocalError(null);
    } catch {
      dispatch({
        type: "setError",
        payload: t("regenerateFailed"),
      });
    } finally {
      setIsDrawing(false);
      dispatch({ type: "setLoader", payload: false });
    }
  };

  const handleCreateOrder = async () => {
    if (hasChanges) {
      setLocalError(t("applyFirst"));
      return;
    }
    const budgetNum = parseInt(budget, 10);
    const deadlineNum = parseInt(deadline, 10);

    if (!budgetNum || budgetNum <= 0 || budgetNum > 1000000) {
      setLocalError(t("invalidBudget"));
      return;
    }

    if (!deadlineNum || deadlineNum < 1 || deadlineNum > 365) {
      setLocalError(t("invalidDeadline"));
      return;
    }

    if (chosen && !seller) {
      setLocalError(m("signInFirst"));
      return;
    }
    if (seller) {
      setLocalError(null);
      dispatch({ type: "setLoader", payload: true });
      try {
        const made = await change<MarketOrder>("POST", "/orders", {
          client_key: orderKey.current, artisan_id: seller.id, chart_id: state.chart?.chart_id,
          budget_inr: budgetNum, deadline_days: deadlineNum,
        });
        chooseArtisan(null);
        router.push(`/account/orders/${made.id}`);
      } catch (error) {
        setLocalError(m(errorKey(codeOf(error))));
      } finally {
        dispatch({ type: "setLoader", payload: false });
      }
      return;
    }

    // No digits, so nobody sends a phone or house number.
    const name = readText(customerName);
    const city = readText(customerCity);
    if (name === null || city === null) {
      setLocalError(t("invalidCustomer"));
      return;
    }

    setLocalError(null);
    dispatch({ type: "setLoader", payload: true });
    dispatch({ type: "clearError" });

    try {
      if (!state.chart) return;
      const result = await createOrder({
        chart_id: state.chart.chart_id,
        budget_inr: budgetNum,
        deadline_days: deadlineNum,
        customer: { name, city },
      });

      if ("error" in result) {
        dispatch({
          type: "setError",
          payload: t("failed"),
        });
      } else {
        rememberOrder(result.id);
        dispatch({ type: "setOrder", payload: result });
        dispatch({ type: "proceedToStatus" });
        router.push("/status");
      }
    } catch {
      dispatch({ type: "setError", payload: t("failed") });
    } finally {
      dispatch({ type: "setLoader", payload: false });
    }
  };

  const handleBack = () => {
    router.back();
  };

  return (
    <div className="min-h-[100dvh] bg-parchment text-indigo-ink flex flex-col overflow-x-clip">
      {isDrawing && <WeavingLoader kind="chart" />}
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
              {t("introStart")}{" "}
              <span className="italic font-display font-semibold text-terracotta text-[15px]">
                {t("introEnd")}
              </span>
            </p>
          </div>

          <div className="space-y-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-8 lg:space-y-0">
          {/* Design Summary */}
          <div className="animate-fade-up stagger-1">
            <Card variant="heritage" className="p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xl font-display font-bold text-indigo flex items-center gap-2">
                  <Ruler className="w-4 h-4 text-terracotta" strokeWidth={2.3} />
                  {t("yourDesign")}
                </h2>
                <span className="text-[10px] font-bold uppercase tracking-[0.08em] px-2 py-0.5 rounded-full bg-marigold text-indigo border border-marigold-dark/30">
                  {t("estimate")}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-parchment border border-sand-border p-3">
                  <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-indigo-muted">
                    {t("size")}
                  </p>
                  <p className="text-base font-bold text-indigo tabular-nums mt-0.5">
                    {t("sizeValue", { width: applied.width_ft, length: applied.length_ft })}
                  </p>
                </div>
                <div className="rounded-xl bg-parchment border border-sand-border p-3">
                  <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-indigo-muted">
                    {t("knotsPerInch")}
                  </p>
                  <p className="text-base font-bold text-indigo tabular-nums mt-0.5">
                    {applied.knots_per_inch} × {applied.knots_per_inch}
                  </p>
                </div>
                <div className="rounded-xl bg-parchment border border-sand-border p-3">
                  <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-indigo-muted">
                    {t("gridSize")}
                  </p>
                  <p className="text-sm font-bold text-indigo tabular-nums mt-0.5">
                    {chart.grid_width} × {chart.grid_height}
                  </p>
                </div>
                <div className="rounded-xl bg-parchment border border-sand-border p-3">
                  <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-indigo-muted">
                    {t("totalKnots")}
                  </p>
                  <p className="text-base font-bold text-terracotta tabular-nums mt-0.5">
                    {chart.total_knots.toLocaleString()}
                  </p>
                </div>
              </div>

              {/* Estimated wool summary + yarn colour ribbon */}
              <div className="rounded-xl bg-sand-wash/75 border border-sand-border p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                  <span className="font-semibold text-indigo flex items-center gap-1.5 min-w-0">
                    <Palette className="w-4 h-4 text-peacock shrink-0" strokeWidth={2.2} />
                    <span>{t("wool")}</span>
                  </span>
                  <span className="font-bold text-indigo tabular-nums whitespace-nowrap shrink-0">
                    {c("kgValue", { kg: totalWoolKg.toFixed(1) })} · {c("coloursValue", { count: chart.colours.length })}
                  </span>
                </div>

                {/* Proportional woven colour bar */}
                <div className="flex h-3 w-full rounded-full overflow-hidden border border-indigo/10">
                  {chart.colours.map((colour, idx) => (
                    <ColourSwatch key={idx} hex={colour.hex} widthPercent={colour.percent} className="h-full" />
                  ))}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {chart.colours.map((colour, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-ivory border border-sand-border text-[11px] font-medium text-indigo tabular-nums"
                    >
                      <ColourSwatch hex={colour.hex} className="w-2.5 h-2.5 rounded-full border border-indigo/15" />
                      <span>
                        {colourName(colour.name)} {colour.percent}%
                      </span>
                    </span>
                  ))}
                </div>
              </div>

              <KnotChart chart={chart} />
              <WoolTable chart={chart} />
            </Card>
          </div>

          <div className="space-y-5">
          {/* Customization Controls. Not for "order again": there is no motif to draw from. */}
          <div hidden={!state.motif} className="animate-fade-up stagger-2">
            <Card className="p-5 space-y-4">
              <h2 className="text-xl font-display font-bold text-indigo flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-peacock" strokeWidth={2.3} />
                {t("customize")}
              </h2>

              <DesignOptions
                value={{ width_ft: widthFt, length_ft: lengthFt, ...look }}
                onChange={({ width_ft, length_ft, background_colour, border }) => {
                  setWidthFt(width_ft);
                  setLengthFt(length_ft);
                  setLook({ background_colour, border });
                }}
                disabled={state.isLoading}
              />

              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <Label htmlFor="width">{t("width")}</Label>
                  <Input
                    id="width"
                    type="number"
                    min={1}
                    max={20}
                    value={widthFt}
                    onChange={(e) => setWidthFt(Number(e.target.value))}
                    disabled={state.isLoading}
                  />
                </div>
                <div>
                  <Label htmlFor="length">{t("length")}</Label>
                  <Input
                    id="length"
                    type="number"
                    min={1}
                    max={20}
                    value={lengthFt}
                    onChange={(e) => setLengthFt(Number(e.target.value))}
                    disabled={state.isLoading}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <Label htmlFor="kpi">{t("kpi")}</Label>
                  <select
                    id="kpi"
                    value={knotsPerInch}
                    onChange={(e) => setKnotsPerInch(Number(e.target.value))}
                    disabled={state.isLoading}
                    className="heritage-select w-full min-h-[46px] pl-3.5 rounded-xl border-[1.5px] bg-ivory border-sand-line hover:border-indigo/40 focus:outline-none focus:border-terracotta focus:ring-2 focus:ring-terracotta/25 text-indigo text-sm font-medium transition-all"
                  >
                    <option value={6}>{t("kpiValue", { count: 6 })}</option>
                    <option value={8}>{t("kpiValue", { count: 8 })} {t("usual")}</option>
                    <option value={10}>{t("kpiValue", { count: 10 })}</option>
                    <option value={12}>{t("kpiValue", { count: 12 })}</option>
                  </select>
                </div>

                <div>
                  <Label htmlFor="colours">{t("maxColours")}</Label>
                  <select
                    id="colours"
                    value={maxColours}
                    onChange={(e) => setMaxColours(Number(e.target.value))}
                    disabled={state.isLoading}
                    className="heritage-select w-full min-h-[46px] pl-3.5 rounded-xl border-[1.5px] bg-ivory border-sand-line hover:border-indigo/40 focus:outline-none focus:border-terracotta focus:ring-2 focus:ring-terracotta/25 text-indigo text-sm font-medium transition-all"
                  >
                    <option value={3}>{c("coloursValue", { count: 3 })}</option>
                    <option value={4}>{c("coloursValue", { count: 4 })}</option>
                    <option value={5}>{c("coloursValue", { count: 5 })} {t("usual")}</option>
                    <option value={6}>{c("coloursValue", { count: 6 })}</option>
                    <option value={8}>{c("coloursValue", { count: 8 })}</option>
                  </select>
                </div>
              </div>

              <Button
                variant={hasChanges ? "primary" : "secondary"}
                onClick={handleRegenerateChart}
                disabled={state.isLoading}
                className="w-full"
              >
                <RefreshCw
                  className={`w-4 h-4 ${state.isLoading ? "animate-spin" : ""}`}
                  strokeWidth={2.2}
                />
                {state.isLoading ? t("regenerating") : t("regenerate")}
              </Button>
            </Card>
          </div>

          {state.error && (
            <ErrorBox
              title={t("failedTitle")}
              message={state.error}
              onRetry={hasChanges ? handleRegenerateChart : handleCreateOrder}
            />
          )}

          {localError && (
            <div
              role="alert"
              className="animate-error-in bg-error-bg border-[1.5px] border-error-border rounded-xl p-3.5"
            >
              <p className="text-sm font-medium text-indigo">{localError}</p>
            </div>
          )}

          {/* Order Request Form */}
          <div className="animate-fade-up stagger-3">
            <Card className="p-5 space-y-4">
              <h2 className="text-xl font-display font-bold text-indigo">
                {t("offer")}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <Label htmlFor="budget">{t("budget")}</Label>
                  <Input
                    id="budget"
                    type="number"
                    placeholder="15000"
                    value={budget}
                    onChange={(e) => setBudget(e.target.value)}
                    disabled={state.isLoading}
                  />
                </div>

                <div>
                  <Label htmlFor="deadline">{t("deadline")}</Label>
                  <Input
                    id="deadline"
                    type="number"
                    placeholder="60"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    disabled={state.isLoading}
                  />
                </div>
              </div>
            </Card>
          </div>

          {who.state !== "off" && who.state !== "loading" && <ChooseArtisan />}

          <div hidden={chosen !== null && chosen !== undefined} className="animate-fade-up stagger-3">
            <Card className="p-5 space-y-4">
              <h2 className="text-xl font-display font-bold text-indigo">
                {t("customerTitle")}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <Label htmlFor="customer-name">{t("customerName")}</Label>
                  <Input
                    id="customer-name"
                    autoComplete="name"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    disabled={state.isLoading}
                  />
                </div>
                <div>
                  <Label htmlFor="customer-city">{t("customerCity")}</Label>
                  <Input
                    id="customer-city"
                    autoComplete="address-level2"
                    value={customerCity}
                    onChange={(e) => setCustomerCity(e.target.value)}
                    disabled={state.isLoading}
                  />
                </div>
              </div>
              <p className="text-xs text-indigo-muted">{t("customerNote")}</p>
            </Card>
          </div>

          {hasChanges && (
            <p role="status" className="rounded-xl border border-marigold-dark/40 bg-marigold-soft p-3 text-sm font-semibold text-indigo">
              {t("applyFirst")}
            </p>
          )}

          <div className="flex gap-3 animate-fade-up stagger-4">
            <Button variant="secondary" onClick={handleBack} className="flex-1">
              {c("back")}
            </Button>
            <Button
              variant="primary"
              onClick={handleCreateOrder}
              disabled={state.isLoading || hasChanges || !budget || !deadline}
              className="flex-[1.35]"
            >
              {state.isLoading ? t("submitting") : t("submit")}
              <ArrowRight className="w-4 h-4" strokeWidth={2.4} />
            </Button>
          </div>

          <div className="animate-fade-up stagger-5">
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
