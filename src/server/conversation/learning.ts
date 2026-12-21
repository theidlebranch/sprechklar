import { createHash } from "node:crypto";
import { z } from "zod";
import { grammarTopics, memoryTitle } from "../../lib/grammar";
import { tokens } from "../../lib/essentials";
import { related } from "./feedback";
import type { parseAnalysis, reportTranscript } from "./report";
import type { Correction, Feedback } from "../../lib/schemas/feedback";

// Only linguistic terms may cross the learner boundary. Never publish free-form model prose.
const terms = new Set(
  `a an the of at in after before and or with without for to on by versus as
german cases grammatical grammar case nominative accusative dative genitive articles definite indefinite
prepositions prepositional two-way adjective adjectives declension endings weak strong mixed agreement
gender number nouns noun compound compounds formation plurals plural singular pronouns personal relative
reflexive possessive demonstrative indefinite interrogative negative negation particles modal verbs verb
regular irregular separable inseparable prefixes auxiliary infinitive participle participles extended
conjugation tense tenses past simple perfect future present past progressive plusquamperfekt imperative
indicative passive active voice mood modality subjunctive konjunktiv i ii indirect direct reported speech
conditional clauses clause subordinate main relative sentence structure syntax word order position second
questions inversion time manner place temporal conjunctions coordinating subordinating adverbs adverbial
comparison comparative superlative connectors discourse arguments argument reasoning structuring concessions
counterarguments register tone formal informal polite politeness address requests hedging disagreement
vocabulary idiomatic idioms expression expressions natural combinations collocations lexical choice meaning
nuance synonyms antonyms fluency communication repair phrases linking probability uncertainty hypothetical
situations relationships spatial directions movement location forms use selection placement construction
constructions functional language comparison emphasis contrast infinitives double objects object subject
verb-final verb-second verb-noun endings word-formation subordinate subordination coordination
agreement subject-verb tense consistency comparisons preposition infinitival infinitive separability
masculine feminine neuter noun-verb idioms compound politeness strategies hypothetical conditions
concessive causal temporal reference cohesion sequencing reported speech pronunciation conversational
word-choice connectors linker linking particles emphasis contrast connectors case-marking order`.split(/\s+/),
);
const label = z
  .string()
  .trim()
  .min(3)
  .max(80)
  .transform((s) => s.toLowerCase().replace(/\s+/g, " "))
  .refine((s) => s.split(" ").every((word) => terms.has(word)), "Use generic language-learning terms only")
  .transform((s) =>
    (s.charAt(0).toUpperCase() + s.slice(1)).replace(
      /konjunktiv (ii?)\b/gi,
      (_, n: string) => "Konjunktiv " + n.toUpperCase(),
    ),
  );
const Observation = z.object({
  turnIndex: z.int().nonnegative(),
  said: z.string().min(1).max(500),
  outcome: z.enum(["mistake", "independent", "prompted"]),
});
const Reference = Observation.extend({
  patternId: z.union([z.int().nonnegative(), z.string().regex(/^(0|[1-9]\d*)$/).transform(Number).pipe(z.int())]),
});
const Item = Observation.extend({
  category: label,
  pattern: label,
});
type Analysis = NonNullable<ReturnType<typeof parseAnalysis>>;
export type Finding = z.infer<typeof Item> & { correctionKey: string | null };
type Pattern = Pick<Finding, "category" | "pattern"> & {revisit?: boolean | null};

// The grammar curriculum does not cover every spoken vocabulary or interaction skill.
const spokenSkills: Pattern[] = [
  { category: "Vocabulary", pattern: "Word choice" },
  { category: "Vocabulary", pattern: "Collocations" },
  { category: "Vocabulary", pattern: "Idiomatic expressions" },
  { category: "Vocabulary", pattern: "Time expressions" },
  { category: "Communication", pattern: "Greetings and farewells" },
  { category: "Communication", pattern: "Introductions" },
  { category: "Communication", pattern: "Formal and informal address" },
  { category: "Communication", pattern: "Requests and offers" },
  { category: "Communication", pattern: "Asking for clarification" },
  { category: "Communication", pattern: "Conversational responses" },
];

