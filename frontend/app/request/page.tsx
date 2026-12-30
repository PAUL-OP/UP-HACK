"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ExternalLink,
  FileText,
  Palette,
  RefreshCw,
  Ruler,
  SlidersHorizontal,
} from "lucide-react";
import { useOrderState } from "@/lib/order-context";
import { createOrder, makeChart } from "@/lib/api";
import {
  BazaarMarquee,
  Button,
  Card,
  ErrorBox,
  FolkDivider,
  HeritageFooter,
  HeritageHeader,
  Input,
  JourneyStepper,
  Label,
  LotusGlyph,
} from "@/components/ui";

export default function RequestPage() {
  const router = useRouter();
  const { state, dispatch } = useOrderState();

  const [budget, setBudget] = useState<string>("");
  const [deadline, setDeadline] = useState<string>("14");
  const [localError, setLocalError] = useState<string | null>(null);

  // Customization state
  const [widthFt, setWidthFt] = useState<number>(state.dimensions?.width_ft ?? 5);
  const [lengthFt, setLengthFt] = useState<number>(state.dimensions?.length_ft ?? 7);
  const [knotsPerInch, setKnotsPerInch] = useState<number>(state.knots_per_inch ?? 8);
  const [maxColours, setMaxColours] = useState<number>(state.chart?.colours.length ?? 5);

  if (!state.chart) {
    return (
      <div className="min-h-[100dvh] bg-parchment text-indigo-ink flex flex-col">
        <BazaarMarquee />
        <HeritageHeader onBack={() => router.back()} />
        <main className="flex-1 flex items-center justify-center p-4 bg-blockprint">
          <Card variant="heritage" className="w-full max-w-sm p-6 text-center space-y-4 animate-fade-up">
            <div className="w-12 h-12 mx-auto rounded-full bg-marigold-soft border border-marigold flex items-center justify-center">
              <LotusGlyph className="w-6 h-6" color="#D95B32" />
            </div>
            <p className="text-sm text-indigo-muted">
              No chart available. Please go back and generate a chart first.
            </p>
            <Button onClick={() => router.back()} className="w-full">
              Go Back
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
    dispatch({ type: "setLoader", payload: true });
    dispatch({ type: "clearError" });

    try {
      const result = await makeChart({
        design_id: state.motif.design_id,
        width_ft: widthFt,
        length_ft: lengthFt,
        knots_per_inch: knotsPerInch,
        max_colours: maxColours,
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
    } catch {
      dispatch({
        type: "setError",
        payload: "Failed to regenerate chart. Please try again.",
      });
    } finally {
      dispatch({ type: "setLoader", payload: false });
    }
  };

  const handleCreateOrder = async () => {
    const budgetNum = parseInt(budget, 10);
    const deadlineNum = parseInt(deadline, 10);

    if (!budgetNum || budgetNum <= 0 || budgetNum > 1000000) {
      setLocalError("Please enter a valid budget (₹1 - ₹10,00,000)");
      return;
    }

    if (!deadlineNum || deadlineNum < 1 || deadlineNum > 365) {
      setLocalError("Please enter a valid deadline (1 - 365 days)");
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
      });

      if ("error" in result) {
        dispatch({
          type: "setError",
          payload: result.error || "Failed to create order",
        });
      } else {
        dispatch({ type: "setOrder", payload: result });
        dispatch({ type: "proceedToStatus" });
        router.push("/status");
      }
    } catch {
      dispatch({ type: "setError", payload: "Unable to create order" });
    } finally {
      dispatch({ type: "setLoader", payload: false });
    }
  };

  const handleBack = () => {
    router.back();
  };

  return (
    <div className="min-h-[100dvh] bg-parchment text-indigo-ink flex flex-col overflow-x-clip">
      <BazaarMarquee />
      <HeritageHeader onBack={handleBack} />
      <JourneyStepper current="order" />

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center px-4 pt-4 pb-10 bg-blockprint">
        <div className="w-full max-w-md space-y-5">
          {/* Heading */}
          <div className="text-center space-y-1.5 animate-fade-up">
            <h1 className="font-display font-bold text-[30px] sm:text-[34px] leading-[1.12] text-indigo">
              Create Order
            </h1>
            <p className="text-sm text-indigo-muted">
              Fine-tune dimensions & share your{" "}
              <span className="italic font-display font-semibold text-terracotta text-[15px]">
                budget & timeline
              </span>
            </p>
          </div>

          {/* Design Summary */}
          <div className="animate-fade-up stagger-1">
            <Card variant="heritage" className="p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xl font-display font-bold text-indigo flex items-center gap-2">
                  <Ruler className="w-4 h-4 text-terracotta" strokeWidth={2.3} />
                  Your Design
                </h2>
                <span className="text-[10px] font-bold uppercase tracking-[0.08em] px-2 py-0.5 rounded-full bg-marigold text-indigo border border-marigold-dark/30">
                  Estimate
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-parchment border border-sand-border p-3">
                  <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-indigo-muted">
                    Carpet Size
                  </p>
                  <p className="text-base font-bold text-indigo tabular-nums mt-0.5">
                    {widthFt} × {lengthFt} ft
                  </p>
                </div>
                <div className="rounded-xl bg-parchment border border-sand-border p-3">
                  <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-indigo-muted">
                    Knots / Inch
                  </p>
                  <p className="text-base font-bold text-indigo tabular-nums mt-0.5">
                    {knotsPerInch} × {knotsPerInch}
                  </p>
                </div>
                <div className="rounded-xl bg-parchment border border-sand-border p-3">
                  <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-indigo-muted">
                    Grid Size
                  </p>
                  <p className="text-sm font-bold text-indigo tabular-nums mt-0.5">
                    {chart.grid_width} × {chart.grid_height}
                  </p>
                </div>
                <div className="rounded-xl bg-parchment border border-sand-border p-3">
                  <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-indigo-muted">
                    Total Knots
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
                    <span>Estimated wool (estimate)</span>
                  </span>
                  <span className="font-bold text-indigo tabular-nums whitespace-nowrap shrink-0">
                    {totalWoolKg.toFixed(1)} kg · {chart.colours.length} colours
                  </span>
                </div>

                {/* Proportional woven colour bar */}
                <div className="flex h-3 w-full rounded-full overflow-hidden border border-indigo/10">
                  {chart.colours.map((colour, idx) => (
                    <div
                      key={idx}
                      title={`${colour.name}: ${colour.percent}%`}
                      style={{
                        backgroundColor: colour.hex,
                        width: `${colour.percent}%`,
                      }}
                    />
                  ))}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {chart.colours.map((colour, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-ivory border border-sand-border text-[11px] font-medium text-indigo tabular-nums"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-indigo/15"
                        style={{ backgroundColor: colour.hex }}
                      />
                      <span>
                        {colour.name} {colour.percent}%
                      </span>
                    </span>
                  ))}
                </div>
              </div>

              {/* Chart links as tidy pills */}
              <div className="flex flex-wrap gap-2 pt-0.5">
                <a
                  href={chart.preview_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-ivory border border-sand-line text-xs font-semibold text-terracotta hover:bg-terracotta-soft/60 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Chart preview
                </a>
                <a
                  href={chart.chart_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-ivory border border-sand-line text-xs font-semibold text-indigo hover:bg-sand-wash/80 transition-colors"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Chart file
                </a>
              </div>
            </Card>
          </div>

          {/* Customization Controls */}
          <div className="animate-fade-up stagger-2">
            <Card className="p-5 space-y-4">
              <h2 className="text-xl font-display font-bold text-indigo flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-peacock" strokeWidth={2.3} />
                Customize Your Carpet
              </h2>

              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <Label htmlFor="width">Width (ft)</Label>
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
                  <Label htmlFor="length">Length (ft)</Label>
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
                  <Label htmlFor="kpi">Knots per inch</Label>
                  <select
                    id="kpi"
                    value={knotsPerInch}
                    onChange={(e) => setKnotsPerInch(Number(e.target.value))}
                    disabled={state.isLoading}
                    className="heritage-select w-full min-h-[46px] pl-3.5 rounded-xl border-[1.5px] bg-ivory border-sand-line hover:border-indigo/40 focus:outline-none focus:border-terracotta focus:ring-2 focus:ring-terracotta/25 text-indigo text-sm font-medium transition-all"
                  >
                    <option value={6}>6 knots/inch</option>
                    <option value={8}>8 knots/inch (default)</option>
                    <option value={10}>10 knots/inch</option>
                    <option value={12}>12 knots/inch</option>
                  </select>
                </div>

                <div>
                  <Label htmlFor="colours">Max colours</Label>
                  <select
                    id="colours"
                    value={maxColours}
                    onChange={(e) => setMaxColours(Number(e.target.value))}
                    disabled={state.isLoading}
                    className="heritage-select w-full min-h-[46px] pl-3.5 rounded-xl border-[1.5px] bg-ivory border-sand-line hover:border-indigo/40 focus:outline-none focus:border-terracotta focus:ring-2 focus:ring-terracotta/25 text-indigo text-sm font-medium transition-all"
                  >
                    <option value={3}>3 colours</option>
                    <option value={4}>4 colours</option>
                    <option value={5}>5 colours (default)</option>
                    <option value={6}>6 colours</option>
                    <option value={8}>8 colours</option>
                  </select>
                </div>
              </div>

              <Button
                variant="secondary"
                onClick={handleRegenerateChart}
                disabled={state.isLoading}
                className="w-full"
              >
                <RefreshCw
                  className={`w-4 h-4 ${state.isLoading ? "animate-spin" : ""}`}
                  strokeWidth={2.2}
                />
                {state.isLoading ? "Regenerating..." : "Apply & Regenerate Chart"}
              </Button>
            </Card>
          </div>

          {state.error && (
            <ErrorBox
              title="Something went wrong"
              message={state.error}
              onRetry={handleCreateOrder}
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
            <Card variant="heritage" className="p-5 space-y-4">
              <h2 className="text-xl font-display font-bold text-indigo">
                Your Offer Details
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <Label htmlFor="budget">Budget (₹)</Label>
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
                  <Label htmlFor="deadline">Deadline (days)</Label>
                  <Input
                    id="deadline"
                    type="number"
                    placeholder="14"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    disabled={state.isLoading}
                  />
                </div>
              </div>
            </Card>
          </div>

          <div className="flex gap-3 animate-fade-up stagger-4">
            <Button variant="secondary" onClick={handleBack} className="flex-1">
              Back
            </Button>
            <Button
              variant="primary"
              onClick={handleCreateOrder}
              disabled={state.isLoading || !budget || !deadline}
              className="flex-[1.35]"
            >
              {state.isLoading ? "Submitting..." : "Request Quote"}
              <ArrowRight className="w-4 h-4" strokeWidth={2.4} />
            </Button>
          </div>

          <FolkDivider activeColor="marigold" className="my-1" />

          <div className="animate-fade-up stagger-5">
            <Card variant="sand" className="p-4 text-center space-y-1">
              <h3 className="font-display font-bold text-base text-indigo">
                By sending a request
              </h3>
              <p className="text-xs sm:text-sm text-indigo-muted leading-relaxed">
                A local artisan will hear your request in Hindi and reply with a fair price and weaving timeline.
              </p>
            </Card>
          </div>
        </div>
      </main>

      <HeritageFooter />
    </div>
  );
}
