"use client";

import { ArrowUp } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { InputGroup } from "../ui/controls";

type Props = {
  value: string;
  onChange: (value: string) => void;
  listening: boolean;
  disabled: boolean;
  children: ReactNode;
};

export function Composer({ value, onChange, listening, disabled, children }: Props) {
  const editor = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (!disabled && !listening) editor.current?.focus({ preventScroll: true });
  }, [disabled, listening]);

  useLayoutEffect(() => {
    const field = editor.current;
    if (!field) return;
    field.style.height = "auto";
    field.style.height = field.scrollHeight + "px";
    if (listening) field.scrollTop = field.scrollHeight;
  }, [value, listening]);

  return (
    <InputGroup label="Message composer">
      <textarea ref={editor} aria-label="Your message" lang="de" spellCheck={false} rows={1} maxLength={2000}
        placeholder="Type or dictate a message…" value={value} readOnly={listening} disabled={disabled}
        onChange={event => onChange(event.target.value)}
        onKeyDown={event => {
          if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
          event.preventDefault();
          if (!listening && value.trim()) event.currentTarget.form?.requestSubmit();
        }} />
      <div className="composer-actions">
        {children}
        <button type="submit" className="send-icon" disabled={disabled || listening || !value.trim()} aria-label="Send message" title="Send message">
          <ArrowUp size={18} aria-hidden />
        </button>
      </div>
    </InputGroup>
  );
}
