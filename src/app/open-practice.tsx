"use client";

import { ArrowRight, Bookmark, CalendarDays, ChevronDown, Coffee, MapPin, MessageCircle, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type ReactNode } from "react";
import { z } from "zod";
import { Button, Input, StatusMessage } from "../components/ui/controls";
import { grammarTopic, grammarTopics } from "../lib/grammar";
import { OpenSetup, roles, setupTextLimit } from "../lib/schemas/open-practice";
import { postPractice, PracticeRequestError } from "./practice-request";
import { targetLimit } from "../lib/schemas/manual-targets";
import { useManualTargets } from "./manual-targets";

const started = z.object({ id: z.uuid() });
const updated = z.object({ ok: z.literal(true) });
const levels = ["A1", "A2", "B1"] as const;
type Action = "start" | "save" | "remove";

const topics = [
  ["Ordering a coffee", Coffee], ["Asking for directions", MapPin], ["Planning the weekend", CalendarDays],
] as const;
const partners = ["Friend", "Colleague", "Shop assistant", "Landlord", "Doctor"];

function singleLine(text: string) {
  return text.replace(/[\r\n\t]+/g, " ").trim();
}

export function OpenPractice({ saved, children }: { saved: OpenSetup[]; children?: ReactNode }) {
  const router = useRouter();
  const [level, setLevel] = useState<OpenSetup["level"]>("A1");
  const [customRole, setCustomRole] = useState("");
  const [customGrammar, setCustomGrammar] = useState("");
  const [topic, setTopic] = useState("");
  const [pending, setPending] = useState<Action>();
  const [refreshing, refresh] = useTransition();
  const submitting = useRef(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState<{ message: string; settings?: boolean }>();
  const busy = refreshing || !!pending;
  const targets = useManualTargets(busy);
  const role = roles.find(value => value.toLowerCase() === singleLine(customRole).toLowerCase());
  const partner = role ? { role } : { customRole: singleLine(customRole) || undefined };
  const grammar = grammarTopics.flatMap(item => item.level === level && item.practice
    ? [{ value: item.id, label: item.practice.point }] : []);

  const grammarId = grammar.find(item => item.label === customGrammar.trim())?.value;

  async function submit(action: Action, existing?: OpenSetup, manualTargets?: string[]) {
    if (submitting.current || busy) return;
    setError(undefined);
    setStatus("");
    const parsed = OpenSetup.safeParse(existing ?? {
      level, topic: singleLine(topic), ...partner,
      ...(grammarId ? { grammarId } : { customGrammar: customGrammar.trim() || undefined }),
    });
    if (!parsed.success) {
      setError({ message: parsed.error.issues[0]?.message ?? "Check your conversation settings." });
      return;
    }
    submitting.current = true;
    setPending(action);
    try {
      if (action === "start") {
        const session = await postPractice("/api/sessions", { open: parsed.data, manualTargets }, started);
        router.push(`/session/${session.id}`);
        return;
      }
      await postPractice("/api/conversations", { action, setup: parsed.data }, updated);
      setStatus(action === "save" ? "Setup saved to My conversations." : "Setup removed. Your history is unchanged.");
      refresh(() => router.refresh());
    } catch (failure) {
      setError({
        message: failure instanceof Error ? failure.message : "Something went wrong. Please try again.",
        settings: failure instanceof PracticeRequestError && failure.code.startsWith("MODEL_"),
      });
    }
    submitting.current = false;
    setPending(undefined);
  }

  return (
    <>
      <form className="topic-setup grid min-w-0 gap-6 rounded-card bg-surface p-6 [border:var(--card-border)] max-sm:gap-4 max-sm:p-4" aria-label="Create a conversation" onSubmit={event => {
        event.preventDefault();
        if (!targets.invalid) void submit("start", undefined, targets.manualTargets);
      }}>
        <div>
          <label htmlFor="topic"><MessageCircle size={16} aria-hidden />Topic</label>
          <textarea id="topic" name="topic" rows={2} maxLength={setupTextLimit} value={topic}
            disabled={busy} onChange={event => setTopic(event.target.value)}
            placeholder="e.g. Returning a jacket that doesn’t fit" />
          <div className="topic-chips" role="group" aria-label="Topic suggestions">
            {topics.map(([title, Icon]) => <button key={title} type="button" disabled={busy}
              aria-pressed={topic === title} onClick={() => setTopic(topic === title ? "" : title)}>
              <Icon size={15} aria-hidden />{title}
            </button>)}
          </div>
        </div>
        <div>
          <label htmlFor="partner"><UserRound size={16} aria-hidden />Talking to</label>
          <textarea id="partner" name="customRole" rows={2} maxLength={setupTextLimit} value={customRole}
            disabled={busy} onChange={event => setCustomRole(event.target.value)}
            placeholder="e.g. A friendly shop assistant in Berlin" />
          <div className="topic-chips" role="group" aria-label="Partner suggestions">
            {partners.map(name => <button key={name} type="button" disabled={busy}
              aria-pressed={customRole === name} onClick={() => setCustomRole(customRole === name ? "" : name)}>
              {name}
            </button>)}
          </div>
        </div>
        <details open className="topic-options">
          <summary><ChevronDown size={16} aria-hidden />Words and grammar <span>{targets.invalid ? "(check words)" : "(optional)"}</span></summary>
          <div className="topic-fields mt-4 grid grid-cols-2 gap-4 max-[680px]:grid-cols-1">
            <div>
              <label htmlFor="words">Words to practise</label>
              <textarea id="words" rows={2} lang="de" disabled={busy} value={targets.text}
                onChange={event => targets.setText(event.target.value)} aria-invalid={targets.invalid}
                aria-describedby="words-hint" placeholder={"der Umtausch\ndie Quittung"} />
              <small id="words-hint" role={targets.invalid ? "alert" : undefined}>
                {targets.error ?? `Up to ${targetLimit} words or phrases for this session, one per line.`}
              </small>
            </div>
            <div>
              <label htmlFor="grammar">Grammar to practise</label>
              <Input id="grammar" list="grammar-points" name="customGrammar" autoComplete="off"
                maxLength={setupTextLimit} value={customGrammar} disabled={busy}
                onChange={event => setCustomGrammar(event.target.value)} placeholder="e.g. Separable verbs" />
              <datalist id="grammar-points">
                {grammar.map(item => <option key={item.value} value={item.label} />)}
              </datalist>
              <small>Type your own focus or choose from {level} suggestions.</small>
            </div>
          </div>
        </details>
        <div className="topic-footer">
          <div className="topic-levels bg-paper [border:var(--card-border)] rounded-card p-1 gap-[3px]" role="group" aria-label="Conversation level">
            {levels.map(value => <button type="button" key={value} aria-pressed={level === value}
              disabled={busy} onClick={() => {
                if (level !== value && grammarId) setCustomGrammar("");
                setLevel(value);
              }}>{value}</button>)}
          </div>
          <Button type="button" className="topic-save" disabled={busy} onClick={() => void submit("save")}>
            <Bookmark size={16} aria-hidden />Save setup
          </Button>
          <Button type="submit" disabled={busy || targets.invalid}>
            Start conversation <ArrowRight size={16} aria-hidden />
          </Button>
        </div>
      </form>
      <p className="open-practice-status" role="status">{pending === "start" ? "Starting conversation…" : status}</p>
      {error && <StatusMessage>{error.message}{error.settings && <> <Link href="/settings">Open Settings</Link></>}</StatusMessage>}
      {children}
      {!!saved.length && (
        <section className="open-practice-saved mt-[1.45rem]" aria-labelledby="my-conversations">
          <h2 id="my-conversations">My conversations</h2>
          <ul>
            {saved.map(setup => (
              <SavedSetup key={JSON.stringify(setup)} busy={busy} setup={setup} submit={submit} />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function SavedSetup({ setup, busy, submit }: {
  setup: OpenSetup;
  busy: boolean;
  submit: (action: Action, setup: OpenSetup, manualTargets?: string[]) => Promise<void>;
}) {
  const targets = useManualTargets(busy);
  return (
    <li>
      <div>
        <h3>{setup.topic || "Suggested topic"}</h3>
        <small>{[setup.level, setup.customRole ?? setup.role, setup.customGrammar ?? grammarTopic(setup.grammarId)?.practice?.point].filter(Boolean).join(" · ")}</small>
        {targets.field}
      </div>
      <div className="open-practice-actions">
        <Button type="button" disabled={busy || targets.invalid}
          onClick={() => void submit("start", setup, targets.manualTargets)}>Practise again</Button>
        <Button type="button" disabled={busy} onClick={() => void submit("remove", setup)}>Remove setup</Button>
      </div>
    </li>
  );
}
