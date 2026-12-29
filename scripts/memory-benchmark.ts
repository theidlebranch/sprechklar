import { z } from "zod";
import { SkillId } from "../src/lib/memory-v1/skills";
import { observationKey } from "../src/lib/memory-v1/scoring";
import type { MemoryEvidence } from "../src/server/conversation/memory-report";

const Golden = z.object({
  observations: z.array(z.object({
    sessionId: z.string().min(1), date: z.iso.datetime({ offset: true }),
    skillId: SkillId, turn: z.int().nonnegative(), quote: z.string().min(1),
    outcome: z.enum(["mistake", "correct", "prompted"]), correction: z.string().min(1).optional(),
  })).min(1),
});
type Label = z.infer<typeof Golden>["observations"][number];

function parseConversations(text: string) {
  return text.replace(/\r\n/g, "\n").trimEnd().split(/(?=^\S+ \| \S+ \| \d+ turns$)/m).map((block, i) => {
    const [header, ...lines] = block.trimEnd().split(/\n(?=learner: |partner: )/);
    const match = /^(\S+) \| (\S+) \| (\d+) turns$/.exec(header ?? "");
    if (!match || lines.length !== Number(match[3])) throw new Error(`Invalid transcript block ${i + 1}`);
    const turns = lines.map((line, index) => {
      const speaker = line.startsWith("learner: ") ? "learner" as const : "partner" as const;
      return { index, speaker, text: line.slice(speaker.length + 2) };
    });
    return { block: i + 1, scenarioId: match[1]!, date: z.iso.datetime().parse(match[2]), turns };
  });
}

// Transcript blocks lack database IDs. Resolve only by learner text and turn.
// A uniquely assigned block cannot also belong to a second golden session.
export function pairConversations(text: string, golden: unknown) {
  const conversations = parseConversations(text);
  const { observations } = Golden.parse(golden);
  const labels = [...new Map(observations.map(o => [observationKey(o), o])).values()];
  const groups = [...Map.groupBy(labels, o => o.sessionId).values()];
  const pending = groups.map(group => ({
    group, candidates: conversations.filter(c => group.every(o =>
      c.turns[o.turn]?.speaker === "learner" && c.turns[o.turn]?.text.includes(o.quote))),
  }));
  const cases: { conversation: typeof conversations[number]; labels: Label[] }[] = [];
  const initialAmbiguities = pending.filter(p => p.candidates.length > 1).length;
  while (pending.length) {
    const index = pending.findIndex(p => p.candidates.length === 1);
    if (index < 0) throw new Error(`Unresolved or ambiguous conversation matches: ${pending.length}`);
    const { group, candidates } = pending.splice(index, 1)[0]!;
    const conversation = candidates[0]!;
    cases.push({ conversation, labels: group });
    for (const p of pending) p.candidates = p.candidates.filter(c => c !== conversation);
  }
  return {
    counts: { blocks: conversations.length, labelled: cases.length, unlabelled: conversations.length - cases.length,
      initialAmbiguities, raw: observations.length, unique: labels.length },
    cases: cases.sort((a,b) => a.conversation.block - b.conversation.block),
  };
}

const normalize = (s: string) => s.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const contains = (a: string, b: string) => (" " + a + " ").includes(" " + b + " ");
type Expected = Pick<Label, "turn" | "skillId" | "quote" | "outcome" | "correction">;

// Compare within one transcript, matching each observation once. An unmatched
// model mistake is unlabelled, not proof the learner was actually correct.
export function compare(expected: Expected[], actual: MemoryEvidence[], allowContained: boolean) {
  const remaining = new Set(actual);
  const pairs = expected.map(label => ({ label, prediction: undefined as MemoryEvidence | undefined }));
  for (const sameSkill of [true, false]) {
    for (const exact of allowContained ? [true, false] : [true]) {
      for (const sameOutcome of [true, false]) {
        for (const pair of pairs) {
          if (pair.prediction) continue;
          const e = pair.label;
          const a = normalize(e.quote);
          const prediction = [...remaining].find(p => {
            if (e.turn !== p.turnIndex || sameSkill !== (p.skillId === e.skillId) ||
                sameOutcome !== (p.outcome === e.outcome)) return false;
            const b = normalize(p.quote);
            return exact ? a === b : contains(a,b) || contains(b,a);
          });
          if (prediction) {
            pair.prediction = prediction;
            remaining.delete(prediction);
          }
        }
      }
    }
  }
  return { pairs, extra: [...remaining] };
}