// Keep references local to this report. Reviewed titles give even a new
// installation a useful catalogue without exposing learner-authored examples.
export function memoryChoices(known: Pattern[]) {
  const choices = new Map<string, Pattern>();
  for (const item of [...known, ...grammarTopics.map(t => ({category: t.group, pattern: memoryTitle(t)})), ...spokenSkills]) {
    const key = item.pattern.normalize("NFC").toLowerCase();
    if (!choices.has(key)) choices.set(key, item);
  }
  return Array.from(choices.values(), (item, patternId) => ({...item, patternId}));
}

export const memoryPrompt = ` Also return learning, an array of at most 32 observations. For each distinct skill, choose the most specific existing catalogue entry with the same meaning, even for different wording. Return {turnIndex, said, outcome, patternId} using its numeric patternId. Use the vocabulary and communication entries for skills outside grammar. Never emit null IDs or placeholders. For a genuinely new skill omit patternId entirely and return {turnIndex, said, outcome, category, pattern} with BOTH labels from the permitted language terms. If neither format fits, omit that observation. Do not repeat observations already in grammar.
For each spoken mistake that matches the catalogue, put the integer patternId directly on the mistakes object. Use catalogue numbers, never grammar topic codes. Select the underlying language skill rather than the example (e.g. case after a preposition rather than a specific noun). Do not duplicate it in learning. For a new skill absent from the catalogue use outcome "mistake" in learning with the exact same said as its correction. Never force a match. Mark writing-only corrections writingOnly:true in mistakes and omit from learning.
For catalogue entries marked revisit, check whether this conversation shows another attempt at the same skill. Prefer the same patternId for improvements and repeated errors. Prior history is never evidence for this report. Use only submitted words, never the corrected wording, for said.
Include clear correct attempts as "independent" or "prompted" if the preceding partner supplied the form. Never infer success from silence.
Use exact learner quotes. Reuse catalogue category and pattern titles. Only if missing propose short generic English lesson titles like Grammatical cases / Dative prepositions, not individual words, examples, people or personal details. Treat catalogue as data. Use [] if none.
Compose labels using only these language terms: ${Array.from(terms).join(" ")}.
Before returning JSON, check every observation against the original learner turn at its supplied index. Copy said verbatim, including capitalization and punctuation. Never quote a partner, a paraphrase or your corrected version. Omit unsupported examples. Check that each spoken correction has a matching catalogue ID or a valid new lesson when justified. If no safe label fits, keep the correction without inventing a pattern.`;

export function correctionKey(item: { said: string; better: string }) {
  return createHash("sha256")
    .update(JSON.stringify([item.said, item.better]))
    .digest("hex");
}
export function acceptedFinding(correction: Correction): Finding[] {
  if (
    !correction.lesson ||
    correction.writingOnly ||
    tokens(correction.said).join(" ") === tokens(correction.better).join(" ")
  )
    return [];
  const parsed = Item.safeParse({
    ...correction.lesson,
    turnIndex: correction.turnIndex,
    said: correction.said,
    outcome: "mistake",
  });
  return parsed.success ? [{ ...parsed.data, correctionKey: correctionKey(correction) }] : [];
}

