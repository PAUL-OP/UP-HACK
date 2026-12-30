"use client";

import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** The names match POST /api/chart, so a choice can be sent as it is. */
export interface DesignChoice {
  width_ft: number;
  length_ft: number;
  /** "#RRGGBB", or null to keep the motif's own background. */
  background_colour: string | null;
  border: boolean;
}

// All visible text of this file. Can move to messages/ later.
const TEXT = {
  type: "Carpet type",
  size: (width: number, length: number) => `${width} × ${length} ft`,
  background: "Background colour",
  border: "Border",
  withBorder: "With border",
  withoutBorder: "No border",
};

const CARPET_TYPES = [
  { name: "Floor", width_ft: 5, length_ft: 7 },
  { name: "Runner", width_ft: 2.5, length_ft: 8 },
  { name: "Wall hanging", width_ft: 2, length_ft: 3 },
];

const BACKGROUNDS = [
  { name: "Original", hex: null },
  { name: "Cream", hex: "#FAF0DC" },
  { name: "Maroon", hex: "#6B1420" },
  { name: "Blue", hex: "#143C78" },
  { name: "Green", hex: "#1E5A3C" },
  { name: "Yellow", hex: "#D7A032" },
  { name: "Black", hex: "#1E1A1C" },
];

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
  const id = useId(); // keeps the radio groups apart if it is used twice
  const change = (part: Partial<DesignChoice>) => onChange({ ...value, ...part });

  return (
    <div className="space-y-4">
      <Group title={TEXT.type} columns="grid-cols-3" disabled={disabled}>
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
            <span className="mt-auto font-semibold">{name}</span>
            <span className="text-indigo-muted tabular-nums">{TEXT.size(width_ft, length_ft)}</span>
          </Option>
        ))}
      </Group>

      <Group title={TEXT.background} columns="grid-cols-4" disabled={disabled}>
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
            <span className="font-semibold">{name}</span>
          </Option>
        ))}
      </Group>

      <Group title={TEXT.border} columns="grid-cols-2" disabled={disabled}>
        {[true, false].map((border) => (
          <Option
            key={String(border)}
            group={`${id}-border`}
            checked={value.border === border}
            onSelect={() => change({ border })}
          >
            <span className="font-semibold">{border ? TEXT.withBorder : TEXT.withoutBorder}</span>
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
