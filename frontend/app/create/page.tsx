"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import {
  CheckCircle2,
  ImagePlus,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { useOrderState } from "@/lib/order-context";
import { uploadMotif } from "@/lib/api";
import { MARKET_ON } from "@/lib/market-on";
import { showFor } from "@/lib/show-for";
import {
  Button,
  Card,
  ErrorBox,
  HeritageFooter,
  HeritageHeader,
  JourneyStepper,
  Label,
  WeavingLoader,
} from "@/components/ui";
import { useText } from "@/components/voice/language";

const COMMONS = "https://commons.wikimedia.org/wiki/File:";
// All three are public domain. See backend/app/motif/saved/samples/CREDITS.md.
const SAMPLES = [
  { file: "taj_pietra_dura", title: "sampleFlowers", source: "A_pietra_dura_panel_from_the_Taj_Mahal_(6125141438).jpg" },
  { file: "taj_jali", title: "sampleJali", source: "TajJaliPiercwork.jpg" },
  { file: "taj_geometry", title: "sampleGeometry", source: "TajPaintedGeometry_(cropped).JPG" },
] as const;

export default function UploadPage() {
  const { t } = useText("upload");
  const { t: c } = useText("common");
  const router = useRouter();
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [isSample, setIsSample] = useState(false);
  const { state, dispatch } = useOrderState();

  useEffect(() => router.prefetch("/design"), [router]); // so that it opens at once

  useEffect(() => {
    if (!uploadedFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(uploadedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [uploadedFile]);

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setIsSample(false);
      setUploadedFile(file);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      setIsSample(false);
      setUploadedFile(file);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
  };

  const handleUpload = async (file: File | null = uploadedFile, kind: "sample" | "motif" = isSample ? "sample" : "motif") => {
    if (!file) return;

    dispatch({ type: "setLoader", payload: true });
    dispatch({ type: "clearError" });

    try {
      const result = await showFor(kind, () => uploadMotif(file));

      if ("error" in result) {
        dispatch({
          type: "setError",
          payload: t("failed"),
        });
      } else {
        dispatch({ type: "setMotif", payload: result });
        dispatch({ type: "setUploadedFile", payload: file });
        dispatch({ type: "proceedToDesign" });
        router.push("/design");
      }
    } catch {
      dispatch({ type: "setError", payload: t("failed") });
    } finally {
      dispatch({ type: "setLoader", payload: false });
    }
  };

  // A sample goes through the same upload as the customer's own photo.
  const handleSample = async (name: string) => {
    setIsSample(true);
    dispatch({ type: "setLoader", payload: true });
    dispatch({ type: "clearError" });
    try {
      const response = await fetch(`/samples/${name}.jpg`, { signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw new Error("sample photo missing");
      const file = new File([await response.blob()], `${name}.jpg`, { type: "image/jpeg" });
      setUploadedFile(file);
      await handleUpload(file, "sample");
    } catch {
      dispatch({ type: "setError", payload: t("failed") }); // also ends the loading state
    }
  };

  const handleRemove = () => {
    setUploadedFile(null);
    dispatch({ type: "reset" });
  };

  return (
    <div className="min-h-[100dvh] bg-parchment text-indigo-ink flex flex-col relative overflow-x-clip">
      {state.isLoading && <WeavingLoader kind={isSample ? "sample" : "motif"} />}
      <HeritageHeader />

      <JourneyStepper current="upload" />

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center px-4 sm:px-6 pt-4 pb-12">
        <div className="w-full max-w-md md:max-w-3xl lg:max-w-6xl space-y-6">
          {/* Editorial Hero */}
          <section className="text-center space-y-3 animate-fade-up">
            <h1 className="font-display font-bold text-[30px] sm:text-[38px] leading-[1.12] tracking-[-0.02em] text-indigo text-balance">
              {t("titleStart")}{" "}
              <span className="italic text-rani font-semibold">
                {t("titleEnd")}
              </span>
            </h1>

            <p className="mx-auto max-w-md text-[15px] leading-relaxed text-indigo-muted">
              {t("introStart")} {t("introEnd")}
            </p>
            {MARKET_ON && (
              <Link href="/market" className="inline-flex min-h-11 items-center text-sm font-bold text-terracotta-dark underline underline-offset-4">
                {c("exploreMarket")}
              </Link>
            )}
          </section>

          <div className="space-y-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-8 lg:space-y-0">
          {/* Upload */}
          <div className="space-y-5">
          <div className="animate-fade-up stagger-2">
            <Card variant="heritage" className="p-4 sm:p-6 relative">
              <div
                className={`relative border-2 border-dashed rounded-2xl p-6 sm:p-8 lg:py-16 text-center transition-all duration-300 ease-out ${
                  dragOver
                    ? "border-terracotta bg-terracotta-soft/70 scale-[1.01] shadow-[inset_0_0_0_1px_rgba(217,91,50,0.2)]"
                    : uploadedFile
                    ? "border-peacock bg-peacock-soft/60"
                    : "border-sand-line bg-parchment/55 hover:border-terracotta/70 hover:bg-terracotta-soft/25"
                }`}
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
              >
                {uploadedFile ? (
                  <div className="space-y-4 animate-stamp-in">
                    {previewUrl && (
                      <div className="relative w-32 h-32 lg:w-60 lg:h-60 mx-auto rounded-xl overflow-hidden border-2 border-peacock/40 shadow-heritage bg-ivory">
                        {/* Using img for blob object URL preview */}
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={previewUrl}
                          alt={t("selectedAlt")}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-peacock text-ivory flex items-center justify-center shadow-sm">
                          <CheckCircle2 className="w-4 h-4" strokeWidth={2.5} />
                        </span>
                      </div>
                    )}

                    <div className="space-y-1">
                      <Label className="text-peacock-dark mb-0.5 text-center">
                        {t("ready")}
                      </Label>
                      <p className="text-sm font-medium text-indigo break-all px-2">
                        {uploadedFile.name}
                      </p>
                    </div>

                    <div className="space-y-2.5 pt-1">
                      <Button
                        variant="primary"
                        onClick={() => handleUpload()}
                        disabled={state.isLoading}
                        className="w-full"
                      >
                        <Sparkles className="w-4 h-4" strokeWidth={2.2} />
                        {state.isLoading
                          ? t("processing")
                          : t("find")}
                      </Button>
                      <button
                        type="button"
                        onClick={handleRemove}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-muted hover:text-coral transition-colors cursor-pointer py-1 px-2 rounded-lg hover:bg-ivory/70"
                      >
                        <X className="w-3.5 h-3.5" />
                        {t("remove")}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="relative w-16 h-16 mx-auto">
                      <div
                        className={`w-16 h-16 rounded-2xl rotate-6 bg-marigold border-[1.5px] border-indigo/20 shadow-[0_6px_14px_-4px_rgba(246,195,61,0.7)] flex items-center justify-center transition-transform duration-300 ${
                          dragOver ? "scale-110 -rotate-3" : ""
                        }`}
                      >
                        <div className="-rotate-6 text-indigo">
                          {dragOver ? (
                            <Upload className="w-7 h-7" strokeWidth={2.2} />
                          ) : (
                            <ImagePlus className="w-7 h-7" strokeWidth={2.1} />
                          )}
                        </div>
                      </div>
                      <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-terracotta text-ivory flex items-center justify-center text-[10px] font-bold shadow-sm">
                        +
                      </span>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-center text-xs mb-0">
                        {dragOver ? t("release") : t("drop")}
                      </Label>
                      <p className="text-xs text-indigo-muted">
                        {t("fileTypes")}
                      </p>
                    </div>

                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileInput}
                      className="peer sr-only"
                      id="motif-upload"
                    />
                    <label
                      htmlFor="motif-upload"
                      className="cursor-pointer inline-flex items-center justify-center gap-2 rounded-xl font-semibold min-h-[48px] px-6 bg-marigold text-indigo hover:bg-[#ffd661] shadow-[0_3px_0_#D9A21B] motion-safe:hover:-translate-y-0.5 motion-safe:active:translate-y-[1px] transition-all duration-200 peer-focus-visible:ring-2 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-indigo text-[15px]"
                    >
                      <Upload className="w-4 h-4" strokeWidth={2.3} />
                      {t("choose")}
                    </label>
                    <p className="text-[11px] text-indigo-muted/80">
                      {t("orDrag")}
                    </p>
                  </div>
                )}
              </div>
            </Card>
          </div>

          {/* Error Display */}
          {state.error && (
            <ErrorBox
              title={t("failedTitle")}
              message={state.error}
              onRetry={uploadedFile ? () => handleUpload() : undefined}
            />
          )}

          </div>

          {/* Sample photos, for people who have none with them */}
          <Card className="p-4 sm:p-6 animate-fade-up stagger-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-xl font-bold text-indigo">{t("sampleTitle")}</h2>
              <span className="rounded-full bg-marigold px-2.5 py-0.5 text-xs font-bold text-indigo">{c("sample")}</span>
            </div>
            <p className="mt-1 text-sm text-indigo-muted">{t("sampleText")}</p>
            <ul className="mt-4 grid grid-cols-3 gap-2.5 sm:gap-4">
              {SAMPLES.map(({ file, title, source }) => (
                <li key={file} className="text-center">
                  <button
                    type="button"
                    onClick={() => handleSample(file)}
                    disabled={state.isLoading}
                    className="w-full cursor-pointer rounded-xl text-sm font-bold leading-snug text-indigo transition-opacity disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo focus-visible:ring-offset-2"
                  >
                    <Image
                      src={`/samples/${file}.jpg`}
                      alt=""
                      width={320}
                      height={320}
                      sizes="(min-width: 1024px) 160px, 33vw"
                      className="mb-1.5 aspect-square w-full rounded-xl border-2 border-sand-border object-cover hover:border-marigold-dark"
                    />
                    {t(title)}
                  </button>
                  <a href={COMMONS + source} target="_blank" rel="noreferrer" className="mt-0.5 inline-flex min-h-8 items-center text-xs text-indigo-muted underline underline-offset-2 hover:text-indigo">
                    {t("sampleCredit")}
                  </a>
                </li>
              ))}
            </ul>
            <p className="mt-3 border-t border-sand-border pt-3 text-sm leading-relaxed text-indigo-muted">{t("ideasText")}</p>
          </Card>
          </div>
        </div>
      </main>

      <HeritageFooter />
    </div>
  );
}
