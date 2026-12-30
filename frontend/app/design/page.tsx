"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useOrderState } from "@/lib/order-context";
import { makeChart } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorBox } from "@/components/ui/ErrorBox";
import { FolkDivider } from "@/components/ui/FolkDivider";

export default function DesignPage() {
  const router = useRouter();
  const { state, dispatch } = useOrderState();

  // Get motif from either selection path
  const motif = state.selectedMotif || state.motif;

  const handleMakeChart = async () => {
    if (!motif) return;

    dispatch({ type: "setLoader", payload: true });
    dispatch({ type: "clearError" });

    try {
      // Use the API client with mock support
      const result = await makeChart({
        design_id: motif.design_id,
        width_ft: state.dimensions?.width_ft ?? 5,
        length_ft: state.dimensions?.length_ft ?? 7,
        knots_per_inch: state.knots_per_inch ?? 8,
      });

      if ("error" in result) {
        throw new Error(result.error || "Failed to generate chart");
      }

      dispatch({ type: "setChart", payload: result });
      router.push("/request");
    } catch {
      // For now, use mock data
      dispatch({
        type: "setChart",
        payload: {
          chart_id: "mock-chart-001",
          preview_url: "/placeholder-motif.svg",
          chart_url: "/placeholder-motif.svg",
          grid_width: 480,
          grid_height: 672,
          total_knots: 322560,
          colours: motif ? [
            { hex: "#D95B32", name: "Terracotta", knots: 64512, percent: 20, wool_kg: 320 },
            { hex: "#1C1F4A", name: "Indigo", knots: 129024, percent: 40, wool_kg: 640 },
            { hex: "#F6C33D", name: "Marigold", knots: 64512, percent: 20, wool_kg: 320 },
            { hex: "#1E8C7F", name: "Teal", knots: 32256, percent: 10, wool_kg: 160 },
            { hex: "#D83F7D", name: "Pink", knots: 32256, percent: 10, wool_kg: 160 },
          ] : [],
          wool_kg_per_sqm: 4.0,
          is_estimate: true,
        }
      });
      router.push("/request");
    } finally {
      dispatch({ type: "setLoader", payload: false });
    }
  };

  const handleBack = () => {
    router.back();
  };

  const handleTryAnother = () => {
    dispatch({ type: "reset" });
    router.push("/");
  };

  if (!motif) {
    return (
      <div className="min-h-screen bg-parchment text-indigo-ink flex flex-col">
        <main className="flex-1 flex items-center justify-center p-4">
          <Card className="p-6">
            <p className="text-center text-slate-600">
              No motif selected. Please upload an image first.
            </p>
            <Button onClick={handleBack} className="mt-4 w-full">
              Go Back
            </Button>
          </Card>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-parchment text-indigo-ink flex flex-col">
      {/* Header */}
      <header className="p-4 sm:p-6 lg:p-8">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-playfair-bold text-indigo-ink">
            Is this your design?
          </h1>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center justify-center p-4 sm:p-6 lg:p-8">
        <div className="w-full max-w-md space-y-8">
          <Card className="p-6">
            <div className="text-center space-y-4">
              <Image
                src={motif.motif_url || "/placeholder-motif.svg"}
                alt={motif.motif_name}
                width={192}
                height={192}
                className="w-48 h-48 object-cover rounded-lg mx-auto"
              />
              <h2 className="text-xl font-playfair-bold text-indigo-ink">
                {motif.motif_name}
              </h2>
              <p className="text-sm text-slate-500">
                Confidence: {Math.round(motif.confidence * 100)}%
              </p>
            </div>
          </Card>

          {state.error && (
            <ErrorBox
              title="Oops! Something went wrong"
              message={state.error}
              onRetry={handleMakeChart}
            />
          )}

          <div className="flex gap-4">
            <Button
              variant="secondary"
              onClick={handleTryAnother}
              className="flex-1"
            >
              Try another
            </Button>
            <Button
              variant="primary"
              onClick={handleMakeChart}
              disabled={state.isLoading}
              className="flex-1"
            >
              {state.isLoading ? "Generating..." : "Yes, this is fine"}
            </Button>
          </div>

          <FolkDivider />

          <Card className="p-4">
            <div className="text-center">
              <h3 className="font-medium text-indigo-ink mb-2">
                How it works
              </h3>
              <p className="text-sm text-slate-500">
                We&apos;ll create a knot chart showing the design, count the knots per colour,
                and calculate the wool needed for your carpet.
              </p>
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
}