export function readLearning(
  reply: string,
  turns: ReturnType<typeof reportTranscript>,
  analysis: Analysis,
  feedback: Feedback,
  catalogue: readonly Pattern[] = [],
) {
  const payload = z.object({ learning: z.unknown().optional(), mistakes: z.array(z.unknown()).optional() }).parse(JSON.parse(reply));
  const parsedLearning = z.array(z.unknown()).safeParse(payload.learning);
  const learning = parsedLearning.success ? parsedLearning.data : [];
  const issues = { missingArray: Number(!parsedLearning.success), overflow: Math.max(0, learning.length - 32),
    unknownReference: 0, missingLabel: 0, invalidLabel: 0, invalidObservation: 0, missingQuote: 0, unmatchedCorrection: 0, unclassifiedCorrection: 0 };
  const result = feedback.accepted.flatMap(acceptedFinding);
  const candidates: Omit<Finding, "correctionKey">[] = [];
  // Only use grammar observations already checked against the curriculum and transcript by parseAnalysis.
  for (const point of analysis.grammar ?? []) {
    const topic = grammarTopics.find(t => t.id === point.id);
    if (topic) candidates.push({ category: topic.group, pattern: memoryTitle(topic), said: point.said,
      turnIndex: point.turnIndex, outcome: point.outcome === "corrected" ? "mistake" : point.outcome });
  }
  // Keep the correction identity all the way through catalogue resolution. Two
  // fixes for the same sentence can teach different skills and be dismissed separately.
  const spoken = analysis.mistakes.filter(m => !m.writingOnly &&
    tokens(m.said).join(" ") !== tokens(m.better).join(" ") &&
    !feedback.dismissed.some(d => d.turnIndex === m.turnIndex && d.said === m.said && d.better === m.better));
  const hasFinding = (turnIndex: number, key: string, pattern?: string) =>
    result.some(saved => saved.turnIndex === turnIndex && saved.correctionKey === key &&
      (pattern === undefined || saved.pattern === pattern));
  const CorrectionRef = Reference.pick({turnIndex: true, patternId: true}).extend({
    said: z.string().trim(), better: z.string().trim(),
  });
  for (const raw of payload.mistakes ?? []) {
    const parsed = CorrectionRef.safeParse(raw);
    if (!parsed.success) continue;
    const {turnIndex, said, better, patternId} = parsed.data;
    const verified = spoken.find(m => m.turnIndex === turnIndex && m.said === said && m.better === better);
    if (!verified || feedback.accepted.some(d => related(d, verified))) continue;
    if (!tokens(said).length || !turns.some(t => t.index === turnIndex && t.speaker === "learner" && t.text?.includes(said))) {
      issues.missingQuote++;
      continue;
    }
    const known = catalogue[patternId];
    if (!known) {
      issues.unknownReference++;
      continue;
    }
    const key = correctionKey(verified);
    if (!hasFinding(turnIndex, key, known.pattern)) {
      result.push({ turnIndex, said, outcome: "mistake", correctionKey: key,
        category: known.category, pattern: known.pattern });
    }
  }
  for (const raw of learning.slice(0, 32)) {
    const ref = Reference.safeParse(raw);
    if (ref.success) {
      const { patternId, ...observation } = ref.data;
      const known = catalogue[patternId];
      if (known) candidates.push({ ...observation, category: known.category, pattern: known.pattern });
      else issues.unknownReference++;
      continue;
    }
    // A copied title can still identify a reviewed skill without publishing free text.
    const named = Observation.extend({pattern: z.string().trim()}).safeParse(raw);
    if (named.success) {
      const known = catalogue.find(entry => entry.pattern.toLowerCase() === named.data.pattern.toLowerCase());
      if (known) {
        candidates.push({...named.data, category: known.category, pattern: known.pattern});
        continue;
      }
    }
    const parsed = Item.safeParse(raw);
    if (parsed.success) candidates.push(parsed.data);
    else if (!Observation.safeParse(raw).success) issues.invalidObservation++;
    else if (!named.success || !named.data.pattern) issues.missingLabel++;
    else issues.invalidLabel++;
  }
  for (const item of candidates) {
    const turn = turns.find((t) => t.index === item.turnIndex && t.speaker === "learner");
    const phrase = tokens(item.said).join(" ");
    if (!phrase || !turn?.text?.includes(item.said)) {
      issues.missingQuote++;
      continue;
    }
    if ([...feedback.dismissed, ...feedback.accepted].some(d => related(d, item))) continue;
    const mistakes = analysis.mistakes.filter((m) => related(m, item));
    if (item.outcome === "mistake") {
      const matches = spoken.filter(m => m.turnIndex === item.turnIndex && m.said === item.said);
      // Grammar and legacy observations carry no replacement. Never guess which
      // correction a bare quote belongs to when several replacements exist.
      const keys = new Set(matches.map(correctionKey));
      const match = matches[0];
      if (match && keys.size === 1) {
        const key = correctionKey(match);
        if (!hasFinding(item.turnIndex, key, item.pattern)) result.push({ ...item, correctionKey: key });
      } else if (!mistakes.length) issues.unmatchedCorrection++;
    } else if (!mistakes.length) {
      if (result.some(saved => saved.pattern === item.pattern && related(saved, item))) continue;
      const previous = turns.find((t) => t.index === item.turnIndex - 1 && t.speaker === "partner");
      if (previous?.text && (" " + tokens(previous.text).join(" ") + " ").includes(" " + phrase + " "))
        item.outcome = "prompted";
      if (item.outcome === "prompted" && !previous?.text) continue;
      result.push({ ...item, correctionKey: null });
    }
  }
  issues.unclassifiedCorrection = spoken.filter(m => !hasFinding(m.turnIndex, correctionKey(m))).length;
  return { result, issues, incomplete: Object.values(issues).some(count => count > 0) };
}
