"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, useRef, useCallback } from "react";
import Image from "next/image";
import { useOrderState } from "@/lib/order-context";
import { getOrder, Order } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FolkDivider } from "@/components/ui/FolkDivider";
import QRCode from "qrcode";

const POLLING_INTERVAL = 5000; // 5 seconds

export default function PassportPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { state, dispatch } = useOrderState();
  const [qrCodeDataURL, setQrCodeDataURL] = useState<string>("");
  const qrCanvasRef = useRef<HTMLDivElement>(null);

  const generateQrCode = useCallback(async (orderId: string) => {
    try {
      const qrData = JSON.stringify({
        orderId,
        timestamp: new Date().toISOString(),
        verificationUrl: `${window.location.origin}/passport/${orderId}`,
      });
      const dataURL = await QRCode.toDataURL(qrData, {
        width: 256,
        margin: 2,
        color: {
          dark: "#1C1F4A",
          light: "#FAF4E8",
        },
      });
      setQrCodeDataURL(dataURL);
    } catch (error) {
      console.error("Failed to generate QR code:", error);
    }
  }, []);

  // Local state for order data (needed for direct URL navigation)
  const [localOrder, setLocalOrder] = useState<Order | null>(null);
  const [isLoadingOrder, setIsLoadingOrder] = useState(true);

  useEffect(() => {
    if (!params.id) return;

    const fetchOrder = async () => {
      // Try state first (from flow), then API (direct URL)
      const result = await getOrder(params.id);

      if ("error" in result) {
        dispatch({ type: "setError", payload: result.error || "Failed to fetch order" });
        setIsLoadingOrder(false);
      } else {
        // Don't overwrite an accepted order with a lower status (mock mode fix)
        if (state.order?.status === "accepted" && result.status !== "accepted") {
          setLocalOrder(state.order);
          setIsLoadingOrder(false);
          generateQrCode(state.order.id);
        } else {
          // Store both in state (for flow) and local (for direct navigation)
          dispatch({ type: "setOrder", payload: result });
          setLocalOrder(result);
          setIsLoadingOrder(false);
          generateQrCode(result.id);
        }
      }
    };

    fetchOrder();
    const interval = setInterval(fetchOrder, POLLING_INTERVAL);

    return () => clearInterval(interval);
  }, [params.id, dispatch, generateQrCode]);

  // Show loading state while fetching order
  if (isLoadingOrder && !state.order) {
    return (
      <div className="min-h-screen bg-parchment text-indigo-ink flex flex-col">
        <main className="flex-1 flex items-center justify-center p-4">
          <Card className="p-6">
            <p className="text-center text-slate-600">
              Loading order details...
            </p>
          </Card>
        </main>
      </div>
    );
  }

  if (state.error) {
    return (
      <div className="min-h-screen bg-parchment text-indigo-ink flex flex-col">
        <main className="flex-1 flex items-center justify-center p-4">
          <Card className="p-6">
            <p className="text-center text-slate-600">
              {state.error}
            </p>
            <Button onClick={() => router.push("/")} className="mt-4 w-full">
              Start Over
            </Button>
          </Card>
        </main>
      </div>
    );
  }

  // At this point we have an order (from state or local)
  const order = state.order || localOrder;
  if (!order) {
    return (
      <div className="min-h-screen bg-parchment text-indigo-ink flex flex-col">
        <main className="flex-1 flex items-center justify-center p-4">
          <Card className="p-6">
            <p className="text-center text-slate-600">
              Order not found. Please go back and create an order first.
            </p>
            <Button onClick={() => router.push("/")} className="mt-4 w-full">
              Start Over
            </Button>
          </Card>
        </main>
      </div>
    );
  }
  const totalWoolKg = order.chart?.colours.reduce((sum, c) => sum + c.wool_kg, 0) || 0;

  const handleDownload = () => {
    if (!qrCodeDataURL || !order) return;

    const link = document.createElement("a");
    link.download = `kala-setu-passport-${order.id}.png`;
    link.href = qrCodeDataURL;
    link.click();
  };

  const handleShare = async () => {
    if (!qrCodeDataURL || !order) return;

    try {
      const blob = await (await fetch(qrCodeDataURL)).blob();
      const file = new File([blob], `kala-setu-passport-${order.id}.png`, {
        type: "image/png",
      });

      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: "KALASetu Order Passport",
          text: "My carpet order verification QR code",
          files: [file],
        });
      } else {
        // Fall back to download
        handleDownload();
      }
    } catch (error) {
      console.error("Share failed:", error);
      handleDownload();
    }
  };

  return (
    <div className="min-h-screen bg-parchment text-indigo-ink flex flex-col">
      {/* Header */}
      <header className="p-4 sm:p-6 lg:p-8">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-playfair-bold text-indigo-ink">
            Order Passport
          </h1>
          <div className="text-sm text-slate-500">
            Updated {new Date().toLocaleTimeString()}
          </div>
        </div>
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
                    d="M9 12l2 2 4-4M7 20l5-16 5 16H7z"
                  />
                </svg>
              </div>
              <h2 className="text-xl font-playfair-bold text-indigo-ink">
                Verification Passport
              </h2>
              <p className="text-sm text-slate-500">
                Show this QR code at pickup/delivery
              </p>
            </div>
          </Card>

          <Card className="p-6">
            <div className="space-y-4">
              <h3 className="font-medium text-indigo-ink">Order Details</h3>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-slate-500">Order ID</p>
                  <p className="font-mono text-xs text-indigo-ink bg-slate-50 px-2 py-1 rounded">
                    #{order.id.slice(0, 8).toUpperCase()}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-slate-500">Status</p>
                  <p className="font-medium text-green-600">
                    {order.status === "accepted" ? "Confirmed" : order.status}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-slate-500">Budget</p>
                  <p className="font-medium text-indigo-ink">₹{order.budget_inr.toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-500">Artisan Price</p>
                  <p className="font-medium text-green-600">
                    ₹{order.quote?.price_inr.toLocaleString() || "N/A"}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-slate-500">Duration</p>
                  <p className="font-medium text-indigo-ink">
                    {order.quote?.days ?? order.deadline_days} days
                  </p>
                </div>
                <div>
                  <p className="text-sm text-slate-500">Total Wool</p>
                  <p className="font-medium text-terracotta">
                    {totalWoolKg.toFixed(1)} kg
                  </p>
                </div>
              </div>

              {order.chart && (
                <>
                  <FolkDivider />
                  <div className="space-y-2">
                    <h4 className="font-medium text-indigo-ink">Design Summary</h4>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-xs text-slate-500">Grid Size</p>
                        <p className="font-medium text-sm">
                          {order.chart.grid_width} × {order.chart.grid_height} knots
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Total Knots</p>
                        <p className="font-medium text-sm">
                          {order.chart.total_knots.toLocaleString()}
                        </p>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-slate-500">Colours</p>
                      <div className="flex flex-wrap gap-2">
                        {order.chart.colours.map((colour, idx) => (
                          <div
                            key={idx}
                            className="flex items-center gap-1 text-xs"
                          >
                            <div
                              className="w-3 h-3 rounded-full"
                              style={{ backgroundColor: colour.hex }}
                            />
                            <span>{colour.name}: {colour.percent}%</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </Card>

          <Card className="p-6">
            <div className="text-center space-y-4">
              <h3 className="font-medium text-indigo-ink">QR Code for Verification</h3>

              {qrCodeDataURL ? (
                <div className="flex justify-center">
                  <div
                    ref={qrCanvasRef}
                    className="bg-white p-4 rounded-lg shadow-md"
                  >
                    <Image
                      src={qrCodeDataURL}
                      alt="Order verification QR code"
                      width={256}
                      height={256}
                      className="w-48 h-48 object-contain"
                    />
                  </div>
                </div>
              ) : (
                <div className="py-8">
                  <p className="text-slate-500">Generating QR code...</p>
                </div>
              )}

              <p className="text-xs text-slate-500">
                Showing <strong>Order #{order.id.slice(0, 8).toUpperCase()}</strong>
              </p>
            </div>
          </Card>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Button
              variant="secondary"
              onClick={() => router.back()}
              className="w-full"
            >
              Back to Status
            </Button>
            <Button
              variant="accept"
              onClick={handleDownload}
              className="w-full"
            >
              Download Passport
            </Button>
          </div>

          <Button
            variant="ghost"
            onClick={handleShare}
            className="w-full"
          >
            Share Passport
          </Button>

          <FolkDivider />

          <Card className="p-4">
            <div className="text-center">
              <h3 className="font-medium text-indigo-ink mb-2">
                How to use your Passport
              </h3>
              <p className="text-sm text-slate-500">
                Present this QR code at pickup or delivery location for verification.
                The artisan will scan the code to confirm the order details.
              </p>
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
}