import { skills, type SkillId } from "../../lib/memory-v1/skills";
import { summarise, type Observation } from "../../lib/memory-v1/scoring";
import type { readMemory } from "../../server/memory-v1/storage";

// The prototype's starting rings. Every other skill appears as soon as it has evidence.
const names: Partial<Record<SkillId, string>> = {
  present: "Present tense", modals: "Modal verbs", separable: "Separable verbs",
  perfekt: "Past (Perfekt)", polite: "Polite phrases", reflexive: "sich verbs",
  gender: "der, die, das", accusative: "Accusative", dative: "Dative",
  pronouns: "Pronouns", possessives: "mein, dein", adjectives: "Adjective endings",
  v2: "Verb second", questions: "Questions", negation: "nicht / kein",
  place: "Prepositions", twoway: "in, an + case", time: "Time",
};

type Memory = Awaited<ReturnType<typeof readMemory>>;
function example({ id, ...use }: Observation & { id: string }) {
  return { ...use, observationId: id };
}

export function memoryBoard({ rows, words, focus }: Memory) {
  const bySkill = new Map(rows.map(row => [row.skill.id, row]));
  const items = skills.map(skill => {
    const row = bySkill.get(skill.id) ?? summarise<Observation & { id: string }>([]);
    const ringIds = new Set(row.ring.map(use => use.id));
    const outside = row.evidence.filter(use => !ringIds.has(use.id));
    return {
      ...skill, short: names[skill.id] ?? skill.title, starter: !!names[skill.id],
      status: row.status, trend: row.trend, attempts: row.attempts, correct: row.correct, sessions: row.sessions,
      ring: row.ring.map(example), evidence: [...row.ring, ...outside].map(example),
    };
  });
  return { items, focusIds: focus.map(row => row.skill.id),
    words: words.map(({ id, ...word }) => ({ ...word, observationId: id, outcome: "mistake" as const })) };
}
