"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { Check, X } from "lucide-react";
import { Button, ErrorBox } from "@/components/ui";
import { useText } from "@/components/voice/language";
import { dragBox, FULL, startBox, type CropBox, type Part } from "./crop-box";

// A corner handle is 44px and sits half outside the frame. On a small frame it moves further
// out, so that the handles never cover each other and the middle can still be dragged.
const OUTSIDE = "calc(clamp(0px, (100% - 24px) / 2, 22px) - 44px)";
const CORNERS: { part: Part; label: "cornerTopLeft" | "cornerTopRight" | "cornerBottomLeft" | "cornerBottomRight"; at: CSSProperties; dot: string; cursor: string }[] = [
  { part: "topLeft", label: "cornerTopLeft", at: { top: OUTSIDE, left: OUTSIDE }, dot: "-top-2 -left-2", cursor: "cursor-nwse-resize" },
  { part: "topRight", label: "cornerTopRight", at: { top: OUTSIDE, right: OUTSIDE }, dot: "-top-2 -right-2", cursor: "cursor-nesw-resize" },
  { part: "bottomLeft", label: "cornerBottomLeft", at: { bottom: OUTSIDE, left: OUTSIDE }, dot: "-bottom-2 -left-2", cursor: "cursor-nesw-resize" },
  { part: "bottomRight", label: "cornerBottomRight", at: { bottom: OUTSIDE, right: OUTSIDE }, dot: "-bottom-2 -right-2", cursor: "cursor-nwse-resize" },
];
const ARROWS: Record<string, [down: number, right: number]> = {
  ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1],
};
const STEP = 10; // 1% of the photo for one key press, 5% with Shift
const percent = (value: number) => `${(value / FULL) * 100}%`;

type Props = {
  photo: File;
  found: unknown; // box_2d from the server, if there is one
  failed: boolean;
  busy: boolean;
  onUse: (box: CropBox) => void;
  onCancel: () => void;
};

/** The whole photo with a frame on it. The customer moves the frame and changes its size. */
export function CropPhoto({ photo, found, failed, busy, onUse, onCancel }: Props) {
  const { t } = useText("design");
  const [url, setUrl] = useState("");
  const [ratio, setRatio] = useState(0); // width / height, known once the photo has loaded
  const [broken, setBroken] = useState(false);
  const [box, setBox] = useState(() => startBox(found));
  const area = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ id: number; part: Part; box: CropBox; x: number; y: number } | null>(null);

  useEffect(() => {
    const made = URL.createObjectURL(photo);
    setUrl(made);
    return () => URL.revokeObjectURL(made);
  }, [photo]);

  useEffect(() => {
    if (ratio) frame.current?.focus({ preventScroll: true }); // the arrow keys work at once
  }, [ratio]);

  /** Where the pointer is on the photo, from 0 to 1000. */
  const place = (event: PointerEvent) => {
    const rect = area.current!.getBoundingClientRect();
    return { x: ((event.clientX - rect.left) / rect.width) * FULL, y: ((event.clientY - rect.top) / rect.height) * FULL };
  };

  const controls = (part: Part) => ({
    onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
      if (drag.current || event.button !== 0) return; // one finger at a time
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = { id: event.pointerId, part, box, ...place(event) };
    },
    onPointerMove: (event: PointerEvent) => {
      const from = drag.current;
      if (from?.id !== event.pointerId) return;
      const now = place(event);
      setBox(dragBox(from.box, from.part, now.y - from.y, now.x - from.x));
    },
    onLostPointerCapture: (event: PointerEvent) => {
      if (drag.current?.id === event.pointerId) drag.current = null;
    },
    onKeyDown: (event: KeyboardEvent) => {
      const arrow = ARROWS[event.key];
      if (!arrow || event.ctrlKey || event.altKey || event.metaKey) return;
      event.preventDefault(); // do not scroll the page
      const step = event.shiftKey ? STEP * 5 : STEP;
      setBox((now) => dragBox(now, part, arrow[0] * step, arrow[1] * step));
    },
  });

  return (
    <div className="space-y-4 text-center">
      <div className="space-y-1">
        <h2 className="font-display text-2xl font-bold text-indigo">{t("adjustCrop")}</h2>
        <p id="crop-help" className="text-sm text-indigo-muted text-balance">{t("cropHelp")}</p>
      </div>

      {broken ? (
        <ErrorBox className="text-left" message={t("photoFailed")} />
      ) : (
        <div className="px-[22px] py-3">
          <div
            ref={area}
            className="relative mx-auto select-none"
            style={{ width: ratio ? `min(100%, ${(60 * ratio).toFixed(3)}dvh)` : "100%", aspectRatio: ratio || 1 }}
          >
            <div className="absolute inset-0 overflow-hidden rounded-sm bg-sand-wash">
              {url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={url}
                  alt={t("yourPhoto")}
                  draggable={false}
                  onLoad={(event) => setRatio(event.currentTarget.naturalWidth / event.currentTarget.naturalHeight)}
                  onError={() => setBroken(true)}
                  className={`h-full w-full ${ratio ? "" : "invisible"}`}
                />
              )}
              {ratio > 0 && (
                <div
                  aria-hidden="true"
                  className="absolute shadow-[0_0_0_9999px_rgba(13,15,44,0.62)]"
                  style={{ top: percent(box[0]), left: percent(box[1]), height: percent(box[2] - box[0]), width: percent(box[3] - box[1]) }}
                />
              )}
            </div>

            {ratio > 0 && (
              <div
                data-box={box.join(",")}
                className="absolute"
                style={{ top: percent(box[0]), left: percent(box[1]), height: percent(box[2] - box[0]), width: percent(box[3] - box[1]) }}
              >
                <button
                  ref={frame}
                  type="button"
                  aria-label={t("moveFrame")}
                  aria-describedby="crop-help"
                  className="absolute inset-0 cursor-move touch-none outline-2 outline-marigold focus-visible:outline-4"
                  {...controls("all")}
                />
                {CORNERS.map(({ part, label, at, dot, cursor }) => (
                  <div key={part} className="group contents">
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute h-4 w-4 rounded-full border-2 border-indigo bg-marigold group-has-[:focus-visible]:ring-4 group-has-[:focus-visible]:ring-terracotta ${dot}`}
                    />
                    <button
                      type="button"
                      aria-label={t(label)}
                      aria-describedby="crop-help"
                      className={`absolute h-11 w-11 touch-none outline-none ${cursor}`}
                      style={at}
                      {...controls(part)}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {failed && <ErrorBox className="text-left" title={t("cropFailedTitle")} message={t("cropFailed")} />}

      <div className="flex gap-3">
        <Button variant="secondary" onClick={onCancel} disabled={busy} className="flex-1">
          <X className="h-4 w-4" strokeWidth={2.4} />
          {t("cancelCrop")}
        </Button>
        <Button onClick={() => onUse(box)} disabled={busy || !ratio || broken} className="flex-[1.4] whitespace-nowrap px-3">
          <Check className="h-4 w-4" strokeWidth={2.5} />
          {t("useCrop")}
        </Button>
      </div>
    </div>
  );
}
