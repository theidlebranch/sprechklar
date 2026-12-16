"use client";

import { useRef, useState } from "react";
import { insertDictation } from "../../lib/dictation";

const limit = 2000;

export function useDictation(draft: string) {
  const editor = useRef<HTMLTextAreaElement>(null);
  const insertion = useRef({ start: 0, end: 0, base: "" });
  const [listening, setListening] = useState(false);
  const [preview, setPreview] = useState("");
  const [caret, setCaret] = useState<number | null>(null);
  const [rejected, setRejected] = useState("");

  function onBusy(busy: boolean) {
    if (busy) {
      const field = editor.current;
      insertion.current = {
        start: field?.selectionStart ?? draft.length,
        end: field?.selectionEnd ?? draft.length,
        base: draft,
      };
      setRejected("");
      setPreview(draft);
    }
    setListening(busy);
  }

  function placed(spoken: string) {
    const { base, start, end } = insertion.current;
    return insertDictation(base, start, end, spoken);
  }

  return {
    editor,
    listening,
    caret,
    rejected,
    value: listening ? preview : draft,
    onBusy,
    onPreview(spoken: string) {
      setPreview(placed(spoken).text);
    },
    take(spoken: string) {
      const next = placed(spoken);
      if (next.text.length > limit) {
        setRejected("That transcript is too long. Try a shorter message.");
        setPreview("");
        return null;
      }
      setCaret(next.caret);
      setPreview("");
      return next.text;
    },
  };
}
