"use client";
import { useState, useTransition } from "react";
import { forget } from "./actions";

export function Forget({ skill }: { skill?: string }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const label = skill ? "Forget this skill" : "Delete all learning memory";
  if (!confirming)
    return (
      <button type="button" className="text-sm text-muted hover:text-error" onClick={() => setConfirming(true)}>
        {label}
      </button>
    );
  return (
    <div className="grid gap-2 text-sm" role="group" aria-label={label}>
      <p>
        {skill
          ? "Remove all examples of this skill from Memory?"
          : "Remove all saved examples, including words and older learning memory?"}{" "}
        Your reports will stay. Future conversations can add new examples.
      </p>
      <div className="flex gap-4">
        <button
          disabled={pending}
          className="underline"
          onClick={() =>
            start(async () => {
              try {
                await forget(skill ?? "all");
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
