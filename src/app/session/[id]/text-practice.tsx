"use client";

import { LoaderCircle, TextCursorInput } from "lucide-react";
import { Composer } from "../../../components/practice/composer";
import { Message } from "../../../components/practice/message";
import { ButtonGroup, IconButton, StatusMessage } from "../../../components/ui/controls";
import Link from "next/link";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { z } from "zod";
import { useChat } from "@ai-sdk/react";
import type { Turn } from "../../../lib/schemas/session";
import type { SubmitTurn } from "../../../lib/schemas/text-practice";
import { PracticeRequestError, postPractice } from "../../practice-request";

import { PlayGerman, speakGerman, VoiceInput } from "./browser-speech";
import { practiceTransport } from "./practice-transport";

type Props = {
  id: string;
  ended: boolean;
  turns: (Turn & { requestId?: string | null })[];
  savedPending: SubmitTurn | null;
};

const EndResponse = z.object({ ended: z.literal(true) });
const SimplerResponse = z.object({ text: z.string().min(1) });

export function TextPractice({ id, ended, turns, savedPending }: Props) {
  const router = useRouter();
  const [draft, setDraft] = useState("");
  const [rawTranscript, setRawTranscript] = useState<string | null>(null);
  const [playbackError, setPlaybackError] = useState(false);
  const [partnerDraft, setPartnerDraft] = useState("");
  const [savedReply, setSavedReply] = useState<{ index: number; text: string } | null>(null);
  const follow = useRef(true);
  const transcript = useRef<HTMLOListElement>(null);
  const [listening, setListening] = useState(false);
  const [voicePreview, setVoicePreview] = useState("");
  const [request, setRequest] = useState<SubmitTurn | null>(null);
  const [error, setError] = useState("");
  const [modelIssue, setModelIssue] = useState(false);
  const [sending, setSending] = useState(false);
  const [refreshing, startTransition] = useTransition();

  const submitting = useRef(false);
  const submitted = request && turns.find(turn => turn.requestId === request.requestId);
  const completed = submitted && turns.some(turn => turn.index === submitted.index + 1 && turn.speaker === "partner");
  const pending = savedPending ?? (completed ? null : request);

  function showError(failure: unknown) {
    setModelIssue(failure instanceof PracticeRequestError && failure.code.startsWith("MODEL_"));
    setError(failure instanceof Error ? failure.message : "Practice is temporarily unavailable.");
  }

  const { sendMessage, status, setMessages } = useChat({
    id,
    transport: practiceTransport,
    onData(part) {
      if (part.type === "data-draft") {
        const { delta } = z.object({ delta: z.string().nullable() }).parse(part.data);
        setPartnerDraft(previous => delta === null ? "" : previous + delta);
      }
      if (part.type === "data-failure") {
        const { code, message } = z.object({ code: z.string(), message: z.string() }).parse(part.data);
        throw new PracticeRequestError(code, message);
      }
    },
    onError: showError,
    onFinish({ message, isAbort, isError, isDisconnect }) {
      setPartnerDraft("");
      if (isError) return;
      const reply = message.parts.flatMap(part => part.type === "text" ? part.text : []).join("");
      if (isAbort || isDisconnect || !reply || message.role !== "assistant") {
        showError(new Error("Reply interrupted. Retry your message."));
        return;
      }
      setSavedReply({ index: Number(message.id), text: reply });
      if (pending?.rawTranscript || rawTranscript !== null) {
        const failed = () => setPlaybackError(true);
        if (!speakGerman(`${id}:${message.id}`, reply, failed)) failed();
      }
      setDraft("");
      setRawTranscript(null);
      setVoicePreview("");
    },
  });
  const busy = sending || refreshing || status === "submitted" || status === "streaming";

  const waiting = Boolean(pending);
  useEffect(() => {
    if (follow.current && transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight;
  }, [partnerDraft, turns, waiting, savedReply]);

  async function act(action: "turns" | "end") {
    if (submitting.current || ended || busy || listening) return;
    if (action === "turns" && !pending && !draft.trim()) return;
    submitting.current = true;
    setError("");
    setModelIssue(false);
    setSending(true);
    try {
      if (action === "turns") {
        follow.current = true;
        setSavedReply(null);
        setPlaybackError(false);
        const input = pending ?? { requestId: crypto.randomUUID(), text: draft, rawTranscript: rawTranscript ?? undefined };
        setRequest(input);
        setMessages([]);
        await sendMessage({ text: input.text }, { body: input });
      } else {
        await postPractice(`/api/sessions/${id}/end`, {}, EndResponse);
        setRequest(null);
      }
    } catch (failure) {
      showError(failure);
    } finally {
      startTransition(() => router.refresh());
      setSending(false);
      submitting.current = false;
    }
  }

  return (
    <section aria-label={ended ? "Saved transcript" : "Conversation"} className="practice-conversation">
      {ended && <h2>Saved transcript</h2>}
      {!turns.length && !waiting && <p className="empty">Start with a short message in German. You can speak or type.</p>}
      <ol className="transcript" aria-label="Messages" ref={transcript}
        onScroll={({ currentTarget: list }) => {
          follow.current = Math.ceil(list.scrollTop + list.clientHeight) >= list.scrollHeight;
        }}>
        {turns.map(turn => (
          <Message key={turn.index} speaker={turn.speaker}
            text={turn.speaker === "learner" ? turn.submittedText ?? turn.rawTranscript : turn.text}>
            {turn.speaker === "partner" && <>
              {(turn.check.needsRetry ?? !turn.check.passed) && <small>This reply may be above the lesson’s level.</small>}
              <ButtonGroup label="Reply actions">
                <PlayGerman id={`${id}:${turn.index}`} text={turn.text} />
                <SimplerReply sessionId={id} index={turn.index} />
              </ButtonGroup>
            </>}
          </Message>
        ))}
        {pending && !savedPending && <Message speaker="learner" text={pending.text} />}
        {waiting && savedReply && !turns.some(turn => turn.index === savedReply.index) && <Message speaker="partner" text={savedReply.text} />}
        {waiting && !savedReply && busy && !error && <Message speaker="partner" text={partnerDraft} drafting />}
      </ol>
      {!ended && (
        <form className="practice-form" onSubmit={event => { event.preventDefault(); void act("turns"); }}>
          <button type="button" className="end-session" disabled={busy || listening} onClick={() => void act("end")}>End session</button>
          {waiting && !busy ? (
            <button type="submit">Retry reply</button>
          ) : (
            <Composer value={waiting ? "" : listening ? voicePreview : draft} listening={listening} disabled={busy}
              onChange={value => { setDraft(value); if (!value) setRawTranscript(null); }}>
              <VoiceInput disabled={busy || (!listening && Boolean(draft.trim()))} onTranscript={text => {
                setDraft(text);
                setRawTranscript(text);
                setVoicePreview("");
              }} onPreview={setVoicePreview} onBusy={setListening} />
            </Composer>
          )}
          {playbackError && <p role="status" className="practice-error">Local German playback is unavailable.</p>}
          {error && <StatusMessage>{error}{modelIssue && <> <Link href="/settings">Open Settings</Link></>}</StatusMessage>}
        </form>
      )}
    </section>
  );
}

export function SimplerReply({ sessionId, index }: { sessionId: string; index: number }) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [modelIssue, setModelIssue] = useState(false);
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);

  async function requestSimplerReply() {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    setModelIssue(false);
    try {
      const result = await postPractice(`/api/sessions/${sessionId}/turns/${index}/simplify`, {}, SimplerResponse);
      setText(result.text);
    } catch (failure) {
      setModelIssue(failure instanceof PracticeRequestError && failure.code.startsWith("MODEL_"));
      setError(failure instanceof Error ? failure.message : "A simpler version is unavailable.");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  const label = busy ? "Simplifying…" : error ? "Try simplifying again" : "Say it more simply";

  return (
    <div className="simpler-reply">
      {!text && (
        <IconButton label={label} disabled={busy} onClick={() => void requestSimplerReply()}>
          {busy ? <LoaderCircle size={16} aria-hidden="true" /> : <TextCursorInput size={16} aria-hidden="true" />}
        </IconButton>
      )}
      <div aria-live="polite">
        {text && (
          <>
            <small>Simpler version</small>
            <p lang="de">{text}</p>
          </>
        )}
        {error && <small className="practice-error">{error}{modelIssue && <> <Link href="/settings">Open Settings</Link></>}</small>}
      </div>
    </div>
  );
}
