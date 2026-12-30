"use client";

import { useEffect, useRef } from "react";
import type { Chart } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { ChartImage, imageUrl } from "./ChartImage";

// All visible text of this file. Can move to messages/ later.
const TEXT = {
  previewTitle: "Your carpet",
  previewAlt: "Preview of the whole carpet",
  previewFailed: "The carpet picture could not be loaded.",
  zoomTitle: "Knot chart, close up",
  zoomHint: "Each small square is one knot. Drag to look around.",
  zoomAlt: "Part of the knot chart with single knots",
  zoomFailed: "The knot chart could not be loaded.",
  openChart: "Open full chart",
};

const KNOT_PX = 8; // size of one knot on screen in the close-up

/** The whole carpet. Also used on the passport page. */
export function CarpetPreview({ chart }: { chart: Chart }) {
  return (
    <div className="overflow-hidden rounded-lg border border-indigo/20">
      <ChartImage
        src={chart.preview_url}
        alt={TEXT.previewAlt}
        errorMessage={TEXT.previewFailed}
        width={chart.grid_width}
        height={chart.grid_height}
      />
    </div>
  );
}

/** The carpet, a close-up of its knot chart, and a link to the full chart. */
export function KnotChart({ chart }: { chart: Chart }) {
  return (
    <div className="space-y-4 pt-2">
      <section className="space-y-2">
        <h3 className="text-sm font-medium text-indigo-ink">{TEXT.previewTitle}</h3>
        <CarpetPreview chart={chart} />
      </section>

      <section className="space-y-2">
        <h3 className="text-sm font-medium text-indigo-ink">{TEXT.zoomTitle}</h3>
        <CloseUp key={chart.chart_url} chart={chart} />
        <p className="text-xs text-slate-600">{TEXT.zoomHint}</p>
      </section>

      <Button asChild variant="secondary" className="w-full">
        <a href={imageUrl(chart.chart_url)} target="_blank" rel="noreferrer">
          {TEXT.openChart}
        </a>
      </Button>
    </div>
  );
}

function CloseUp({ chart }: { chart: Chart }) {
  const frame = useRef<HTMLDivElement>(null);
  const { grid_width: width, grid_height: height } = chart;

  // Start near the middle of the first motif: past the border, which is 1/8 of
  // the shorter side, plus about half a motif.
  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    const middle = Math.min(width, height) * (1 / 8 + 1 / 10) * KNOT_PX;
    element.scrollLeft = middle - element.clientWidth / 2;
    element.scrollTop = middle - element.clientHeight / 2;
  }, [width, height]);

  return (
    <div
      ref={frame}
      role="region"
      aria-label={TEXT.zoomTitle}
      tabIndex={0}
      className="h-72 overflow-auto rounded-lg border border-indigo/20 bg-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta"
    >
      {/* One extra pixel: the chart ends with a grid line. */}
      <div style={{ width: width * KNOT_PX + 1 }}>
        <ChartImage
          src={chart.chart_url}
          alt={TEXT.zoomAlt}
          errorMessage={TEXT.zoomFailed}
          width={width * KNOT_PX + 1}
          height={height * KNOT_PX + 1}
        />
      </div>
    </div>
  );
}
