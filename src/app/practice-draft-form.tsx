"use client";

import { ArrowRight, Sunrise } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button, Select } from "../components/ui/controls";
import type { Sequence } from "../lib/follow-up";
import { opportunities } from "../lib/guidance";
import { useStartPractice } from "./lesson-picker";
import styles from "./practice-draft.module.css";
import today from "./today.module.css";

type Situation = Sequence["choices"][number];
type Props = {
  suggestion: Pick<Sequence, "key" | "grammarId" | "focus" | "reason">;
  initial: Situation;
  situations: Situation[];
  level: string;
  grammar: { id: string; point: string; scenarios: string[]; examples: string[] }[];
};

export function PracticeDraftForm({ suggestion, initial, situations, level, grammar }: Props) {
  const [situation, setSituation] = useState(initial);
  const [grammarId, setGrammarId] = useState(suggestion.grammarId ?? "");
  const [focus, setFocus] = useState(suggestion.focus ?? "");
  const topic = grammar.find(item => item.id === grammarId);
  const expressions = opportunities.filter(([id]) => id === situation.scenarioId);
  const example = expressions.find(([, label]) => label === focus)?.[2]
    ?? topic?.examples[topic.scenarios.indexOf(situation.scenarioId)];
  const retained = suggestion.grammarId ? suggestion.grammarId === grammarId : suggestion.focus === focus;
  const { busy, start, message } = useStartPractice(
    situation.unitId, situation.scenarioId, focus || undefined, grammarId || undefined, retained ? suggestion.key : undefined,
  );
  const compatible = situations.filter(({ scenarioId }) => {
    if (topic) return topic.scenarios.includes(scenarioId);
    return !focus || opportunities.some(([id, label]) => id === scenarioId && label === focus);
  });

  function selectSituation(next: Situation) {
    setSituation(next);
    if (!opportunities.some(([id, label]) => id === next.scenarioId && label === focus)) setFocus("");
  }

  function selectGrammar(id: string) {
    const next = grammar.find(item => item.id === id);
    if (next && !next.scenarios.includes(situation.scenarioId)) {
      const match = situations.find(item => next.scenarios.includes(item.scenarioId));
      if (!match) return;
      selectSituation(match);
    }
    setGrammarId(id);
  }

  return (
    <section className={`${today.feature} ${styles.draft}`} aria-labelledby="suggestion">
      <div>
        <p className={today.eyebrow}><Sunrise size={18} aria-hidden />Try next <span>{level}</span></p>
        <h2 id="suggestion">Your next conversation</h2>
        <div aria-live="polite">
          <p className={today.task}>{retained ? suggestion.reason : "Choose what to practise or start without a focus."}</p>
          {example && <p className={styles.example} lang="de">{example}</p>}
        </div>
      </div>
      <form className={styles.form} onSubmit={event => { event.preventDefault(); void start(); }}>
        <div>Situation
          <Select label="Situation" value={situation.scenarioId} disabled={busy}
            onChange={id => selectSituation(compatible.find(item => item.scenarioId === id) ?? situation)}
            options={compatible.map(item => ({ value: item.scenarioId, label: item.title }))} />
        </div>
        {!!grammar.length && (
          <div>Grammar focus
            <Select label="Grammar focus" value={grammarId} disabled={busy} onChange={selectGrammar}
              options={[{ value: "", label: "No grammar focus" },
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
        <div className={styles.buttons}>
          <Button type="submit" disabled={busy}>{busy ? "Starting…" : "Start conversation"}<ArrowRight size={16} aria-hidden /></Button>
          {(grammarId || focus) && <Button type="button" disabled={busy}
            onClick={() => { setGrammarId(""); setFocus(""); }}>Practise freely</Button>}
        </div>
        <Link href="/" onNavigate={() => {
          setSituation(initial);
          setGrammarId(suggestion.grammarId ?? "");
          setFocus(suggestion.focus ?? "");
        }}>Back to today’s suggestion</Link>
        {message}
      </form>
    </section>
  );
}
