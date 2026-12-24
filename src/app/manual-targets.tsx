"use client";

import { useId, useRef, useState } from "react";
import { ManualTargets, selectionError, targetLimit, validSelection } from "../lib/schemas/manual-targets";
import { ListPlus } from "lucide-react";

export function useManualTargets(busy: boolean, focus?: string, initial = "") {
  const [text, setText] = useState(initial);
  const dialog = useRef<HTMLDialogElement>(null);
  const previous = useRef(initial);
  const hint = useId();
  const lines = text.split("\n").map(line => line.trim()).filter(Boolean);
  const parsed = ManualTargets.safeParse(lines);
  const manualTargets = parsed.data;
  const error = !parsed.success ? parsed.error.issues[0]?.message
    : !validSelection({ focus, manualTargets }) ? selectionError : undefined;

  const field = (
    <div className="manual-targets-targets">
      <button type="button" className="manual-targets-trigger" disabled={busy} aria-haspopup="dialog"
        onClick={() => { previous.current = text; dialog.current?.showModal(); }}>
        <ListPlus size={16} aria-hidden />
        {error ? "Check words" : "Words to practise"}
      </button>
      {lines.length > 0 && <div className="manual-targets-chips flex gap-[.35rem] flex-wrap mb-[.45rem]">
        {lines.map((word, i) => <button key={i} type="button" disabled={busy}
          aria-label={`Remove ${word}`} onClick={() => setText(lines.filter((_, n) => n !== i).join("\n"))}>
          <span lang="de">{word}</span> ×
        </button>)}
      </div>}
      <dialog ref={dialog} aria-label="Custom vocabulary" onCancel={() => setText(previous.current)}>
        <h2>Custom vocabulary</h2>
        <label>
          German words or phrases
          <textarea lang="de" rows={targetLimit} value={text} disabled={busy} aria-describedby={hint}
            aria-invalid={!!error} placeholder={"der Termin\neinen Kaffee bestellen"}
            onChange={event => setText(event.target.value)} />
        </label>
        <small id={hint} role={error ? "alert" : undefined}>
          {error ?? `Add up to ${focus ? targetLimit - 1 : targetLimit} for this conversation, one per line.`}
        </small>
        <footer>
          <button type="button" onClick={() => { setText(previous.current); dialog.current?.close(); }}>Cancel</button>
          <button type="button" disabled={!!error} onClick={() => dialog.current?.close()}>Done</button>
        </footer>
      </dialog>
    </div>
  );
  return { field, manualTargets, invalid: !!error, setText, text, error };
}