export function summarize(results: ReturnType<typeof compare>[]) {
  const pairs = results.flatMap(r => r.pairs);
  const extra = results.flatMap(r => r.extra);
  const match = ({ label, prediction }: typeof pairs[number]) =>
    label.skillId === prediction?.skillId && label.outcome === prediction.outcome;
  const outcomes = ["mistake", "correct", "prompted"] as const;
  const wrong = pairs.filter(({ label, prediction }) => prediction && label.skillId !== prediction.skillId);
  const wrongOutcome = pairs.filter(({ label, prediction }) => prediction?.skillId === label.skillId && label.outcome !== prediction.outcome);
  const missed = pairs.filter(p => !p.prediction);
  const confusions = Map.groupBy(wrong, p => p.label.skillId + " -> " + p.prediction!.skillId);
  return {
    matches: pairs.filter(match).length, wrongSkill: wrong.length, wrongOutcome: wrongOutcome.length, missed: missed.length,
    extra: extra.length,
    falseMistakes: pairs.filter(p => p.label.outcome !== "mistake" && p.prediction?.outcome === "mistake").length,
    sameCorrection: pairs.filter(p => match(p) && p.prediction?.outcome === "mistake" &&
      normalize(p.label.correction ?? "") === normalize(p.prediction.correction)).length,
    byOutcome: Object.fromEntries(outcomes.map(outcome => {
      const row = pairs.filter(p => p.label.outcome === outcome);
      return [outcome, { expected: row.length, matched: row.filter(match).length,
        wrongSkill: row.filter(p => wrong.includes(p)).length, wrongOutcome: row.filter(p => wrongOutcome.includes(p)).length,
        missed: row.filter(p => !p.prediction).length, extra: extra.filter(p => p.outcome === outcome).length,
        predicted: pairs.filter(p => p.prediction?.outcome === outcome).length + extra.filter(p => p.outcome === outcome).length }];
    })),
    confusions: Object.fromEntries(Array.from(confusions, ([key, values]) => [key, values.length])),
  };
}

// Nearest-rank percentiles across completed reports only, in milliseconds.
export function latency(times: number[]) {
  if (!times.length) return null;
  const sorted = times.toSorted((a, b) => a - b);
  const at = (p: number) => sorted[Math.ceil(sorted.length * p) - 1]!;
  return { median: at(0.5), p95: at(0.95), max: at(1) };
}

// A narrow prediction can produce the same corrected sentence as a broad
// reference. Only use this statistic on exhaustive, one-target-per-turn sets.
export function gradeTransfer(
  turns: { text: string; speaker: string }[],
  labels: Expected[],
  actual: MemoryEvidence[],
  words: { turnIndex: number }[],
) {
  const learner = turns.flatMap((t, i) => t.speaker === "learner" ? [i] : []);
  if (labels.length !== learner.length || learner.some(i => labels.filter(l => l.turn === i && l.quote === turns[i]?.text).length !== 1))
    throw new Error("Expected one full-turn reference per learner turn.");
  const errors = labels.filter(l => l.outcome === "mistake");
  const clean = labels.filter(l => l.outcome !== "mistake");
  const fixes = actual.filter(p => p.outcome === "mistake");
  const repaired = errors.flatMap(l => {
    if (!l.correction) throw new Error("Missing reference replacement.");
    const prediction = fixes.find(p => p.turnIndex === l.turn && l.quote.includes(p.quote) &&
      l.quote.lastIndexOf(p.quote) === l.quote.indexOf(p.quote) &&
      normalize(l.quote.replace(p.quote, () => p.correction)) === normalize(l.correction!));
    return prediction ? [{label: l, prediction}] : [];
  });
  return {
    targets: errors.length, exactRepairs: repaired.length,
    exactRepairsWithSkill: repaired.filter(({label, prediction}) => label.skillId === prediction.skillId).length,
    cleanTurns: clean.length,
    cleanTurnsFlagged: clean.filter(l => [...fixes, ...words].some(p => p.turnIndex === l.turn)).length,
    additionalFixes: words.length + fixes.length - repaired.length,
  };
}
