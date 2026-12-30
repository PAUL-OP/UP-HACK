"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useOrderState } from "@/lib/order-context";
import { acceptOrder, getOrder } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorBox } from "@/components/ui/ErrorBox";
import { FolkDivider } from "@/components/ui/FolkDivider";

export default function AcceptPage() {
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
          dispatch({ type: "setError", payload: result.error || "Failed to fetch order" });
        } else {
          setLocalOrder(result);
          dispatch({ type: "setOrder", payload: result });
        }
      };
      fetchOrder();
    }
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
        dispatch({ type: "setError", payload: result.error || "Failed to accept order" });
        setShowConfirmation(false);
      } else {
        dispatch({ type: "setOrder", payload: result });
        dispatch({ type: "proceedToPassport" });
        router.push(`/passport/${result.id}`);
      }
    } catch {
      dispatch({ type: "setError", payload: "Unable to accept order" });
      setShowConfirmation(false);
    }
  };

  const handleCancel = () => {
    setShowConfirmation(false);
    router.push("/status");
  };

  if (!localOrder) {
    return (
      <div className="min-h-screen bg-parchment text-indigo-ink flex flex-col">
        <main className="flex-1 flex items-center justify-center p-4">
          <Card className="p-6">
            <p className="text-center text-slate-600">
              Loading order...
            </p>
          </Card>
        </main>
      </div>
    );
  }

  const order = localOrder;

  // Calculate savings
  const savings = order.quote && order.quote.price_inr < order.budget_inr
    ? order.budget_inr - order.quote.price_inr
    : 0;

  return (
    <div className="min-h-screen bg-parchment text-indigo-ink flex flex-col">
      {/* Header */}
      <header className="p-4 sm:p-6 lg:p-8">
        <h1 className="text-2xl font-display text-indigo-ink">
          Accept Order
        </h1>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center p-4 sm:p-6 lg:p-8">
        <div className="w-full max-w-md space-y-8">
          <Card className="p-6">
            <div className="text-center space-y-4">
              <div className="w-16 h-16 mx-auto rounded-full bg-peacock flex items-center justify-center">
                <svg
                  className="w-8 h-8 text-white"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M5 13l4 10 10-10M12 16l4-4"
                  />
                </svg>
              </div>
              <h2 className="text-xl font-display text-indigo-ink">
                Ready to Accept?
              </h2>
              <p className="text-sm text-slate-500">
                An artisan will begin work once you confirm
              </p>
            </div>
          </Card>

          {state.error && (
            <ErrorBox
              title="Error accepting order"
              message={state.error}
              onRetry={handleAccept}
            />
          )}

          {showConfirmation && (
            <Card className="p-6">
              <div className="text-center space-y-4">
                <h3 className="text-lg font-display text-indigo-ink">
                  Confirm Acceptance
                </h3>
                <p className="text-sm text-slate-600">
                  Price: ₹{order.quote?.price_inr.toLocaleString() || order.budget_inr.toLocaleString()}
                  <br />
                  Duration: {order.quote?.days} days
                </p>

                {savings > 0 && (
                  <p className="text-green-600 font-medium">
                    You save ₹{savings.toLocaleString()}
                  </p>
                )}

                <div className="flex gap-4 justify-center">
                  <Button
                    variant="ghost"
                    onClick={handleCancel}
                    className="flex-1"
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="accept"
                    onClick={() => {
                      setShowConfirmation(false);
                      handleAccept();
                    }}
                    className="flex-1"
                  >
                    हाँ, स्वीकार करें
                  </Button>
                </div>
              </div>
            </Card>
          )}

          {!showConfirmation && (
            <Button
              variant="accept"
              onClick={() => setShowConfirmation(true)}
              className="w-full"
              disabled={state.isLoading || order.status !== "quoted"}
            >
              {state.isLoading ? "Processing..." : "हाँ (Accept)"}
            </Button>
          )}

          <FolkDivider />

          <Card className="p-4">
            <div className="text-center">
              <h3 className="font-medium text-indigo-ink mb-2">
                By accepting
              </h3>
              <p className="text-sm text-slate-500">
                You agree to the quoted price and deadline.
                The artisan will start weaving immediately.
              </p>
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
}