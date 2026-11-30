"use client";

import { RadioGroup as RadioGroupPrimitive } from "radix-ui";

import { POSITION_NAMES } from "@/components/shared/position-chip";
import { cn } from "@/lib/utils";
import { POSITIONS, type Position } from "@/lib/validations/profile";

// Position as 4 big tiles (design.md 11.2). Keyboard: arrow keys move between tiles.
type PositionPickerProps = {
  value: Position | "";
  onChange: (value: Position) => void;
  invalid?: boolean;
  describedBy?: string;
  disabled?: boolean;
};

export function PositionPicker({
  value,
  onChange,
  invalid,
  describedBy,
  disabled,
}: PositionPickerProps) {
  return (
    <RadioGroupPrimitive.Root
      value={value}
      onValueChange={(next) => onChange(next as Position)}
      aria-label="Position"
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      disabled={disabled}
      className="grid grid-cols-2 gap-2 sm:grid-cols-4"
    >
      {POSITIONS.map((position) => (
        <RadioGroupPrimitive.Item
          key={position}
          value={position}
          className={cn(
            "flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-md border border-border bg-surface px-2 py-2 transition-colors duration-[120ms]",
            "hover:bg-surface-raised focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
            "data-[state=checked]:border-primary data-[state=checked]:bg-primary/10",
            invalid && "border-loss",
          )}
        >
          <span className="font-display text-2xl leading-none font-bold">{position}</span>
          <span className="text-xs text-text-muted">{POSITION_NAMES[position]}</span>
        </RadioGroupPrimitive.Item>
      ))}
    </RadioGroupPrimitive.Root>
  );
}
