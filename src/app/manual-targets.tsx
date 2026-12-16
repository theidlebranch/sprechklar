"use client";

import { useId, useState } from "react";
import { ManualTargets, selectionError, targetLimit, validSelection } from "../lib/schemas/manual-targets";
import styles from "./manual-targets.module.css";

export function useManualTargets(busy: boolean, focus?: string, initial = "") {
  const [text, setText] = useState(initial);
  const hint = useId();
  const lines = text.split("\n").map(line => line.trim()).filter(Boolean);
  const parsed = ManualTargets.safeParse(lines);
  const manualTargets = parsed.data;
  const error = !parsed.success ? parsed.error.issues[0]?.message
    : !validSelection({ focus, manualTargets }) ? selectionError : undefined;

  const field = (
    <details className={styles.targets} open={!!initial}>
      <summary>Vocabulary (optional){lines.length > 0 && ` · ${error ? "Check entries" : lines.length}`}</summary>
      <label>
        German words or phrases
        <textarea lang="de" rows={targetLimit} value={text} disabled={busy} aria-describedby={hint}
          aria-invalid={!!error} placeholder={"der Termin\neinen Kaffee bestellen"}
          onChange={event => setText(event.target.value)} />
      </label>
      <small id={hint} role={error ? "alert" : undefined}>
        {error ?? `Add up to ${focus ? targetLimit - 1 : targetLimit} for this conversation, one per line.`}
      </small>
    </details>
  );
  return { field, manualTargets, invalid: !!error, setText };
}
