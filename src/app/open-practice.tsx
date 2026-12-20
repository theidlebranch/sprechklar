"use client";

import { ArrowRight, Bookmark, ChevronDown, MessageCirclePlus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { z } from "zod";
import { Button, Input, Select, StatusMessage } from "../components/ui/controls";
import { grammarTopic, grammarTopics } from "../lib/grammar";
import { OpenSetup, roles, setupTextLimit } from "../lib/schemas/open-practice";
import { postPractice, PracticeRequestError } from "./practice-request";
import { useManualTargets } from "./manual-targets";

const started = z.object({ id: z.uuid() });
const updated = z.object({ ok: z.literal(true) });
const levels = ["A1", "A2", "B1"] as const;
type Action = "start" | "save" | "remove";

export function OpenPractice({ saved }: { saved: OpenSetup[] }) {
  const router = useRouter();
  const [level, setLevel] = useState<OpenSetup["level"]>("A1");
  const [role, setRole] = useState("Conversation partner");
  const [customRole, setCustomRole] = useState("");
  const [customGrammar, setCustomGrammar] = useState("");
  const [topic, setTopic] = useState("");
  const [grammarId, setGrammarId] = useState("");
  const [pending, setPending] = useState<Action>();
  const [refreshing, refresh] = useTransition();
  const submitting = useRef(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState<{ message: string; settings?: boolean }>();
  const busy = refreshing || !!pending;
  const targets = useManualTargets(busy);
  const partner = role === "custom" ? { customRole } : { role };
  const suggested = OpenSetup.parse({ level, role: partner.role }).topic;
  const grammar = grammarTopics.flatMap(item => item.level === level && item.practice
    ? [{ value: item.id, label: item.practice.point }] : []);

  async function submit(action: Action, existing?: OpenSetup, manualTargets?: string[]) {
    if (submitting.current || busy) return;
    setError(undefined);
    setStatus("");
    const parsed = OpenSetup.safeParse(existing ?? {
      level, topic, ...partner,
      ...(grammarId === "custom" ? { customGrammar } : { grammarId: grammarId || undefined }),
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
    <div className="mt-[1.15rem]">
      <details className="open-practice-create bg-surface rounded-2xl border border-solid border-line px-[clamp(1rem,_3vw,_1.45rem)]">
        <summary><MessageCirclePlus size={18} aria-hidden /><span>Want something different? <strong>Create your own</strong></span><ChevronDown size={17} aria-hidden /></summary>

        <form aria-label="Create a conversation" onSubmit={event => { event.preventDefault(); if (!targets.invalid) void submit("start", undefined, targets.manualTargets); }}>
          <div className="open-practice-fields grid grid-cols-[1fr_3fr_2fr] gap-4 my-[1rem_1.3rem]">
            <div>Level
              <Select label="Conversation level" disabled={busy} value={level}
                options={levels.map(value => ({ value, label: value }))}
                onChange={value => {
                  const next = levels.find(item => item === value);
                  if (next && level !== next) {
                    setLevel(next);
                    setGrammarId("");
                  }
                }} />
            </div>
            <label>Topic (optional)
              <Input name="topic" autoComplete="off" maxLength={setupTextLimit} value={topic} disabled={busy} onChange={event => setTopic(event.target.value)}
                placeholder={suggested} />
            </label>
            <div>Conversation partner
              <Select label="Conversation partner" value={role} onChange={setRole} disabled={busy}
                options={[...roles.map(value => ({ value, label: value })), { value: "custom", label: "Custom" }]} />
              {role === "custom" && <Input aria-label="Custom conversation partner" name="customRole"
                required autoComplete="off" maxLength={setupTextLimit} value={customRole} disabled={busy}
                onChange={event => setCustomRole(event.target.value)} placeholder="A friendly tour guide…" />}
            </div>
          </div>
          <details className="mb-5 text-sm">
            <summary className="cursor-pointer text-muted">More options</summary>
            <div className="open-practice-fields grid gap-3 mt-4">
            {!!grammar.length && (
              <div>Grammar focus
                <Select label="Optional grammar topic" value={grammarId} onChange={setGrammarId} disabled={busy}
                  options={[{ value: "", label: "No grammar focus" }, { value: "custom", label: "Custom" }, ...grammar]} />
                {grammarId === "custom" && <Input aria-label="Custom grammar focus" name="customGrammar"
                  required autoComplete="off" maxLength={setupTextLimit} value={customGrammar} disabled={busy}
                  onChange={event => setCustomGrammar(event.target.value)} placeholder="Questions with wo and wohin…" />}
              </div>
            )}
            </div>
            {targets.field}
          </details>
          <div className="open-practice-actions">
            <Button type="submit" disabled={busy || targets.invalid}>Start conversation <ArrowRight size={16} aria-hidden /></Button>
            <Button type="button" disabled={busy} onClick={() => void submit("save")}>
              <Bookmark size={15} aria-hidden />Save setup
            </Button>
          </div>
        </form>
      </details>
      <p className="open-practice-status" role="status">{pending === "start" ? "Starting conversation…" : status}</p>
      {error && <StatusMessage>{error.message}{error.settings && <> <Link href="/settings">Open Settings</Link></>}</StatusMessage>}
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
    </div>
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
