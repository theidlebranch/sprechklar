import { grammarTopics, memoryTitle } from "../../lib/grammar";
import { skills, type SkillId } from "../../lib/memory-v1/skills";
import type { Correction } from "../../lib/schemas/feedback";
import { correctionKey } from "../conversation/correction-key";

export type Target = SkillId | "word";
type LegacyPattern = { title: string; category: string };
export type LegacyExample = LegacyPattern & {
  turnIndex: number; evidence: string; outcome: "mistake" | "independent" | "prompted"; correctionKey: string | null;
};

const name = (s: string) => s.normalize("NFC").trim().toLowerCase();
const byName = new Map<string, Set<Target>>();
function alias(title: string, id: Target) {
  const values = byName.get(name(title)) ?? new Set<Target>();
  values.add(id);
  byName.set(name(title), values);
}

for (const skill of skills) {
  alias(skill.title, skill.id);
  for (const topic of grammarTopics.filter(t => skill.topicIds.some(id => t.id === id))) {
    for (const label of [topic.title, topic.german, memoryTitle(topic)]) alias(label, skill.id);
  }
}
alias("Accusative articles", "accusative");
alias("Dative prepositions", "preposition-case");
alias("Present tense conjugation", "present");
alias("Dative verbs", "dative");

// One-to-many labels can transfer a forget boundary but cannot award evidence.
export function legacyTargets(pattern: LegacyPattern): Target[] {
  if (name(pattern.category) === "vocabulary") return ["word"];
  return [...(byName.get(name(pattern.title)) ?? [])];
}

export function classifyLegacy(examples: LegacyExample[], corrections: Correction[]) {
  const review = new Set<string>();
  const uses = [];
  const claims = new Map<string, Set<Target>>();
  for (const item of examples) {
    const ids = legacyTargets(item);
    const id = ids[0];
    if (!id || ids.length !== 1 || (id === "word" && item.outcome !== "mistake")) {
      review.add(item.title);
      continue;
    }
    if (item.outcome === "mistake") {
      const match = corrections.find(c => c.turnIndex === item.turnIndex && c.said === item.evidence &&
        correctionKey(c) === item.correctionKey);
      if (!match) { review.add(item.title); continue; }
      const key = item.turnIndex + "/" + item.correctionKey;
      const targets = claims.get(key) ?? new Set<Target>();
      targets.add(id);
      claims.set(key, targets);
    } else {
      uses.push({ turnIndex: item.turnIndex, quote: item.evidence, skillId: id,
        outcome: item.outcome === "independent" ? "correct" : "prompted" });
    }
  }
  const mistakes = corrections.map(c => {
    const ids = [...(claims.get(c.turnIndex + "/" + correctionKey(c)) ?? [])];
    if (ids.length > 1) for (const id of ids) review.add(id);
    return { ...c, memory: ids.length === 1 ? ids[0] : null };
  });
  return { mistakes, observations: uses, review: [...review].sort() };
}
