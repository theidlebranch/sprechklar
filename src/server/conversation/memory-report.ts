import { z } from "zod";
import { SkillId } from "../../lib/memory-v1/skills";
import { tokens } from "../../lib/essentials";
import { Correction, type Feedback } from "../../lib/schemas/feedback";
import { checkGrammar } from "./memory-grammar";
import { correctionKey } from "./correction-key";
import { mergeFeedback, related } from "./feedback";
import { parseAnalysis, reportTranscript } from "./report";
import { unwrapJson } from "./structured";
import type { Generate } from "./engine";
import { observationsLimit, reportMessages } from "./report-prompt";

// A single choice on the actual correction avoids a second, ambiguous join by quote.
// Unclassified feedback stays in the report. Vocabulary has its own output list.
// A single enum keeps the generated JSON schema free of nested anyOf clauses.
export const Classification = z.enum([...SkillId.options, "word"]).nullable();
export const Success = z.strictObject({
  turnIndex: z.int().nonnegative(),
  quote: z.string().min(1).max(500),
  skillId: SkillId,
  outcome: z.enum(["correct", "prompted"]),
});
const Mistake = Correction.extend({ memory: Classification });
const Envelope = z.object({ mistakes: z.array(z.unknown()), observations: z.unknown().optional() });
type Fix = { turnIndex: number; quote: string; correction: string; correctionKey: string };
export type MemoryEvidence = z.infer<typeof Success> | (Fix & { skillId: SkillId; outcome: "mistake" });

const normalize = (text: string) => text.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

// Two copies of the same fix can have different surrounding context. Compare the
// changed words at their position in this turn, keeping separate edits distinct.
function changeIdentity(text: string, said: string, better: string) {
  const before = normalize(said).split(" ");
  const after = normalize(better).split(" ");
  let start = 0;
  while (start < before.length && before[start] === after[start]) start++;
  while (before.length > start && after.length > start && before.at(-1) === after.at(-1)) {
    before.pop();
    after.pop();
  }
  const prefix = normalize(text.slice(0, text.indexOf(said)));
  return JSON.stringify([(prefix ? prefix.split(" ").length : 0) + start, before.slice(start), after.slice(start)]);
}

// A contraction or a repeated speech token alone does not establish an error.
const expanded = new Map([
  ["im", "in dem"], ["ins", "in das"], ["zum", "zu dem"], ["zur", "zu der"],
  ["vom", "von dem"], ["beim", "bei dem"], ["am", "an dem"], ["ans", "an das"],
  ["aufs", "auf das"], ["fürs", "für das"], ["is", "ist"],
]);
function spokenForm(s: string) {
  return normalize(s).split(" ").filter((word, i, words) => !i || word !== words[i - 1])
    .map(word => expanded.get(word) ?? word).join(" ");
}

// These are legitimate ways of phrasing a request. Penalizing the choice
// between them conflates politeness or formality with a grammar error.
const requestAlternatives = new Map([
  ["will", "möchte"], ["willst", "möchtest"], ["wollen", "möchten"],
  ["haben sie", "hast du"], ["sind sie", "bist du"], ["können sie", "kannst du"],
  ["möchten sie", "möchtest du"], ["wollen sie", "willst du"],
]);
function requestRewording(said: string, better: string) {
  const before = " " + normalize(said) + " ";
  const after = " " + normalize(better) + " ";
  for (const [a, b] of requestAlternatives) {
    if (before.replace(" " + a + " ", " " + b + " ") === after ||
        before.replace(" " + b + " ", " " + a + " ") === after) return true;
  }
  return false;
}

