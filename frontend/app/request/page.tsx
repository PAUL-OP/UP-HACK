"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useOrderState } from "@/lib/order-context";
import { createOrder, makeChart } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { ErrorBox } from "@/components/ui/ErrorBox";
import { FolkDivider } from "@/components/ui/FolkDivider";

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
      <div className="min-h-screen bg-parchment text-indigo-ink flex flex-col">
        <main className="flex-1 flex items-center justify-center p-4">
          <Card className="p-6">
            <p className="text-center text-slate-600">
              No chart available. Please go back and generate a chart first.
            </p>
            <Button onClick={() => router.back()} className="mt-4 w-full">
              Go Back
            </Button>
          </Card>
        </main>
      </div>
    );
  }

  const chart = state.chart;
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
      dispatch({ type: "setDesignDimensions", payload: { width_ft: widthFt, length_ft: lengthFt } });
      dispatch({ type: "setKnotsPerInch", payload: knotsPerInch });
    } catch {
      dispatch({ type: "setError", payload: "Failed to regenerate chart. Please try again." });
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
        dispatch({ type: "setError", payload: result.error || "Failed to create order" });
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
    <div className="min-h-screen bg-parchment text-indigo-ink flex flex-col">
      {/* Header */}
      <header className="p-4 sm:p-6 lg:p-8">
        <h1 className="text-2xl font-display text-indigo-ink">
          Create Order
        </h1>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center p-4 sm:p-6 lg:p-8">
        <div className="w-full max-w-md space-y-8">
          {/* Design Summary */}
          <Card className="p-6">
            <div className="space-y-4">
              <h2 className="text-xl font-display text-indigo-ink">
                Your Design
              </h2>
              <div className="bg-sand-wash rounded-lg p-4 space-y-2">
                <p className="text-sm text-slate-600">
                  <span className="font-medium">Size:</span> {widthFt} ft × {lengthFt} ft
                </p>
                <p className="text-sm text-slate-600">
                  <span className="font-medium">Knots per inch:</span> {knotsPerInch} × {knotsPerInch}
                </p>
                <p className="text-sm text-slate-600">
                  <span className="font-medium">Grid:</span> {chart.grid_width} × {chart.grid_height} knots
                </p>
                <p className="text-sm text-slate-600">
                  <span className="font-medium">Total Knots:</span> {chart.total_knots.toLocaleString()}
                </p>
                <p className="text-sm text-slate-600">
                  <span className="font-medium">Colours:</span> {chart.colours.length}
                </p>
                <p className="text-sm text-slate-600">
                  <span className="font-medium">Estimated wool (estimate):</span> {chart.colours.reduce((s, c) => s + c.wool_kg, 0).toFixed(1)} kg
                </p>
                <p className="text-sm text-slate-600 break-all">
                  <span className="font-medium">Chart preview:</span>{" "}
                  <a href={chart.preview_url} target="_blank" rel="noreferrer" className="underline text-terracotta">
                    {chart.preview_url}
                  </a>
                </p>
                <p className="text-sm text-slate-600 break-all">
                  <span className="font-medium">Chart file:</span>{" "}
                  <a href={chart.chart_url} target="_blank" rel="noreferrer" className="underline text-terracotta">
                    {chart.chart_url}
                  </a>
                </p>
              </div>
            </div>
          </Card>

          {/* Customization Controls */}
          <Card className="p-6">
            <div className="space-y-4">
              <h2 className="text-xl font-display text-indigo-ink">
                Customize Your Carpet
              </h2>

              <div className="grid grid-cols-2 gap-4">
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

              <div>
                <Label htmlFor="kpi">Knots per inch</Label>
                <select
                  id="kpi"
                  value={knotsPerInch}
                  onChange={(e) => setKnotsPerInch(Number(e.target.value))}
                  disabled={state.isLoading}
                  className="w-full h-[46px] px-3.5 rounded-xl border bg-ivory border-sand-wash focus:outline-none focus:ring-2 focus:ring-terracotta text-indigo-ink"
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
                  className="w-full h-[46px] px-3.5 rounded-xl border bg-ivory border-sand-wash focus:outline-none focus:ring-2 focus:ring-terracotta text-indigo-ink"
                >
                  <option value={3}>3 colours</option>
                  <option value={4}>4 colours</option>
                  <option value={5}>5 colours (default)</option>
                  <option value={6}>6 colours</option>
                  <option value={8}>8 colours</option>
                </select>
              </div>

              <Button
                variant="secondary"
                onClick={handleRegenerateChart}
                disabled={state.isLoading}
                className="w-full"
              >
                {state.isLoading ? "Regenerating..." : "Apply & Regenerate Chart"}
              </Button>
            </div>
          </Card>

          {state.error && (
            <ErrorBox
              title="Oops! Something went wrong"
              message={state.error}
              onRetry={handleCreateOrder}
            />
          )}

          {localError && (
            <div className="bg-error-bg border border-error-border rounded-xl p-3.5">
              <p className="text-sm text-foreground">{localError}</p>
            </div>
          )}

          {/* Order Form */}
          <Card className="p-6">
            <div className="space-y-4">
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

          <div className="flex gap-4">
            <Button
              variant="secondary"
              onClick={handleBack}
              className="flex-1"
            >
              Back
            </Button>
            <Button
              variant="primary"
              onClick={handleCreateOrder}
              disabled={state.isLoading || !budget || !deadline}
              className="flex-1"
            >
              {state.isLoading ? "Submitting..." : "Request Quote"}
            </Button>
          </div>

          <FolkDivider />

          <Card className="p-4">
            <div className="text-center">
              <h3 className="font-medium text-indigo-ink mb-2">
                By sending a request
              </h3>
              <p className="text-sm text-slate-500">
                An artisan will see your request and send a quote.
                You&apos;ll be notified when the quote is ready.
              </p>
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
}