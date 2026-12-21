"use client";
import { useState, useTransition } from "react";
import { forget } from "./actions";

export function Forget({ pattern }: { pattern?: string }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const label = pattern ? "Forget this pattern" : "Delete all learning memory";
  if (!confirming)
    return (
      <button type="button" className="text-sm underline" onClick={() => setConfirming(true)}>
        {label}
      </button>
    );
  return (
    <div className="grid gap-2 text-sm" role="group" aria-label={label}>
      <p>
        Remove {pattern ? "this pattern" : "all patterns"} from memory and progress? Your reports will stay. Memory will also hide older corrections without a pattern. Future
        conversations can add new examples.
      </p>
      <div className="flex gap-4">
        <button
          disabled={pending}
          className="underline"
          onClick={() =>
            start(async () => {
              try {
                await forget(pattern ?? "all");
                setConfirming(false);
              } catch {
                setFailed(true);
              }
            })
          }
        >
          {pending ? "Removing…" : "Confirm deletion"}
        </button>
        <button
          disabled={pending}
          onClick={() => {
            setConfirming(false);
            setFailed(false);
          }}
        >
          Cancel
        </button>
      </div>
      {failed && <p role="alert">Could not remove memory. Please try again.</p>}
    </div>
  );
}
