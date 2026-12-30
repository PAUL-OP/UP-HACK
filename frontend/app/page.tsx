"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useOrderState } from "@/lib/order-context";
import { uploadMotif } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import Image from "next/image";
import Link from "next/link";
import { Label } from "@/components/ui/Label";
import { Card } from "@/components/ui/Card";
import { ErrorBox } from "@/components/ui/ErrorBox";
import { SampleBadge } from "@/components/ui/SampleBadge";
import { FolkDivider } from "@/components/ui/FolkDivider";

export default function UploadPage() {
  const router = useRouter();
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const { state, dispatch } = useOrderState();

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setUploadedFile(file);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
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
        dispatch({ type: "setError", payload: result.error || "Failed to upload image" });
      } else {
        dispatch({ type: "setMotif", payload: result });
        dispatch({ type: "setUploadedFile", payload: uploadedFile });
        dispatch({ type: "proceedToDesign" });
        router.push("/design");
      }
    } catch {
      dispatch({ type: "setError", payload: "Unable to process image" });
    } finally {
      dispatch({ type: "setLoader", payload: false });
    }
  };

  const handleRemove = () => {
    setUploadedFile(null);
    dispatch({ type: "reset" });
  };

  return (
    <div className="min-h-screen bg-parchment text-indigo-ink flex flex-col">
      {/* Header */}
      <header className="p-4 sm:p-6 lg:p-8">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl sm:text-3xl font-display text-indigo-ink">
            KALASetu
          </h1>
          <SampleBadge />
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center justify-center p-4 sm:p-6 lg:p-8">
        <div className="w-full max-w-md space-y-8">
          <div className="text-center space-y-4">
            <h2 className="text-3xl font-display text-indigo-ink">
              Upload Your Motif
            </h2>
            <p className="text-lg text-slate-600">
              Share a photo of your design — we&apos;ll find the main motif
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <span className="rounded-full bg-indigo-ink text-white px-4 py-1 text-sm font-medium">
                I am a customer
              </span>
              <Link
                href="/artisan"
                className="rounded-full bg-ivory text-indigo border border-indigo px-4 py-1 text-sm font-medium hover:bg-sand-wash"
              >
                मैं कारीगर हूँ
              </Link>
            </div>
          </div>

          {/* Upload Area */}
          <Card className="p-6 sm:p-8">
            <div
              className={`border-2 border-dashed rounded-xl p-8 sm:p-12 text-center transition-all ${
                dragOver
                  ? "border-terracotta bg-terracotta/5"
                  : uploadedFile
                  ? "border-green-400 bg-green-50"
                  : "border-slate-300"
              }`}
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
            >
              {uploadedFile ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-center space-x-3">
                    <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
                      <svg
                        className="w-6 h-6 text-green-600"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M5 13l4 10 10-10M12 15l4-4"
                        />
                      </svg>
                    </div>
                    <div className="text-left">
                      <Label>Ready to upload</Label>
                      <p className="text-sm text-slate-600 mt-1 break-all">
                        {uploadedFile.name}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="primary"
                    onClick={handleUpload}
                    disabled={state.isLoading}
                  >
                    {state.isLoading ? "Processing..." : "Find Motif & Continue"}
                  </Button>
                  <button
                    onClick={handleRemove}
                    className="text-sm text-slate-500 hover:text-slate-700 underline-offset-2 hover:underline"
                  >
                    Remove file
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="w-16 h-16 mx-auto rounded-full bg-marigold flex items-center justify-center">
                    <svg
                      className="w-8 h-8 text-indigo-ink"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M7 16a4 4 0 11-8 0 4 4 0 018 0zM5 20v-5.59l-2 2V20h4z"
                      />
                    </svg>
                  </div>
                  <div>
                    <Label>Drop your image here</Label>
                    <p className="text-sm text-slate-500 mt-1">
                      JPG or PNG only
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
                    className="cursor-pointer rounded-xl font-semibold transition-all duration-100 motion-safe:active:translate-y-px bg-ivory text-indigo border border-indigo hover:bg-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-terracotta inline-flex items-center justify-center h-[48px] px-4"
                  >
                    Choose Image
                  </label>
                  <p className="text-xs text-slate-400">
                    or drag and drop to the area above
                  </p>
                </div>
              )}
            </div>
          </Card>

          {/* Error Display */}
          {state.error && (
            <ErrorBox
              title="Oops! Something went wrong"
              message={state.error}
              onRetry={handleUpload}
            />
          )}

          {/* Divider */}
          <FolkDivider />

          {/* Sample Motif */}
          <Card className="p-4 sm:p-6">
            <div className="flex items-center space-x-3">
              <Image
                src="/placeholder-motif.svg"
                alt="Sample motif"
                width={64}
                height={64}
                className="w-16 h-16"
              />
              <div>
                <h3 className="font-medium text-indigo-ink">
                  Sample Motif
                </h3>
                <p className="text-sm text-slate-500">
                  Temple carvings, block prints, natural patterns
                </p>
              </div>
            </div>
          </Card>
        </div>
      </main>

      {/* Footer */}
      <footer className="p-4 sm:p-6 lg:p-8">
        <div className="text-center text-sm text-slate-500">
          <p>
            Made with ❤️ for Uttar Pradesh&apos;s rich textile heritage
          </p>
        </div>
      </footer>
    </div>
  );
}