// A report correction may quote an entire clause while changing a single
// ending. Keep independently demonstrated successes outside that change.
// Never infer that two unrelated skills were tested from the very same span.
function conflicts(use: z.infer<typeof Success>, fix: Correction, classification?: z.infer<typeof Classification>) {
  if (!related(fix, { turnIndex: use.turnIndex, said: use.quote })) return false;
  if (!classification || classification === use.skillId) return true;
  const quote = " " + normalize(use.quote) + " ";
  const before = " " + normalize(fix.said) + " ";
  const after = " " + normalize(fix.better) + " ";
  if (before === quote) return true;
  // A narrower unmodified phrase still demonstrates the cited skill.
  if (before.includes(quote)) return !after.includes(quote);
  // Only permit a wider success spanning a local edit for syntax whose
  // defining positions survive a nominal ending correction.
  const ending = ["gender", "accusative", "dative", "possessives", "adjectives", "preposition-case", "twoway"];
  return !quote.includes(before) || !ending.includes(classification) ||
    !["v2", "questions", "modals", "separable", "perfekt"].includes(use.skillId);
}

const formula = /^(?:hallo|guten (?:tag|morgen|abend)|gute nacht|tschüss|auf wiedersehen|danke(?: schön)?|vielen dank|bitte(?: schön)?|wie geht(?:s| s| es)(?: dir| ihnen)?(?: \p{L}+)?|wie (?:heißt du|heißen sie)|ich (?:möchte|hätte gern|würde gern))$/u;

// These claims can be grammatical in isolation. Leave the interpretation
// to the report instead of scoring a learner on an inferred meaning.
export function evidenceCaution(item: MemoryEvidence) {
  const phrase = normalize(item.quote);
  if (item.outcome !== "mistake") {
    if (/^(?:mein name ist|ich heiße) \p{L}+(?: \p{L}+)?$/u.test(phrase)) return "Routine name introduction";
    return;
  }
  const fix = normalize(item.correction);
  if (item.skillId === "possessives") {
    const owner = (s: string) => s.match(/(?:^| )(mein|dein|sein|ihr|unser|euer)(?:e|er|em|en|es)?(?: |$)/u)?.[1];
    if (owner(phrase) && owner(fix) && owner(phrase) !== owner(fix)) return "Changed possessor";
  }
  if (item.skillId === "coordination" && /^(und|oder|aber) /u.test(phrase) &&
      fix.replace(/^(und|oder|aber) (ich|du|er|sie|es|wir|ihr) /u, "$1 ") === phrase) {
    return "Possible shared subject";
  }
  if (item.skillId === "present" || item.skillId === "preterite") {
    const forms = new Map([
      ["war", "ist"], ["warst", "bist"], ["waren", "sind"], ["wart", "seid"],
      ["hatte", "hat"], ["hattest", "hast"], ["hatten", "haben"], ["hattet", "habt"],
    ]);
    const present = (s: string) => s.split(" ").map(w => forms.get(w) ?? w).join(" ");
    if (phrase !== fix && present(phrase) === present(fix)) return "Tense change alone";
  }
}

