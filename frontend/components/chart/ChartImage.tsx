"use client";

import { useEffect, useRef, useState } from "react";
import { getApiBase } from "@/lib/api";
import { ErrorBox } from "@/components/ui/ErrorBox";
import { Skeleton } from "@/components/ui/Skeleton";

const LOAD_LIMIT_MS = 30000;

/** Backend images come as paths like /api/chart/<id>/preview. */
export function imageUrl(path: string): string {
  return path.startsWith("/api/") ? getApiBase().replace(/\/+$/, "") + path : path;
}

export interface ChartImageProps {
  src: string;
  alt: string;
  errorMessage: string;
  /** Real size in pixels or knots. It keeps the space free while loading. */
  width: number;
  height: number;
}

/** An image with a loading placeholder and a clear message when it fails. */
export function ChartImage(props: ChartImageProps) {
  // A new address starts fresh, so an old error or old picture never stays.
  return <LoadedImage key={props.src} {...props} />;
}

function LoadedImage({ src, alt, errorMessage, width, height }: ChartImageProps) {
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [attempt, setAttempt] = useState(0);
  const [enlarged, setEnlarged] = useState(false);
  const image = useRef<HTMLImageElement>(null);

  // Do not wait for ever if the server never answers.
  useEffect(() => {
    if (status !== "loading") return;
    const timer = setTimeout(() => setStatus("failed"), LOAD_LIMIT_MS);
    return () => clearTimeout(timer);
  }, [status, attempt]);

  function onLoad() {
    const element = image.current;
    if (!element) return;
    // Hard edges when the picture is enlarged, normal smoothing when it is not.
    setEnlarged(element.naturalWidth < element.clientWidth * window.devicePixelRatio);
    setStatus("ready");
  }

  function onRetry() {
    setAttempt((n) => n + 1);
    setStatus("loading");
  }

  return (
    <div className="relative w-full" style={{ aspectRatio: `${width} / ${height}` }}>
      {status === "loading" && <Skeleton className="absolute inset-0 rounded-none bg-indigo/15" />}
      {status === "failed" ? (
        <div role="alert" className="sticky left-0 top-0 w-64 max-w-full p-2">
          <ErrorBox message={errorMessage} onRetry={onRetry} />
        </div>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- must stay exact, not resized
        <img
          key={attempt}
          ref={image}
          src={imageUrl(src)}
          alt={alt}
          onLoad={onLoad}
          onError={() => setStatus("failed")}
          className={`absolute inset-0 h-full w-full ${status === "ready" ? "" : "opacity-0"}`}
          style={{ imageRendering: enlarged ? "pixelated" : "auto" }}
        />
      )}
    </div>
  );
}
