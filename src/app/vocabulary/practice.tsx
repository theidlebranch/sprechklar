"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { Input, StatusMessage } from "../../components/ui/controls";
import { SetupChips, StartSetup } from "../../components/ui/start-setup";
import { grammarTopics } from "../../lib/grammar";
import { setupTextLimit } from "../../lib/schemas/open-practice";
import { postPractice } from "../practice-request";

type Panel = "words" | "grammar" | "speaker";

export function Practice({ targets, topic, suggestions, initialLevel }: {
  initialLevel?: string; targets: string[]; topic: string; suggestions: string[];
}) {
  const router = useRouter();
  const id = useId();
  const trigger = useRef<HTMLButtonElement | null>(null);
  const [panel, show] = useState<Panel | null>(initialLevel ? null : "words");
  const [level, setLevel] = useState(initialLevel === "A2" || initialLevel === "B1" ? initialLevel : "A1");
  const [subject, setSubject] = useState(topic);
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState("");
  const grammar = grammarTopics.flatMap(item => item.level === level && item.practice
    ? [{ id: item.id, label: item.practice.point }] : []);

  function disclosure(name: Panel) {
    return {
      "aria-expanded": panel === name, "aria-controls": id,
      onClick(event: React.MouseEvent<HTMLButtonElement>) {
        trigger.current = event.currentTarget;
        show(panel === name ? null : name);
      },
    };
  }

  return <div className="lesson-picker mt-3" onKeyDown={event => {
    if (event.key === "Escape" && panel) {
      event.stopPropagation();
      show(null);
      trigger.current?.focus({ preventScroll: true });
    }
  }}>
    <StartSetup userId="" scenarioId="words" initialWords={targets} myWords={suggestions}
      grammar={grammar} busy={busy} onStart={async ({ manualTargets, partnerFirst, grammarId }) => {
        setBusy(true);
        fail("");
        try {
          const session = await postPractice("/api/sessions", {
            open: { level, topic: subject.trim() || topic, grammarId }, manualTargets, partnerFirst,
          }, z.object({ id: z.uuid() }));
          router.push("/session/" + session.id);
        } catch (reason) {
          fail(reason instanceof Error ? reason.message : "Could not start. Try again.");
          setBusy(false);
        }
      }}
      lessonActions={({ setup, words, update, start }) => <>
        <div className="lesson-controls">
          <strong>Open conversation</strong>
          <div className="flex gap-2 min-w-0">
            <select aria-label="Level" value={level} onChange={event => {
              setLevel(event.target.value);
              update({ grammarId: undefined });
            }}>{["A1", "A2", "B1"].map(value => <option key={value}>{value}</option>)}</select>
            <Input aria-label="Conversation topic" maxLength={setupTextLimit} placeholder={topic}
              value={subject} onChange={event => setSubject(event.target.value)} />
          </div>
          <SetupChips setup={setup} grammar={grammar} actions={{
            words: disclosure("words"), grammar: disclosure("grammar"), speaker: disclosure("speaker"),
          }} />
          {start}
        </div>
        {panel && <section className="lesson-panel grid gap-2" id={id}>
          {panel === "words" ? words : panel === "grammar" ?
            <select aria-label="Grammar focus" value={setup.grammarId ?? ""}
              onChange={event => update({ grammarId: event.target.value || undefined })}>
              <option value="">No grammar focus</option>
              {grammar.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select> :
            <label><input type="checkbox" checked={setup.partnerFirst}
              onChange={event => update({ partnerFirst: event.target.checked })} />Partner starts</label>}
        </section>}
        {error && <StatusMessage>{error}</StatusMessage>}
      </>} />
  </div>;
}