export function readMemoryReport(raw: string | null, turns: ReturnType<typeof reportTranscript>, level: string, feedback: Feedback) {
  const transcript = reportTranscript(turns).filter(t => !feedback.edited.includes(t.index));
  const document = unwrapJson(raw ?? "");
  const parsed = parseAnalysis(document, transcript, level);
  if (!parsed) return null;
  const analysis = mergeFeedback(parsed, feedback);
  const payload = Envelope.parse(JSON.parse(document));
  const observations: MemoryEvidence[] = [];
  const words: Fix[] = [];
  const issues = { missingArray: 0, invalid: 0, missingQuote: 0, unsupportedFix: 0, duplicate: 0,
    conflict: 0, formula: 0, speechVariant: 0, overflow: 0, withheld: 0, reassigned: 0 };
  const learner = new Map(transcript.filter(t => t.speaker === "learner").map(t => [t.index, t.text]));
  const seen = new Set<string>();
  const classifications = new Map<string, z.infer<typeof Classification>>();
  for (const rawFix of payload.mistakes) {
    const fix = Mistake.safeParse(rawFix);
    if (!fix.success) { issues.invalid++; continue; }
    const { turnIndex, said, better, memory, writingOnly } = fix.data;
    if (writingOnly || !memory) continue;
    const text = learner.get(turnIndex);
    if (!text?.includes(said) || !normalize(said)) { issues.missingQuote++; continue; }
    if (normalize(said) !== normalize(better) &&
        (spokenForm(said) === spokenForm(better) || requestRewording(said, better))) {
      issues.speechVariant++;
      continue;
    }
    // If a multi-clause quote gets replaced by one short fragment, there
    // is no reliable mapping from the proposed correction back to the turn.
    const dropsClause = /[,;.!?]\s+\p{L}/u.test(said) &&
      normalize(said).split(" ").length > 2 * normalize(better).split(" ").length;
    if (!normalize(better) || normalize(said) === normalize(better) || dropsClause ||
        !analysis.mistakes.some(m => m.turnIndex === turnIndex && m.said === said && m.better === better && !m.writingOnly)) {
      issues.unsupportedFix++;
      continue;
    }
    const checked = checkGrammar(text, said, better, memory);
    if (!checked) { issues.withheld++; continue; }
    const key = turnIndex + "|" + changeIdentity(text, said, better);
    if (seen.has(key)) { issues.duplicate++; continue; }
    seen.add(key);
    const source = { turnIndex, quote: said, correction: better, correctionKey: correctionKey(fix.data) };
    if (checked !== memory) issues.reassigned++;
    classifications.set(JSON.stringify([turnIndex, source.correctionKey]), checked);
    if (checked === "word") words.push(source);
    else observations.push({ ...source, skillId: checked, outcome: "mistake" });
  }
  const successes = z.array(z.unknown()).safeParse(payload.observations);
  if (!successes.success) issues.missingArray++;
  else {
    issues.overflow = Math.max(0, successes.data.length - observationsLimit);
    for (const rawItem of successes.data.slice(0, observationsLimit)) {
      const item = Success.safeParse(rawItem);
      if (!item.success) { issues.invalid++; continue; }
      const { turnIndex, quote, skillId } = item.data;
      if (!learner.get(turnIndex)?.includes(quote) || !normalize(quote)) { issues.missingQuote++; continue; }
      if (formula.test(normalize(quote))) { issues.formula++; continue; }
      if (feedback.dismissed.some(c => related(c, { turnIndex, said: quote })) ||
          analysis.mistakes.some(c => !c.writingOnly && c.turnIndex === turnIndex &&
            conflicts(item.data, c, classifications.get(JSON.stringify([turnIndex, correctionKey(c)]))))) {
        issues.conflict++;
        continue;
      }
      const key = JSON.stringify([turnIndex, skillId, normalize(quote)]);
      if (seen.has(key)) { issues.duplicate++; continue; }
      const prior = transcript.find(t => t.index === turnIndex - 1 && t.speaker === "partner")?.text;
      if (!prior && item.data.outcome === "prompted") { issues.invalid++; continue; }
      const phrase = tokens(quote).join(" ");
      if (prior && phrase && (" " + tokens(prior).join(" ") + " ").includes(" " + phrase + " ")) {
        item.data.outcome = "prompted";
      }
      seen.add(key);
      observations.push(item.data);
    }
  }
  if (issues.missingArray || issues.invalid || issues.overflow || issues.missingQuote || issues.unsupportedFix) {
    analysis.memoryIncomplete = true;
    analysis.memoryIssue = issues.missingQuote || issues.unsupportedFix ? "evidence" : "classification";
  }
  const retained = observations.filter(o => !evidenceCaution(o));
  return { analysis, observations: retained, words, issues: { ...issues, uncertain: observations.length - retained.length } };
}

export async function generateMemoryReport(
  generate: Generate, spec: Parameters<typeof reportMessages>[0],
  rows: Parameters<typeof reportTranscript>[0], feedback: Feedback,
) {
  const transcript = reportTranscript(rows).filter(t => !feedback.edited.includes(t.index));
  const raw = await generate(reportMessages(spec, transcript));
  return readMemoryReport(raw, transcript, spec.lesson.level, feedback);
}
