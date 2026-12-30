"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useOrderState } from "@/lib/order-context";
import { getOrder } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorBox } from "@/components/ui/ErrorBox";
import { FolkDivider } from "@/components/ui/FolkDivider";

const POLLING_INTERVAL = 5000; // 5 seconds

export default function StatusPage() {
  const router = useRouter();
  const { state, dispatch } = useOrderState();

  useEffect(() => {
    if (!state.order?.id) return;

    const fetchOrder = async () => {
      const result = await getOrder(state.order!.id);

      if ("error" in result) {
        dispatch({ type: "setError", payload: result.error || "Failed to fetch order" });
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
  }, [state.order?.id, state.order, router, dispatch]);

  if (!state.order) {
    return (
      <div className="min-h-screen bg-parchment text-indigo-ink flex flex-col">
        <main className="flex-1 flex items-center justify-center p-4">
          <Card className="p-6">
            <p className="text-center text-slate-600">
              No order found. Please go back and create an order first.
            </p>
            <Button onClick={() => router.push("/")} className="mt-4 w-full">
              Start Over
            </Button>
          </Card>
        </main>
      </div>
    );
  }

  const order = state.order;
  const getStatusColor = (status: string) => {
    switch (status) {
      case "requested":
        return "bg-yellow-100 text-yellow-800";
      case "quoted":
        return "bg-blue-100 text-blue-800";
      case "accepted":
        return "bg-green-100 text-green-800";
      default:
        return "bg-slate-100 text-slate-800";
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "requested":
        return "Request Sent";
      case "quoted":
        return "Quote Received";
      case "accepted":
        return "Order Accepted";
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

  return (
    <div className="min-h-screen bg-parchment text-indigo-ink flex flex-col">
      {/* Header */}
      <header className="p-4 sm:p-6 lg:p-8">
        <h1 className="text-2xl font-playfair-bold text-indigo-ink">
          Order Status
        </h1>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center p-4 sm:p-6 lg:p-8">
        <div className="w-full max-w-md space-y-8">
          <Card className="p-6">
            <div className="text-center space-y-4">
              <div className={`inline-block px-4 py-2 rounded-full text-sm font-medium ${getStatusColor(order.status)}`}>
                {getStatusLabel(order.status)}
              </div>

              <p className="text-sm text-slate-500">
                Updated {new Date().toLocaleTimeString()}
              </p>
            </div>
          </Card>

          {state.error && (
            <ErrorBox
              title="Error checking order status"
              message={state.error}
              onRetry={() => {}}
            />
          )}

          <Card className="p-6">
            <div className="space-y-4">
              <h2 className="text-lg font-playfair-bold text-indigo-ink">
                Order Details
              </h2>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-slate-500">Budget</p>
                  <p className="font-medium text-indigo-ink">₹{order.budget_inr.toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-500">Deadline</p>
                  <p className="font-medium text-indigo-ink">{order.deadline_days} days</p>
                </div>
              </div>

              {order.quote && (
                <>
                  <FolkDivider />
                  <div className="space-y-2">
                    <h3 className="font-medium text-indigo-ink">Artisan Quote</h3>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-sm text-slate-500">Price</p>
                        <p className="font-medium text-green-600">
                          ₹{order.quote.price_inr.toLocaleString()}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-slate-500">Days</p>
                        <p className="font-medium text-green-600">
                          {order.quote.days} days
                        </p>
                      </div>
                    </div>
                  </div>
                </>
              )}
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
            {order.status === "quoted" && (
              <Button
                variant="accept"
                onClick={handleAccept}
                className="flex-1"
              >
                Accept (हाँ)
              </Button>
            )}
          </div>

          <FolkDivider />

          <Card className="p-4">
            <div className="text-center">
              <h3 className="font-medium text-indigo-ink mb-2">
                What happens next?
              </h3>
              <p className="text-sm text-slate-500">
                When the artisan accepts your order, you&apos;ll receive a QR code
                for verification.
              </p>
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
}