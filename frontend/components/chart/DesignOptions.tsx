"use client";

import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useText } from "@/components/voice/language";

/** The names match POST /api/chart, so a choice can be sent as it is. */
export interface DesignChoice {
  width_ft: number;
  length_ft: number;
  /** "#RRGGBB", or null to keep the motif's own background. */
  background_colour: string | null;
  border: boolean;
}

const CARPET_TYPES = [
  { name: "floor", width_ft: 5, length_ft: 7 },
  { name: "runner", width_ft: 2.5, length_ft: 8 },
  { name: "wall", width_ft: 2, length_ft: 3 },
] as const;

const BACKGROUNDS = [
  { name: "original", hex: null },
  { name: "cream", hex: "#FAF0DC" },
  { name: "maroon", hex: "#6B1420" },
  { name: "blue", hex: "#143C78" },
  { name: "green", hex: "#1E5A3C" },
  { name: "yellow", hex: "#D7A032" },
  { name: "black", hex: "#1E1A1C" },
] as const;

export const DEFAULT_DESIGN_CHOICE: DesignChoice = {
  width_ft: 5,
  length_ft: 7,
  background_colour: null,
  border: true,
};

export interface DesignOptionsProps {
  value: DesignChoice;
  onChange: (choice: DesignChoice) => void;
  disabled?: boolean;
}

/** Shows the choices and reports them. The page decides when to make a chart. */
export function DesignOptions({ value, onChange, disabled }: DesignOptionsProps) {
  const { t } = useText("chart");
  const id = useId(); // keeps the radio groups apart if it is used twice
  const change = (part: Partial<DesignChoice>) => onChange({ ...value, ...part });

  return (
    <div className="space-y-4">
      <Group title={t("type")} columns="grid-cols-3" disabled={disabled}>
        {CARPET_TYPES.map(({ name, width_ft, length_ft }) => (
          <Option
            key={name}
            group={`${id}-type`}
            checked={value.width_ft === width_ft && value.length_ft === length_ft}
            onSelect={() => change({ width_ft, length_ft })}
          >
            <span
              aria-hidden="true"
              className="mb-1 rounded-[2px] border-2 border-terracotta bg-terracotta-soft"
              style={{ width: width_ft * 5, height: length_ft * 5 }}
            />
            <span className="mt-auto font-semibold">{t(name)}</span>
            <span className="text-indigo-muted tabular-nums">{t("size", { width: width_ft, length: length_ft })}</span>
          </Option>
        ))}
      </Group>

      <Group title={t("background")} columns="grid-cols-4" disabled={disabled}>
        {BACKGROUNDS.map(({ name, hex }) => (
          <Option
            key={name}
            group={`${id}-background`}
            checked={value.background_colour === hex}
            onSelect={() => change({ background_colour: hex })}
          >
            <span
              aria-hidden="true"
              className={cn(
                "size-7 rounded-full border border-indigo/30",
                hex === null && "border-2 border-dashed border-indigo/50"
              )}
              style={hex ? { backgroundColor: hex } : undefined}
            />
            <span className="font-semibold">{t(name)}</span>
          </Option>
        ))}
      </Group>

      <Group title={t("border")} columns="grid-cols-2" disabled={disabled}>
        {[true, false].map((border) => (
          <Option
            key={String(border)}
            group={`${id}-border`}
            checked={value.border === border}
            onSelect={() => change({ border })}
          >
            <span className="font-semibold">{border ? t("withBorder") : t("withoutBorder")}</span>
          </Option>
        ))}
      </Group>
    </div>
  );
}

function Group({ title, columns, disabled, children }: {
  title: string;
  columns: string;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <fieldset disabled={disabled} className="min-w-0 disabled:opacity-50">
      <legend className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-indigo">
        {title}
      </legend>
      <div className={cn("grid gap-2", columns)}>{children}</div>
    </fieldset>
  );
}

/** A real radio button, hidden behind a card that is easy to tap. */
function Option({ group, checked, onSelect, children }: {
  group: string;
  checked: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  return (
    <label
      className={cn(
        "relative flex min-h-12 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl border-[1.5px] px-1 py-2 text-center text-xs text-indigo transition-colors",
        "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-terracotta/50 has-[:disabled]:cursor-not-allowed",
        checked ? "border-terracotta bg-terracotta-soft" : "border-sand-line bg-ivory"
      )}
    >
      <input type="radio" name={group} checked={checked} onChange={onSelect} className="sr-only" />
      {children}
    </label>
  );
}
