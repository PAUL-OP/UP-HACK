"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, useRef, useCallback } from "react";
import Image from "next/image";
import QRCode from "qrcode";
import {
  BadgeCheck,
  Clock,
  Download,
  QrCode,
  Share2,
} from "lucide-react";
import { useOrderState } from "@/lib/order-context";
import { getOrder, Order } from "@/lib/api";
import { CarpetPreview } from "@/components/chart/KnotChart";
import {
  BazaarMarquee,
  Button,
  Card,
  FolkDivider,
  HeritageFooter,
  HeritageHeader,
  JourneyStepper,
  LotusGlyph,
  RugCorner,
  RugFringe,
  Skeleton,
} from "@/components/ui";

const POLLING_INTERVAL = 5000; // 5 seconds

export default function PassportPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { state, dispatch } = useOrderState();
  const [qrCodeDataURL, setQrCodeDataURL] = useState<string>("");
  const qrCanvasRef = useRef<HTMLDivElement>(null);

  const generateQrCode = useCallback(async (orderId: string) => {
    try {
      const qrData = `${window.location.origin}/passport/${orderId}`;
      const dataURL = await QRCode.toDataURL(qrData, {
        width: 256,
        margin: 2,
        color: {
          dark: "#1C1F4A",
          light: "#FFFDF9",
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
        dispatch({
          type: "setError",
          payload: result.error || "Failed to fetch order",
        });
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
      <div className="min-h-[100dvh] bg-parchment text-indigo-ink flex flex-col">
        <BazaarMarquee />
        <HeritageHeader onBack={() => router.back()} />
        <main className="flex-1 flex items-center justify-center p-4 bg-blockprint">
          <Card variant="heritage" className="w-full max-w-sm p-6 space-y-4">
            <Skeleton className="w-16 h-16 rounded-full mx-auto" />
            <Skeleton className="h-6 w-44 mx-auto" />
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-44 w-44 mx-auto" />
            <p className="text-center text-xs text-indigo-muted">
              Loading order details...
            </p>
          </Card>
        </main>
        <HeritageFooter />
      </div>
    );
  }

  if (state.error) {
    return (
      <div className="min-h-[100dvh] bg-parchment text-indigo-ink flex flex-col">
        <BazaarMarquee />
        <HeritageHeader onBack={() => router.push("/")} />
        <main className="flex-1 flex items-center justify-center p-4 bg-blockprint">
          <Card
            variant="heritage"
            className="w-full max-w-sm p-6 text-center space-y-4"
          >
            <p className="text-sm text-indigo-muted">{state.error}</p>
            <Button onClick={() => router.push("/")} className="w-full">
              Start Over
            </Button>
          </Card>
        </main>
        <HeritageFooter />
      </div>
    );
  }

  // At this point we have an order (from state or local)
  const order = state.order || localOrder;
  if (!order) {
    return (
      <div className="min-h-[100dvh] bg-parchment text-indigo-ink flex flex-col">
        <BazaarMarquee />
        <HeritageHeader onBack={() => router.push("/")} />
        <main className="flex-1 flex items-center justify-center p-4 bg-blockprint">
          <Card
            variant="heritage"
            className="w-full max-w-sm p-6 text-center space-y-4"
          >
            <p className="text-sm text-indigo-muted">
              Order not found. Please go back and create an order first.
            </p>
            <Button onClick={() => router.push("/")} className="w-full">
              Start Over
            </Button>
          </Card>
        </main>
        <HeritageFooter />
      </div>
    );
  }
  const totalWoolKg =
    order.chart?.colours.reduce((sum, c) => sum + c.wool_kg, 0) || 0;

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

      if (
        navigator.share &&
        navigator.canShare &&
        navigator.canShare({ files: [file] })
      ) {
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
    <div className="min-h-[100dvh] bg-parchment text-indigo-ink flex flex-col overflow-x-clip">
      <BazaarMarquee />
      <HeritageHeader onBack={() => router.back()} />
      <JourneyStepper current="passport" />

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center px-4 pt-4 pb-10 bg-blockprint">
        <div className="w-full max-w-md space-y-5">
          {/* Header title */}
          <div className="text-center space-y-1.5 animate-fade-up">
            <h1 className="font-display font-bold text-[30px] sm:text-[34px] leading-[1.12] text-indigo">
              Order Passport
            </h1>
            <p className="text-xs text-indigo-muted inline-flex items-center justify-center gap-1.5 tabular-nums">
              <Clock className="w-3.5 h-3.5" />
              Updated {new Date().toLocaleTimeString()}
            </p>
          </div>

          {/* Authentic Handloom Craft Passport Certificate */}
          <div className="animate-stamp-in stagger-1 px-1">
            <div className="relative rounded-2xl bg-ivory p-5 sm:p-6 heritage-double-frame overflow-hidden">
              {/* Top weave stripe */}
              <div
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-1.5 weave-stripe"
              />

              <RugCorner position="tl" className="top-3.5" />
              <RugCorner position="tr" className="top-3.5" />
              <RugCorner position="bl" />
              <RugCorner position="br" />

              {/* Seal & Title */}
              <div className="text-center space-y-2.5 pt-2">
                <div className="w-14 h-14 mx-auto rounded-full bg-peacock text-ivory flex items-center justify-center shadow-[0_8px_18px_-6px_rgba(30,140,127,0.55)] ring-4 ring-peacock-soft">
                  <BadgeCheck className="w-8 h-8" strokeWidth={2.1} />
                </div>

                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-terracotta flex items-center justify-center gap-1.5">
                    <LotusGlyph className="w-3 h-3" color="#D95B32" />
                    Handloom Verification Certificate
                    <LotusGlyph className="w-3 h-3" color="#1E8C7F" />
                  </p>
                  <h2 className="text-2xl font-display font-bold text-indigo mt-1.5 leading-tight">
                    Verification Passport
                  </h2>
                  <p className="text-xs text-indigo-muted mt-0.5">
                    Show this QR code at pickup or delivery
                  </p>
                </div>
              </div>

              <FolkDivider activeColor="marigold" className="my-4" />

              {/* Order Details Grid */}
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-parchment border border-sand-border p-3">
                    <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-indigo-muted">
                      Order ID
                    </p>
                    <p className="font-mono text-xs font-bold text-indigo bg-ivory border border-sand-line px-2 py-1 rounded-md inline-block mt-1">
                      #{order.id.slice(0, 8).toUpperCase()}
                    </p>
                  </div>
                  <div className="rounded-xl bg-peacock-soft/75 border border-peacock/35 p-3">
                    <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-indigo-muted">
                      Status
                    </p>
                    <p className="font-bold text-peacock-dark text-sm mt-1">
                      {order.status === "accepted" ? "Confirmed" : order.status}
                    </p>
                  </div>
                  <div className="rounded-xl bg-parchment border border-sand-border p-3">
                    <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-indigo-muted">
                      Budget
                    </p>
                    <p className="font-bold text-indigo tabular-nums mt-0.5">
                      ₹{order.budget_inr.toLocaleString()}
                    </p>
                  </div>
                  <div className="rounded-xl bg-parchment border border-sand-border p-3">
                    <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-indigo-muted">
                      Artisan Price
                    </p>
                    <p className="font-bold text-peacock-dark tabular-nums mt-0.5">
                      {order.quote
                        ? `₹${order.quote.price_inr.toLocaleString()}`
                        : "Pending"}
                    </p>
                  </div>
                  <div className="rounded-xl bg-parchment border border-sand-border p-3">
                    <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-indigo-muted">
                      Duration
                    </p>
                    <p className="font-bold text-indigo tabular-nums mt-0.5">
                      {order.quote?.days ?? order.deadline_days} days
                    </p>
                  </div>
                  <div className="rounded-xl bg-parchment border border-sand-border p-3">
                    <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-indigo-muted">
                      Total Wool (est.)
                    </p>
                    <p className="font-bold text-terracotta tabular-nums mt-0.5">
                      {totalWoolKg.toFixed(1)} kg
                    </p>
                  </div>
                </div>

                {order.chart && (
                  <>
                    <FolkDivider activeColor="peacock" className="my-2" />
                    <div className="space-y-2.5">
                      <h3 className="text-xs font-bold uppercase tracking-[0.1em] text-indigo text-center">
                        Design Summary
                      </h3>
                      <CarpetPreview chart={order.chart} />
                      <div className="grid grid-cols-2 gap-3 text-center">
                        <div className="rounded-lg bg-sand-wash/65 border border-sand-border p-2.5">
                          <p className="text-[10px] uppercase tracking-[0.06em] font-bold text-indigo-muted">
                            Grid Size
                          </p>
                          <p className="font-bold text-sm text-indigo tabular-nums mt-0.5">
                            {order.chart.grid_width} × {order.chart.grid_height} knots
                          </p>
                        </div>
                        <div className="rounded-lg bg-sand-wash/65 border border-sand-border p-2.5">
                          <p className="text-[10px] uppercase tracking-[0.06em] font-bold text-indigo-muted">
                            Total Knots
                          </p>
                          <p className="font-bold text-sm text-indigo tabular-nums mt-0.5">
                            {order.chart.total_knots.toLocaleString()}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <p className="text-[10px] uppercase tracking-[0.08em] font-bold text-indigo-muted">
                          Colours
                        </p>
                        <div className="flex h-2.5 w-full rounded-full overflow-hidden border border-indigo/10">
                          {order.chart.colours.map((colour, idx) => (
                            <div
                              key={idx}
                              style={{
                                backgroundColor: colour.hex,
                                width: `${colour.percent}%`,
                              }}
                            />
                          ))}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {order.chart.colours.map((colour, idx) => (
                            <div
                              key={idx}
                              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-parchment border border-sand-border text-[11px] font-medium text-indigo tabular-nums"
                            >
                              <div
                                className="w-2.5 h-2.5 rounded-full border border-indigo/15"
                                style={{ backgroundColor: colour.hex }}
                              />
                              <span>
                                {colour.name}: {colour.percent}%
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </>
                )}

                <FolkDivider activeColor="terracotta" className="my-2" />

                {/* QR Code Verification Altar */}
                <div className="text-center space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-[0.1em] text-indigo inline-flex items-center justify-center gap-1.5">
                    <QrCode className="w-3.5 h-3.5 text-terracotta" />
                    QR Code for Verification
                  </h3>

                  {qrCodeDataURL ? (
                    <div className="flex justify-center">
                      <div
                        ref={qrCanvasRef}
                        className="relative bg-ivory p-3.5 rounded-2xl border-2 border-indigo/15 shadow-heritage"
                      >
                        <span
                          aria-hidden="true"
                          className="absolute top-1.5 left-1.5 w-3.5 h-3.5 border-t-2 border-l-2 border-terracotta rounded-tl"
                        />
                        <span
                          aria-hidden="true"
                          className="absolute top-1.5 right-1.5 w-3.5 h-3.5 border-t-2 border-r-2 border-terracotta rounded-tr"
                        />
                        <span
                          aria-hidden="true"
                          className="absolute bottom-1.5 left-1.5 w-3.5 h-3.5 border-b-2 border-l-2 border-terracotta rounded-bl"
                        />
                        <span
                          aria-hidden="true"
                          className="absolute bottom-1.5 right-1.5 w-3.5 h-3.5 border-b-2 border-r-2 border-terracotta rounded-br"
                        />
                        <Image
                          src={qrCodeDataURL}
                          alt="Order verification QR code"
                          width={256}
                          height={256}
                          className="w-44 h-44 object-contain"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="py-6 flex flex-col items-center gap-2">
                      <Skeleton className="w-44 h-44 rounded-2xl" />
                      <p className="text-xs text-indigo-muted">
                        Generating QR code...
                      </p>
                    </div>
                  )}

                  <p className="text-xs text-indigo-muted">
                    Showing{" "}
                    <strong className="text-indigo font-mono">
                      Order #{order.id.slice(0, 8).toUpperCase()}
                    </strong>
                  </p>
                </div>
              </div>
            </div>
            <RugFringe className="mt-1" />
          </div>

          {/* Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 animate-fade-up stagger-2">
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
              <Download className="w-4 h-4" strokeWidth={2.3} />
              Download Passport
            </Button>
          </div>

          <div className="animate-fade-up stagger-3">
            <Button
              variant="ghost"
              onClick={handleShare}
              className="w-full"
            >
              <Share2 className="w-4 h-4" strokeWidth={2.2} />
              Share Passport
            </Button>
          </div>

          <FolkDivider activeColor="marigold" className="my-1" />

          <div className="animate-fade-up stagger-4">
            <Card variant="sand" className="p-4 text-center space-y-1">
              <h3 className="font-display font-bold text-base text-indigo">
                How to use your Passport
              </h3>
              <p className="text-xs sm:text-sm text-indigo-muted leading-relaxed">
                Present this QR code at pickup or delivery so the artisan can scan and verify every order detail.
              </p>
            </Card>
          </div>
        </div>
      </main>

      <HeritageFooter />
    </div>
  );
}
