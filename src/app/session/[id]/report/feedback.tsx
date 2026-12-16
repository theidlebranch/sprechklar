"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { Button, ButtonGroup, StatusMessage } from "../../../../components/ui/controls";
import { SubmitTurn } from "../../../../lib/schemas/text-practice";
import type { Feedback, FeedbackAction } from "../../../../lib/schemas/feedback";
import { postPractice } from "../../../practice-request";
import s from "./report.module.css";

type Report = { id: string; revision: number };

function useFeedback(id: string) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [error, setError] = useState("");
  function submit(input: FeedbackAction, onSaved?: () => void) {
    setError("");
    start(async () => {
      try {
        await postPractice(`/api/sessions/${id}/feedback`, input, z.object({ ok: z.literal(true) }));
        if (input.action === "deleteSession") window.location.replace("/history");
        else if (input.action === "deleteTranscript") window.location.replace(`/session/${id}/report`);
        else {
          onSaved?.();
          router.refresh();
        }
      } catch (failure) {
        setError(failure instanceof Error ? failure.message : "Could not update this report. Please try again.");
      }
    });
  }
  return { busy, submit, error };
}

type TurnProps = Report & {
  turnIndex: number;
  text: string;
  disputed: boolean;
  edited: boolean;
  dismissed: Feedback["dismissed"];
  suggestion: Feedback["suggestion"];
  checked: boolean;
  corrections: { said: string; better: string; explanation?: string }[];
};

export function TurnFeedback({
  id, revision, turnIndex, text, disputed, edited, dismissed, suggestion, checked, corrections,
}: TurnProps) {
  const { busy, submit, error } = useFeedback(id);
  const [draft, setDraft] = useState<string | null>(null);
  const target = { revision, turnIndex };
  const reviewing = suggestion?.turnIndex === turnIndex;
  return (
    <fieldset className={s.controls} disabled={busy} aria-label="Message feedback">
      {corrections.map(({ said, better, explanation }, i) => (
        <div className={s.correction} key={i}>
          <strong>Try instead</strong>
          <p lang="de">{corrections.length > 1 && <span>{said} → </span>}{better}</p>
          {explanation && <p>{explanation}</p>}
          <Button type="button" onClick={() => submit({ ...target, action: "dismiss", said, better })}>
            This correction is wrong
          </Button>
        </div>
      ))}
      {disputed ? <small>Disputed · We’ve kept your time and reply count but set these words aside.</small>
        : edited && <small>Edited by you</small>}
      {draft !== null ? (
        <form className={s.editor} onSubmit={event => {
          event.preventDefault();
          submit({ ...target, action: "edit", text: draft }, () => setDraft(null));
        }}>
          <label>What I said
            <textarea autoFocus lang="de" maxLength={SubmitTurn.shape.text.maxLength ?? undefined} rows={3} value={draft} onChange={event => setDraft(event.target.value)} />
          </label>
          <small>Saving replaces the old wording and clears feedback for this reply.</small>
          <ButtonGroup label="Message changes">
            <Button type="submit" disabled={!draft.trim() || (!disputed && draft === text)}>Save wording</Button>
            <Button type="button" onClick={() => setDraft(null)}>Cancel</Button>
          </ButtonGroup>
        </form>
      ) : (
        <ButtonGroup label="Transcript actions">
          {!disputed && <Button type="button" onClick={() => submit({ ...target, action: "dispute" })}>I didn’t say that</Button>}
          <Button type="button" onClick={() => setDraft(text)}>Edit what I said</Button>
        </ButtonGroup>
      )}
      {!disputed && !suggestion && draft === null && (edited || dismissed.length > 0) && (
        <div className={s.recheck}>
          {dismissed.length > 0 && <strong>Correction dismissed</strong>}
          <small>A recheck sends this reply and nearby context to your model.</small>
          {dismissed.map(({ said, better }, i) => (
            <div key={i}>
              {dismissed.length > 1 && <q lang="de">{said}</q>}
              <Button type="button" onClick={() => submit({ ...target, action: "recheck", said, better })}>Recheck correction</Button>
            </div>
          ))}
          {edited && <Button type="button" onClick={() => submit({ ...target, action: "recheck" })}>Recheck this turn</Button>}
        </div>
      )}
      {reviewing && (
        <div className={s.review}>
          <strong>Review this suggestion</strong>
          <p lang="de">{suggestion.said} → {suggestion.better}</p>
          <p>{suggestion.explanation}</p>
          <small>Accept to include this correction in your progress.</small>
          <ButtonGroup label="Review suggestion">
            <Button type="button" onClick={() => submit({ ...target, action: "accept" })}>Accept suggestion</Button>
            <Button type="button" onClick={() => submit({ ...target, action: "reject" })}>Dismiss suggestion</Button>
          </ButtonGroup>
        </div>
      )}
      {checked && !suggestion && <small role="status">No correction suggested on recheck.</small>}
      {busy && <small role="status">Updating feedback…</small>}
      {error && <StatusMessage>{error}</StatusMessage>}
    </fieldset>
  );
}

export function DeleteControls({ id, revision, deleted }: Report & { deleted: boolean }) {
  const { busy, submit, error } = useFeedback(id);
  const [choice, setChoice] = useState<"deleteSession" | "deleteTranscript" | null>(null);
  return (
    <section className={s.manage} aria-label="Manage session">
      {choice ? <>
        <h3>{choice === "deleteTranscript" ? "Delete the transcript?" : "Delete this session?"}</h3>
        <p>{choice === "deleteTranscript"
          ? "Your conversation, feedback and recall evidence will be erased. The session and its activity counts will stay in History."
          : "This removes the session and all its data from History and Progress."} This cannot be undone. Cards already in Anki stay there.</p>
        <ButtonGroup label="Confirm deletion">
          <Button type="button" disabled={busy} onClick={() => setChoice(null)}>Cancel</Button>
          <Button type="button" disabled={busy} onClick={() => submit({ revision, action: choice })}>
            {busy ? "Deleting…" : choice === "deleteTranscript" ? "Confirm transcript deletion" : "Confirm session deletion"}
          </Button>
        </ButtonGroup>
        {error && <StatusMessage>{error}</StatusMessage>}
      </> : (
        <ButtonGroup label="Delete options">
          {!deleted && <Button type="button" onClick={() => setChoice("deleteTranscript")}>Delete transcript, keep activity</Button>}
          <Button type="button" onClick={() => setChoice("deleteSession")}>Delete session</Button>
        </ButtonGroup>
      )}
    </section>
  );
}
