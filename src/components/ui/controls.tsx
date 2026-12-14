"use client";

import { useSyncExternalStore } from "react";
import type { ComponentProps, ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { Select as Root, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@ui-sdk/react/select";
import { Tooltip, TooltipTrigger, TooltipContent } from "@ui-sdk/react/tooltip";
export { Button } from "@ui-sdk/react/button";
export { Field, FieldLabel, FieldDescription } from "@ui-sdk/react/field";
export { Input } from "@ui-sdk/react/input";

type GroupProps = { label: string; children: ReactNode };

export function InputGroup({ label, children }: GroupProps) {
  return <div role="group" aria-label={label} className="input-group">{children}</div>;
}

export function ButtonGroup({ label, children }: GroupProps) {
  return <div role="group" aria-label={label} className="actions">{children}</div>;
}

export function StatusMessage({ children }: { children: ReactNode }) {
  return <p role="alert" className="practice-error">{children}</p>;
}

export function IconButton({ label, disabled, onClick, ...props }: ComponentProps<"button"> & { label: string }) {
  return (
    <Tooltip>
      <TooltipTrigger type="button" className="reply-icon" aria-label={label} {...props}
        aria-disabled={disabled || undefined}
        onClick={event => disabled ? event.preventDefault() : onClick?.(event)} />
      <TooltipContent className="tooltip">{label}</TooltipContent>
    </Tooltip>
  );
}

type SelectProps = {
  label: string;
  options: { value: string; label: string; badge?: ReactNode }[];
  value: string;
  disabled?: boolean;
  onChange: (value: string) => void;
};

const subscribe = () => () => {};

export function Select({ label, options, value, disabled, onChange }: SelectProps) {
  // Chrome rewrites the SDK's hidden form textarea styles before hydration.
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  const selected = options.find(item => item.value === value);
  if (!hydrated) return (
    <button className="select-trigger" type="button" disabled aria-label={label}>
      <span>{selected?.label}</span>{selected?.badge}<ChevronDown size={14} aria-hidden />
    </button>
  );
  return (
    <Root items={options} value={value} disabled={disabled}
      onValueChange={(next) => { if (next !== null) onChange(next); }}>
      <SelectTrigger aria-label={label} className="select-trigger">
        <SelectValue />{selected?.badge}<ChevronDown size={14} aria-hidden />
      </SelectTrigger>
      <SelectContent className="options">
        {options.map((item) => <SelectItem key={item.value} value={item.value}>
          {item.badge ? <span className="option-with-badge">{item.label}{item.badge}</span> : item.label}
        </SelectItem>)}
      </SelectContent>
    </Root>
  );
}
