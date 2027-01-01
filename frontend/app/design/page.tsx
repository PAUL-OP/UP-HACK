"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Check, Crop, RefreshCw, Sparkles } from "lucide-react";
import { useOrderState } from "@/lib/order-context";
import { makeChart, uploadMotif } from "@/lib/api";
import { showFor } from "@/lib/show-for";
import { imageUrl } from "@/components/chart/ChartImage";
import type { CropBox } from "@/components/design/crop-box";
import { CropPhoto } from "@/components/design/CropPhoto";
import {
  Button,
  Card,
  ErrorBox,
  HeritageFooter,
  HeritageHeader,
  JourneyStepper,
  LotusGlyph,
  RugCorner,
  WeavingLoader,
} from "@/components/ui";
import { useText } from "@/components/voice/language";

// The backend sends this name when it has no motif for the photo (SAMPLE_NAME in saved.py).
const FALLBACK_NAME = "Sample motif (saved, not from your photo)";

export default function DesignPage() {
  const { t } = useText("design");
  const { t: c } = useText("common");
  const router = useRouter();
  const { state, dispatch } = useOrderState();
  const [imgFailed, setImgFailed] = useState(false);
  const [cropOpen, setCropOpen] = useState(false);
  const [cropping, setCropping] = useState(false);
  const [cropFailed, setCropFailed] = useState(false);
  const card = useRef<HTMLDivElement>(null);
  const cropButton = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  const here = useRef(true); // false after the customer has left this page

  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);

  useEffect(() => router.prefetch("/request"), [router]); // so that it opens at once

  // Get motif from either selection path
  const motif = state.selectedMotif || state.motif;

  const handleMakeChart = async () => {
    if (!motif) return;

    dispatch({ type: "setLoader", payload: true });
    dispatch({ type: "clearError" });

    try {
      // Use the API client with mock support
      const result = await showFor("chart", () => makeChart({
        design_id: motif.design_id,
        width_ft: state.dimensions?.width_ft ?? 5,
        length_ft: state.dimensions?.length_ft ?? 7,
        knots_per_inch: state.knots_per_inch ?? 8,
        max_colours: 5,
        background_colour: state.look?.background_colour ?? null,
        border: state.look?.border ?? true,
      }));

      if ("error" in result) {
        throw new Error(result.error || "Failed to generate chart");
      }

      dispatch({ type: "setChart", payload: result });
      router.push("/request");
    } catch {
      dispatch({
        type: "setError",
        payload: t("failed"),
      });
    } finally {
      dispatch({ type: "setLoader", payload: false });
    }
  };

  useEffect(() => {
    if (cropOpen || wasOpen.current) card.current?.scrollIntoView({ block: "start" });
    if (wasOpen.current && !cropOpen) cropButton.current?.focus({ preventScroll: true });
    wasOpen.current = cropOpen;
  }, [cropOpen]);

  const openCrop = () => {
    dispatch({ type: "clearError" });
    setCropFailed(false);
    setCropOpen(true);
  };

  const handleCrop = async (box: CropBox) => {
    const photo = state.uploadedFile;
    if (!photo) return;
    setCropFailed(false);
    setCropping(true);
    const result = await showFor("crop", () => uploadMotif(photo, box));
    if (!here.current) return;
    setCropping(false);
    if ("error" in result) {
      setCropFailed(true); // the old motif and the chosen frame stay
      return;
    }
    dispatch({ type: "setMotif", payload: result }); // also removes the old chart
    setImgFailed(false);
    setCropOpen(false);
  };

  const handleBack = () => {
    router.back();
  };

  const handleTryAnother = () => {
    dispatch({ type: "reset" });
    router.push("/create");
  };

  if (!motif) {
    return (
      <div className="min-h-[100dvh] bg-parchment text-indigo-ink flex flex-col">
        <HeritageHeader onBack={() => router.push("/create")} />
        <main className="flex-1 flex items-center justify-center p-4">
          <Card className="w-full max-w-sm p-6 text-center space-y-4 animate-fade-up">
            <div className="w-12 h-12 mx-auto rounded-full bg-marigold-soft border border-marigold flex items-center justify-center">
              <LotusGlyph className="w-6 h-6" color="#D95B32" />
            </div>
            <div className="space-y-1">
              <h1 className="font-display font-bold text-xl text-indigo">
                {t("noMotif")}
              </h1>
              <p className="text-sm text-indigo-muted">
                {t("noMotifText")}
              </p>
            </div>
            <Button onClick={handleBack} className="w-full">
              {c("goBack")}
            </Button>
          </Card>
        </main>
        <HeritageFooter />
      </div>
    );
  }

  // Saved motifs were prepared before, so show no confidence for them. Only the
  // general fallback has nothing to do with the photo.
  const isSaved = motif.source === "saved";
  const isPhoto = motif.source === "photo"; // cut out without AI, so there is nothing to be sure about
  const isFallback = isSaved && motif.motif_name === FALLBACK_NAME;
  const name = isPhoto ? t("fromPhoto") : isFallback ? t("savedName") : motif.motif_name.replace(/^Sample: /, "");
  const confidencePct = Math.round(motif.confidence * 100);

  return (
    <div className="min-h-[100dvh] bg-parchment text-indigo-ink flex flex-col overflow-x-clip">
      {(state.isLoading || cropping) && <WeavingLoader kind={cropping ? "crop" : "chart"} />}
      <HeritageHeader onBack={handleBack} />
      <JourneyStepper current="design" />

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center px-4 sm:px-6 pt-4 pb-12">
        <div className="w-full max-w-md md:max-w-3xl lg:max-w-6xl space-y-6">
          {/* Editorial heading */}
          <div className="text-center space-y-2 animate-fade-up">
            <h1 className="font-display font-bold text-[30px] sm:text-[34px] leading-[1.12] text-indigo">
              {t("titleStart")}{" "}
              <span className="italic text-rani font-semibold">{t("titleEnd")}</span>
            </h1>
            {!isSaved && !isPhoto && (
              <p className="text-sm text-indigo-muted">
                {t("extracted")}
              </p>
            )}
          </div>

          <div className="space-y-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-8 lg:space-y-0">
          {/* Woven carpet tapestry motif preview */}
          <div className="animate-stamp-in stagger-2 px-1">
            <div ref={card} className="relative scroll-mt-24 rounded-2xl bg-ivory p-5 sm:p-6 heritage-double-frame">
              <RugCorner position="tl" />
              <RugCorner position="tr" />
              <RugCorner position="bl" />
              <RugCorner position="br" />

              {cropOpen && state.uploadedFile ? (
                <CropPhoto
                  photo={state.uploadedFile}
                  found={motif.box_2d}
                  failed={cropFailed}
                  busy={cropping}
                  onUse={handleCrop}
                  onCancel={() => setCropOpen(false)}
                />
              ) : (
              <div className="text-center space-y-4">
                {imgFailed || !motif.motif_url ? (
                  <ErrorBox
                    className="text-left"
                    message={t("pictureFailed")}
                    onRetry={motif.motif_url ? () => setImgFailed(false) : undefined}
                  />
                ) : (
                  <div className="relative mx-auto w-52 h-52 sm:w-56 sm:h-56 lg:w-full lg:max-w-96 lg:h-auto lg:aspect-square rounded-xl overflow-hidden border-[1.5px] border-sand-border bg-parchment p-2 shadow-inner">
                    <Image
                      src={imageUrl(motif.motif_url)}
                      alt={name}
                      width={448}
                      height={448}
                      unoptimized
                      onError={() => setImgFailed(true)}
                      className={`w-full h-full rounded-lg ${isPhoto ? "object-contain" : "object-cover"}`} // show all of a chosen crop
                    />
                  </div>
                )}

                <div className="space-y-2">
                  <h2 className="text-2xl font-display font-bold text-indigo">
                    {name}
                  </h2>

                  {isSaved && !isFallback && (
                    <p className="inline-flex rounded-full bg-marigold px-3 py-1 text-xs font-bold text-indigo">
                      {t("prepared")}
                    </p>
                  )}

                  {isPhoto && state.uploadedFile && (
                    <p className="text-sm text-indigo-muted">{t("fromPhotoHint")}</p>
                  )}

                  {!isSaved && !isPhoto && (
                    <>
                      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-peacock-soft border border-peacock/30 text-xs font-bold text-peacock-dark tabular-nums">
                        <Sparkles className="w-3.5 h-3.5" strokeWidth={2.2} />
                        <span>{t("confidence", { percent: confidencePct })}</span>
                      </div>

                      {/* Smooth confidence bar */}
                      <div className="max-w-[180px] mx-auto h-1.5 rounded-full bg-sand-wash overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-peacock to-forest animate-progress-fill stagger-3"
                          style={{ width: `${Math.min(100, Math.max(5, confidencePct))}%` }}
                        />
                      </div>
                    </>
                  )}
                </div>

                {state.uploadedFile && (
                  <Button ref={cropButton} variant="secondary" size="sm" onClick={openCrop} disabled={state.isLoading} className="min-h-11">
                    <Crop className="w-4 h-4" strokeWidth={2.2} />
                    {t("adjustCrop")}
                  </Button>
                )}
              </div>
              )}
            </div>
          </div>

          <div className="space-y-6">
          {state.error && (
            <ErrorBox
              title={t("failedTitle")}
              message={state.error}
              onRetry={handleMakeChart}
            />
          )}

          {/* Decision CTAs. While cropping there is one question at a time. */}
          <div hidden={cropOpen} className={cropOpen ? undefined : "flex gap-3 animate-fade-up stagger-3"}>
            <Button
              variant="secondary"
              onClick={handleTryAnother}
              className="flex-1"
            >
              <RefreshCw className="w-4 h-4" strokeWidth={2.2} />
              {t("tryAnother")}
            </Button>
            <Button
              variant="primary"
              onClick={handleMakeChart}
              disabled={state.isLoading}
              className="flex-[1.2]"
            >
              <Check className="w-4 h-4" strokeWidth={2.5} />
              {state.isLoading ? t("generating") : t("yes")}
            </Button>
          </div>

          {/* How it works card */}
          <div className="animate-fade-up stagger-4">
            <Card variant="sand" className="p-4 sm:p-5">
              <h3 className="font-display font-bold text-base text-indigo text-center mb-3">
                {t("howTitle")}
              </h3>
              <ol className="space-y-2.5 text-sm text-indigo-muted">
                {[
                  t("how1"),
                  t("how2"),
                  t("how3"),
                ].map((line, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <span className="shrink-0 w-5 h-5 rounded-full bg-peacock-dark text-ivory text-[11px] font-bold flex items-center justify-center mt-0.5">
                      {i + 1}
                    </span>
                    <span className="leading-snug">{line}</span>
                  </li>
                ))}
              </ol>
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
