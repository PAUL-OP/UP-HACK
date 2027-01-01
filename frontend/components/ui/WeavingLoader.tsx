"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { useText } from "@/components/voice/language";
import styles from "./weaving-loader.module.css";

// What we are doing, in order. We cannot see how far the server is, so there is no percentage.
const LINES = {
  motif: ["motif1", "motif2", "motif3"],
  chart: ["chart1", "chart2", "chart3"],
  sample: ["sample"],
  crop: ["crop", "motif3"],
} as const;
const NEXT_LINE_MS = 9000;

// One quarter of the woven motif. It is mirrored to make the whole, like a real carpet.
// 0 = ground, 1 = red, 2 = yellow, 3 = blue
const QUARTER = [
  [3, 3, 3, 3, 3, 3, 3],
  [3, 0, 0, 0, 0, 0, 2],
  [3, 0, 2, 0, 0, 1, 1],
  [3, 0, 0, 1, 0, 1, 2],
  [3, 0, 0, 0, 2, 1, 1],
  [3, 0, 1, 1, 1, 2, 3],
  [3, 2, 1, 2, 1, 3, 2],
];
const COLOURS = ["#FFF9EE", "#D95B32", "#F6C33D", "#176B70"];
const mirror = <T,>(half: T[]) => [...half, ...half.slice(0, -1).reverse()];
const ROWS = mirror(QUARTER.map((row) => mirror(row)));
const CELL = 10;
const LEFT = 55;
const TOP = 15;

const CABLES = ["#D95B32", "#F6C33D", "#B02A5B", "#176B70"];
const HANGERS = [40, 60, 80, 100, 120, 140, 160, 180, 200];
const archY = (x: number, lift: number) => 118 - lift + ((x - 120) / 100) ** 2 * lift;

/** Covers the page while a motif or a chart is being made. */
export function WeavingLoader({ kind }: { kind: keyof typeof LINES }) {
  const { t } = useText("loader");
  const [line, setLine] = useState(0);
  const lines = LINES[kind];
  // A sample, a crop or a chart takes a few seconds, so its loader runs faster: 3.2 s instead of 8 s.
  const pace = kind === "motif" ? 1 : 0.4;
  const after = (seconds: number) => ({ animationDelay: `${(seconds * pace).toFixed(3)}s` });

  useEffect(() => {
    const timer = setInterval(() => setLine((n) => Math.min(n + 1, lines.length - 1)), NEXT_LINE_MS);
    return () => clearInterval(timer);
  }, [lines]);

  return (
    <div role="status" className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-6 bg-parchment px-6 text-center">
      <svg viewBox="0 0 240 160" aria-hidden="true" className="w-full max-w-sm" style={{ "--cycle": `${8 * pace}s` } as CSSProperties}>
        {/* Setu: coloured threads cross the gap and become a bridge */}
        <g className={styles.bridge}>
          {CABLES.map((colour, i) => {
            const lift = 84 - i * 7;
            return (
              <path
                key={colour}
                d={`M20 118 Q120 ${118 - lift * 2} 220 118`}
                pathLength={1}
                fill="none"
                stroke={colour}
                strokeWidth={3}
                strokeLinecap="round"
                className={styles.thread}
                style={after(i * 0.18)}
              />
            );
          })}
          {HANGERS.map((x, i) => (
            <path
              key={x}
              d={`M${x} ${archY(x, 63)} V118`}
              pathLength={1}
              stroke="#1C1F4A"
              strokeWidth={1.5}
              className={styles.thread}
              style={after(0.7 + i * 0.07)}
            />
          ))}
          <path d="M12 119 H228" pathLength={1} stroke="#1C1F4A" strokeWidth={4} strokeLinecap="round" className={styles.thread} style={after(0.4)} />
        </g>

        {/* Then the same colours are woven into a motif, one row at a time */}
        {ROWS.map((row, y) => (
          <g key={y} className={styles.row} style={after((ROWS.length - y) * 0.1)}>
            {row.map((colour, x) => (
              <rect key={x} x={LEFT + x * CELL} y={TOP + y * CELL} width={CELL - 0.8} height={CELL - 0.8} rx={2} fill={COLOURS[colour]} />
            ))}
          </g>
        ))}
      </svg>

      <div className="space-y-2">
        <p className="font-display text-2xl font-bold leading-snug text-indigo text-balance">{t(lines[line])}</p>
        {kind === "motif" && <p className="text-sm text-indigo-muted">{t("wait")}</p>}
      </div>
    </div>
  );
}
