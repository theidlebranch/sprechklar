"use client";

import { ArrowRight, Sunrise } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button, Select } from "../components/ui/controls";
import type { Sequence } from "../lib/follow-up";
import { opportunities } from "../lib/guidance";
import { useStartPractice } from "./lesson-picker";

type Situation = Sequence["choices"][number];
type Props = {
  suggestion: Pick<Sequence, "key" | "grammarId" | "focus" | "manualTarget" | "reason">;
  initial: Situation;
  situations: Situation[];
  level: string;
  grammar: { id: string; point: string; scenarios: string[]; examples: string[] }[];
};

export function PracticeDraftForm({ suggestion, initial, situations, level, grammar }: Props) {
  const [situation, setSituation] = useState(initial);
  const initialGrammar = suggestion.grammarId ?? initial.open?.grammarId ?? (initial.open?.customGrammar ? "custom" : "");
  const [grammarId, setGrammarId] = useState(initialGrammar);
  const [focus, setFocus] = useState(suggestion.focus ?? "");
  const topic = grammar.find(item => item.id === grammarId);
  const expressions = opportunities.filter(([id]) => id === situation.scenarioId);
  const example = expressions.find(([, label]) => label === focus)?.[2]
    ?? topic?.examples[topic.scenarios.indexOf(situation.scenarioId)];
  const keepFocus = suggestion.manualTarget
    ? situation.scenarioId === initial.scenarioId && situation.unitId === initial.unitId
    : suggestion.grammarId ? suggestion.grammarId === grammarId : suggestion.focus === focus;
  const { busy, start, message, targets, retained } = useStartPractice({
    ...situation, focus: focus || undefined,
    open: situation.open && { ...situation.open, customGrammar: grammarId === "custom" ? situation.open.customGrammar : undefined },
    grammarId: grammarId === "custom" ? undefined : grammarId || undefined,
    followUpKey: keepFocus ? suggestion.key : undefined, manualTarget: suggestion.manualTarget,
  });
  const compatible = situations.filter(({ scenarioId, open }) => {
    if (open) return !focus;
    if (topic) return topic.scenarios.includes(scenarioId);
    return !focus || opportunities.some(([id, label]) => id === scenarioId && label === focus);
  });

  function selectSituation(next: Situation) {
    setSituation(next);
    if (grammarId === "custom" && !next.open?.customGrammar) setGrammarId("");
    if (!opportunities.some(([id, label]) => id === next.scenarioId && label === focus)) setFocus("");
  }

  function selectGrammar(id: string) {
    const next = grammar.find(item => item.id === id);
    if (next && !situation.open && !next.scenarios.includes(situation.scenarioId)) {
      const match = situations.find(item => next.scenarios.includes(item.scenarioId));
      if (!match) return;
      selectSituation(match);
    }
    setGrammarId(id);
  }

  return (
    <section className="today-feature grid grid-cols-[minmax(0,_1fr)_32%] items-center gap-4 p-[clamp(1rem,_2vw,_1.4rem)_clamp(1rem,_3vw,_2rem)] mt-[1.1rem] rounded-2xl bg-surface border border-solid border-line practice-draft" aria-labelledby="suggestion">
      <div>
        <p className="today-eyebrow flex items-center gap-2 text-secondary font-[550] text-accent"><Sunrise size={18} aria-hidden />Try next <span>{level}</span></p>
        <h2 id="suggestion">Your next conversation</h2>
        <div aria-live="polite">
          <p className="today-task max-w-[62ch] text-balance text-[.97rem] [color:color-mix(in_srgb,_var(--ink)_80%,_var(--muted))]">{keepFocus && retained ? suggestion.reason : "Choose what to practise or start without a focus."}</p>
          {example && <p className="mt-[1.15rem] text-sage [font:italic_1.4rem/1.3_var(--serif)]" lang="de">{example}</p>}
        </div>
      </div>
      <form className="practice-draft-form grid grid-cols-[minmax(0,_1fr)] gap-[.85rem] text-secondary" onSubmit={event => { event.preventDefault(); void start(); }}>
        <div>Situation
          <Select label="Situation" value={situation.scenarioId} disabled={busy}
            onChange={id => selectSituation(compatible.find(item => item.scenarioId === id) ?? situation)}
            options={compatible.map(item => ({ value: item.scenarioId, label: item.title }))} />
        </div>
        {!!grammar.length && (
          <div>Grammar focus
            <Select label="Grammar focus" value={grammarId} disabled={busy} onChange={selectGrammar}
              options={[{ value: "", label: "No grammar focus" },
                ...(situation.open?.customGrammar ? [{ value: "custom", label: situation.open.customGrammar }] : []),
                ...grammar.map(item => ({ value: item.id, label: item.point }))]} />
          </div>
        )}
        {!!expressions.length && (
          <div>Optional expression
            <Select label="Optional expression" value={focus} disabled={busy} onChange={setFocus}
              options={[{ value: "", label: "No expression" },
                ...expressions.map(([, label]) => ({ value: label, label }))]} />
          </div>
        )}
        {targets.field}
        <div className="practice-draft-buttons flex flex-wrap items-center gap-[.45rem] mt-[.35rem]">
          <Button type="submit" disabled={busy || targets.invalid}>{busy ? "Starting…" : "Start conversation"}<ArrowRight size={16} aria-hidden /></Button>
          {(grammarId || focus || !!targets.manualTargets?.length || targets.invalid) && <Button type="button" disabled={busy}
            onClick={() => { setGrammarId(""); setFocus(""); targets.setText(""); }}>Practise freely</Button>}
        </div>
        <Link href="/" onNavigate={() => {
          setSituation(initial);
          targets.setText(suggestion.manualTarget ?? "");
          setGrammarId(initialGrammar);
          setFocus(suggestion.focus ?? "");
        }}>Back to today’s suggestion</Link>
        {message}
      </form>
    </section>
  );
}
