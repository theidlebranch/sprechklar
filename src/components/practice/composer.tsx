"use client";

import { ArrowUp } from "lucide-react";
import { useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";
import { InputGroup } from "../ui/controls";

type Props = {
  value: string;
  onChange: (value: string) => void;
  listening: boolean;
  disabled: boolean;
  children: ReactNode;
  editorRef?: RefObject<HTMLTextAreaElement | null>;
  caret?: number | null;
};

export function Composer({ value, onChange, listening, disabled, children, editorRef, caret = null }: Props) {
  const editor = useRef<HTMLTextAreaElement>(null);
  const placed = useRef<number | null>(null);
  const wasListening = useRef(false);
  function attach(node: HTMLTextAreaElement | null) {
    editor.current = node;
    if (editorRef) editorRef.current = node;
  }
  useLayoutEffect(() => {
    const field = editor.current;
    if (!field) return;
    field.style.overflowY = "hidden";
    field.style.height = "auto";
    field.style.height = field.scrollHeight + "px";
    if (field.scrollHeight > field.clientHeight) field.style.overflowY = "auto";
    const stopped = wasListening.current && !listening;
    wasListening.current = listening;
    if (listening) {
      field.scrollTop = field.scrollHeight;
      placed.current = null;
      return;
    }
    if (disabled) return;
    if (stopped || document.activeElement !== field) field.focus({ preventScroll: true });
    if (stopped && caret != null && placed.current !== caret) {
      field.setSelectionRange(caret, caret);
      placed.current = caret;
    }
  }, [value, listening, disabled, caret]);

  return (
    <InputGroup label="Message composer">
      <textarea ref={attach} aria-label="Your message" lang="de" spellCheck={false} rows={1} maxLength={2000}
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
          Send <ArrowUp size={16} aria-hidden />
        </button>
      </div>
    </InputGroup>
  );
}
