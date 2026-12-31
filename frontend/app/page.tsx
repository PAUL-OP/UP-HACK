"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import {
  CheckCircle2,
  Grid3X3,
  Handshake,
  ImagePlus,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { useOrderState } from "@/lib/order-context";
import { uploadMotif } from "@/lib/api";
import {
  BazaarMarquee,
  Button,
  Card,
  ErrorBox,
  FolkDivider,
  HeritageFooter,
  HeritageHeader,
  Label,
  LotusGlyph,
  RugCorner,
  RugFringe,
} from "@/components/ui";
import { useText } from "@/components/voice/language";

export default function UploadPage() {
  const { t } = useText("upload");
  const { t: c } = useText("common");
  const router = useRouter();
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const { state, dispatch } = useOrderState();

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
      setUploadedFile(file);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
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

  const handleUpload = async () => {
    if (!uploadedFile) return;

    dispatch({ type: "setLoader", payload: true });
    dispatch({ type: "clearError" });

    try {
      const result = await uploadMotif(uploadedFile);

      if ("error" in result) {
        dispatch({
          type: "setError",
          payload: t("failed"),
        });
      } else {
        dispatch({ type: "setMotif", payload: result });
        dispatch({ type: "setUploadedFile", payload: uploadedFile });
        dispatch({ type: "proceedToDesign" });
        router.push("/design");
      }
    } catch {
      dispatch({ type: "setError", payload: t("failed") });
    } finally {
      dispatch({ type: "setLoader", payload: false });
    }
  };

  const handleRemove = () => {
    setUploadedFile(null);
    dispatch({ type: "reset" });
  };

  return (
    <div className="min-h-[100dvh] bg-parchment text-indigo-ink flex flex-col relative overflow-x-clip">
      <BazaarMarquee />
      <HeritageHeader />

      {/* Decorative ambient Indian heritage wash & subtle corner motifs */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="absolute -top-20 -right-24 w-72 h-72 rounded-full bg-terracotta/10 blur-3xl" />
        <div className="absolute top-1/3 -left-24 w-64 h-64 rounded-full bg-marigold/18 blur-3xl" />
        <div className="absolute bottom-12 right-6 opacity-15 hidden sm:block animate-float-gentle">
          <LotusGlyph className="w-20 h-20" color="#D95B32" />
        </div>
        <div className="absolute top-44 left-8 opacity-15 hidden sm:block animate-float-gentle stagger-3">
          <LotusGlyph className="w-14 h-14" color="#1E8C7F" />
        </div>
      </div>

      {/* Main Content */}
      <main className="relative z-10 flex-1 flex flex-col items-center px-4 pt-6 pb-10 sm:pt-10 bg-blockprint">
        <div className="w-full max-w-md space-y-6">
          {/* Editorial Hero */}
          <section className="text-center space-y-3 animate-fade-up">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-ivory/90 border border-sand-border shadow-heritage text-[11px] font-bold uppercase tracking-[0.1em] text-terracotta">
              <LotusGlyph className="w-3.5 h-3.5" color="#D95B32" />
              <span>{t("studio")}</span>
            </div>

            <h1 className="font-display font-bold text-[34px] sm:text-[42px] leading-[1.08] tracking-[-0.02em] text-indigo text-balance">
              {t("titleStart")}{" "}
              <span className="block italic text-rani font-semibold mt-0.5">
                {t("titleEnd")}
              </span>
            </h1>

            <FolkDivider activeColor="marigold" className="my-2 max-w-[200px] mx-auto" />

            <p className="text-[15px] text-indigo-muted leading-relaxed max-w-xs mx-auto">
              {t("introStart")}{" "}
              <span className="marigold-swipe animate-swipe-reveal stagger-2 font-display italic font-semibold text-indigo text-[16px] mt-1">
                {t("introEnd")}
              </span>
            </p>

            {/* Customer / Artisan switcher */}
            <div className="flex flex-wrap justify-center gap-2.5 pt-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo text-ivory px-4 py-1.5 text-xs font-bold tracking-wide shadow-[0_2px_0_rgba(16,18,47,0.45)]">
                <span className="w-1.5 h-1.5 rounded-full bg-marigold" />
                {c("customer")}
              </span>
              <Link
                href="/artisan"
                className="inline-flex items-center gap-1.5 rounded-full bg-ivory text-indigo border-[1.5px] border-indigo/70 px-4 py-1.5 text-xs font-bold font-body-hindi hover:bg-marigold-soft hover:border-terracotta transition-all duration-200 motion-safe:hover:-translate-y-0.5 shadow-[0_2px_0_rgba(28,31,74,0.12)]"
              >
                {c("artisan")}
              </Link>
            </div>
            <Link
              href="/market"
              className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-terracotta-dark underline underline-offset-4"
            >
              {c("exploreMarket")}
            </Link>
          </section>

          {/* Upload Card framed like a folk tapestry panel */}
          <div className="animate-fade-up stagger-2">
            <Card variant="heritage" className="p-4 sm:p-6 relative">
              <RugCorner position="tl" className="top-3.5 opacity-70" />
              <RugCorner position="tr" className="top-3.5 opacity-70" />

              <div
                className={`relative border-2 border-dashed rounded-2xl p-6 sm:p-8 text-center transition-all duration-300 ease-out ${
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
                      <div className="relative w-32 h-32 mx-auto rounded-xl overflow-hidden border-2 border-peacock/40 shadow-heritage bg-ivory">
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
                        onClick={handleUpload}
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
                      className="hidden"
                      id="motif-upload"
                    />
                    <label
                      htmlFor="motif-upload"
                      className="cursor-pointer inline-flex items-center justify-center gap-2 rounded-xl font-semibold min-h-[48px] px-6 bg-ivory text-indigo border-[1.5px] border-indigo/80 hover:bg-sand-wash/80 shadow-[0_2px_0_rgba(28,31,74,0.16)] motion-safe:hover:-translate-y-0.5 motion-safe:active:translate-y-[1px] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-terracotta text-[15px]"
                    >
                      <Upload className="w-4 h-4 text-terracotta" strokeWidth={2.3} />
                      {t("choose")}
                    </label>
                    <p className="text-[11px] text-indigo-muted/80">
                      {t("orDrag")}
                    </p>
                  </div>
                )}
              </div>
            </Card>
            <RugFringe className="mt-0.5 opacity-80" />
          </div>

          {/* Error Display */}
          {state.error && (
            <ErrorBox
              title={t("failedTitle")}
              message={state.error}
              onRetry={handleUpload}
            />
          )}

          {/* 3-icon craft strip */}
          <section
            aria-label={t("howLabel")}
            className="grid grid-cols-3 gap-2.5 animate-fade-up stagger-3"
          >
            {[
              {
                icon: Sparkles,
                label: t("autoMotif"),
                desc: t("autoMotifNote"),
                bg: "bg-terracotta",
              },
              {
                icon: Grid3X3,
                label: t("knotChart"),
                desc: t("knotChartNote"),
                bg: "bg-peacock",
              },
              {
                icon: Handshake,
                label: t("quote"),
                desc: t("quoteNote"),
                bg: "bg-rani",
              },
            ].map((item) => (
              <div
                key={item.label}
                className="flex flex-col items-center text-center p-2.5 rounded-2xl bg-ivory/80 border border-sand-border shadow-heritage"
              >
                <span
                  className={`w-9 h-9 rounded-full ${item.bg} text-ivory flex items-center justify-center mb-1.5 shadow-sm`}
                >
                  <item.icon className="w-4 h-4" strokeWidth={2.2} />
                </span>
                <span className="text-[11px] font-bold text-indigo leading-tight">
                  {item.label}
                </span>
                <span className="text-[10px] text-indigo-muted mt-0.5">
                  {item.desc}
                </span>
              </div>
            ))}
          </section>

          <FolkDivider activeColor="terracotta" className="my-1" />

          {/* Sample Motif Card */}
          <div className="animate-fade-up stagger-4">
            <Card variant="sand" className="p-4">
              <div className="flex items-center gap-3.5">
                <div className="shrink-0 w-16 h-16 rounded-xl overflow-hidden border border-sand-line bg-ivory p-1.5 shadow-sm">
                  <Image
                    src="/placeholder-motif.svg"
                    alt={t("sampleAlt")}
                    width={64}
                    height={64}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-display font-semibold text-base text-indigo">
                      {t("sampleTitle")}
                    </h3>
                    <span className="text-[9px] font-bold uppercase tracking-[0.08em] px-1.5 py-0.5 rounded bg-marigold/80 text-indigo">
                      {t("ideas")}
                    </span>
                  </div>
                  <p className="text-xs text-indigo-muted leading-relaxed mt-0.5">
                    {t("ideasText")}
                  </p>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </main>

      <HeritageFooter />
    </div>
  );
}
