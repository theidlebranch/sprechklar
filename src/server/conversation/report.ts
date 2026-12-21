import { abilities } from "../../lib/abilities";
import { scoreRecall, type RecallTarget } from "../../lib/recall";
import { grammarPatterns } from "./grammar-patterns";
import { z } from "zod";
import { tokens } from "../../lib/essentials";
import { grammarTopics } from "../../lib/grammar";
import { GrammarId } from "../../lib/schemas/session";

export const REPORT_OUTPUT_TOKENS = 3200;
const Evidence = z.object({ turnIndex: z.int().nonnegative(), said: z.string().trim().min(1).max(500) });
export const Ability = Evidence.extend({ id: z.enum(Object.keys(abilities)) });
const Finding = Evidence.extend({ explanation: z.string().trim().min(1).max(500) });
const Correction = Finding.extend({ writingOnly: z.boolean().optional(), better: z.string().trim().min(1).max(500) });
export const GrammarObservation = Evidence.extend({
  id: GrammarId, outcome: z.enum(["corrected", "independent", "prompted"]),
});
export type GrammarObservation = z.infer<typeof GrammarObservation>;
const Payload = z.object({
  abilities: z.array(z.unknown()).optional(),
  englishFallbackTurns: z.array(z.int().nonnegative()).optional(),
  mistakes: z.array(z.unknown()).max(32), strength: z.unknown(), focus: z.unknown(),
  grammar: z.array(z.unknown()).max(32).optional(),
});

type ReportTurn = { disputed?: boolean; index: number; speaker: "learner" | "partner"; text: string | null };

export function reportTranscript(turns: ReportTurn[]) {
  return turns.filter(turn => !turn.disputed).map(({ index, speaker, text }) => ({ index, speaker, text }));
}

export function reportTopics(level: string) {
  return grammarTopics.flatMap(({ id, level: topicLevel, practice }) =>
    practice && topicLevel === level ? [{ id, point: practice.point, rule: practice.rule }] : []);
}

// A real quote alone isn't enough. Check the narrow patterns currently taught
// for each topic before crediting the model's interpretation of a learner turn.
function supportsPoint(id: string, text: string) {
  const phrase = tokens(text).join(" ");
  switch (id) {
    case "A1-01": return /\b(ich spreche|wir sprechen|sie sprechen|spricht|sprechen) \p{L}+/u.test(phrase);
    case "A1-02": return /^(am \p{L}+|um \p{L}+|morgens|abends|heute|morgen|gestern|danach|dann) (treffen|stehe|gehe|komme|fahre|habe|bin|kann|essen|sehen|machen|gehen|fahren|spielen|trinken|arbeite|beginnt|ist|sind) (ich|wir|der|die|das|es|sie|er|mein|meine)\b/u.test(phrase);
    case "A1-03": return /^(haben sie|hast du|geht es|passt (dir|ihnen|es)|können (sie|wir)|kannst du|ist (der|das|die)) .+/u.test(phrase);
    case "A1-04": return /\b(esse|trinke|essen|trinken|isst|trinkst) (.* )?nicht gern(e)?\b/u.test(phrase);
    case "A1-05": return /\b(der (vater|bruder|sohn|onkel)|die (mutter|schwester|eltern|kinder|brüder|schwestern|tochter|tante|söhne|töchter)|das kind)\b/u.test(phrase);
    case "A1-06": return /\bdas ist (ein|eine) \p{L}+/u.test(phrase);
    case "A1-07": return /\b(es gibt|gibt es) .*\b(einen|den|keinen) \p{L}+/u.test(phrase);
    case "A1-08": return /\b(mir (.* )?helfen|helf(en|t)? (sie )?mir|hilf(st)? (du )?mir)\b/u.test(phrase);
    case "A1-09": return /(?:^| )\p{L}{2,}s (bruder|schwester|mutter|vater|eltern|tochter|sohn|onkel|tante|oma|opa|kind|kinder|familie)\b/u.test(phrase);
    case "A1-10": return /^(er|es) (ist|kostet|hat|passt|sieht|gefällt) \p{L}+/u.test(phrase);
    case "A1-11": return /\b(mein|meine) (bruder|schwester|eltern|mutter|vater|sohn|tochter|kind|kinder|tante|onkel|oma|opa|familie|frau|mann|cousin|cousine)\b/u.test(phrase);
    case "A1-12": return /\b(kann|kannst|können|könnt) (.* )?(\p{L}+(en|eln|ern)|sein|tun)$/u.test(phrase);
    case "A1-13": return /\b(fahre|fährst|fährt|fahren|fahrt) .*\bab$|\bkomm(e|st|t|en) .*\ban$/u.test(phrase);
    case "A1-14": return /^(bitte )?(bring|ruf|mach|hilf|gib|nimm|räum|räume|hol|stell|leg|putz|wasch|trag|öffne|schließ) \p{L}+/u.test(phrase);
    case "A1-15": return /\bhabe (.* )?(ge\p{L}+(t|en)|eingekauft|aufgeräumt|besucht|erzählt|erkannt|telefoniert|studiert|frühstückt)$/u.test(phrase);
    case "A1-16": return /\bich möchte (?!nicht\b)\p{L}+/u.test(phrase);
    case "A1-17": return /\b(am (montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)|um (halb |viertel (vor|nach) )?(eins?|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|elf|zwölf|dreizehn|vierzehn|fünfzehn|sechzehn|siebzehn|achtzehn|neunzehn|zwanzig))\b/u.test(phrase);
    case "A1-18": return /\b(zwischen|neben|vor) (dem|der|einem|einer) \p{L}+/u.test(phrase);
    case "A1-19": return /\bdenn \p{L}+ \p{L}+/u.test(phrase);
    case "A1-20": return /\bist (?!der |die |das |ein |eine |mein |meine )(?:sehr |zu |nicht |ganz |wirklich )?(stabil|bequem|gut|schön|teuer|billig|günstig|groß|klein|neu|alt|praktisch|hoch|breit|weich|hart|modern|toll|leicht|schwer|lang|kurz|weiß|schwarz|blau|rot|grün|braun)\b/u.test(phrase);
    case "A1-21": return /\b(büronummer|telefonnummer|hausnummer|zimmernummer|fahrkarte|fahrkarten|bahnhof|zugfahrt|fahrplan|arbeitsplatz)\b/u.test(phrase);
    default: return grammarPatterns.get(id)?.test(phrase) ?? false;
  }
}

type Analysis = {
  abilities?: z.infer<typeof Ability>[];
  mistakes: z.infer<typeof Correction>[];
  grammar?: GrammarObservation[];
  englishFallbackTurns?: number[];
  strength: z.infer<typeof Finding> | null;
  focus: z.infer<typeof Finding> | null;
  memoryIncomplete?: boolean;
  memoryIssue?: "storage" | "classification" | "evidence";
};

export function parseAnalysis(reply: string | null, turns: ReportTurn[], level?: string): Analysis | null {
  if (!reply) return null;
  let json: unknown;
  try { json = JSON.parse(reply); } catch { return null; }
  const parsed = Payload.safeParse(json);
  if (!parsed.success) return null;
  const learner = new Map(reportTranscript(turns).filter((turn) => turn.speaker === "learner").map((turn) => [turn.index, turn.text]));
  function evidence<T extends z.output<typeof Evidence>>(schema: z.ZodType<T>, value: unknown) {
    const result = schema.safeParse(value);
    return result.success && learner.get(result.data.turnIndex)?.includes(result.data.said) ? result.data : null;
  }
  const mistakes = parsed.data.mistakes.flatMap((item) => evidence(Correction, item) ?? []).slice(0, 8);
  const grammar = new Map<string, GrammarObservation>();
  const eligible = level && reportTopics(level);
  const priority = { corrected: 0, prompted: 1, independent: 2 };
  for (const raw of parsed.data.grammar ?? []) {
    const item = evidence(GrammarObservation, raw);
    if (!item || !eligible || !eligible.some(topic => topic.id === item.id)) continue;
    const { turnIndex, said, id } = item;
    const related = mistakes.filter(m => m.turnIndex === turnIndex && (m.said.includes(said) || said.includes(m.said)));
    if (item.outcome === "corrected") {
      const correction = related.find(m => m.said === said && tokens(m.better).join(" ") !== tokens(said).join(" "));
      const revised = correction && learner.get(turnIndex)?.replace(said, () => correction.better);
      if (!revised || !supportsPoint(id, revised)) continue;
    } else {
      const quote = tokens(said);
      if (related.length || !supportsPoint(id, said)) continue;
      const prior = turns.find(t => t.index === turnIndex - 1 && t.speaker === "partner");
      if (prior?.text && ` ${tokens(prior.text).join(" ")} `.includes(` ${quote.join(" ")} `)) item.outcome = "prompted";
      if (item.outcome === "prompted" && !prior?.text) continue;
    }
    const previous = grammar.get(id);
    if (!previous || priority[item.outcome] > priority[previous.outcome]) grammar.set(id, item);
  }
  return {
    mistakes,
    ...(parsed.data.abilities && { abilities: parsed.data.abilities.flatMap(raw => evidence(Ability, raw) ?? []) }),
    ...(parsed.data.englishFallbackTurns && { englishFallbackTurns: parsed.data.englishFallbackTurns.filter(i => learner.has(i)) }),
    ...(parsed.data.grammar && { grammar: Array.from(grammar.values()) }),
    strength: evidence(Finding, parsed.data.strength),
    focus: evidence(Finding, parsed.data.focus),
  };
}

export function reportMetrics(turns: ReportTurn[], targets: RecallTarget[] = [], mistakes: NonNullable<ReturnType<typeof parseAnalysis>>["mistakes"] = []) {
  const trusted = reportTranscript(turns);
  const transcripts = trusted.flatMap(({ speaker, text }) => speaker === "learner" && text !== null ? [text] : []);
  const sentences = new Intl.Segmenter("de", { granularity: "sentence" });
  // Missing evidence on a disputed turn cannot establish that a target was unused.
  const recall = scoreRecall(targets, trusted, mistakes)
    .filter(result => trusted.length === turns.length || result.outcome !== "unused");
  return {
    version: targets.length ? 2 : 1,
    ...(recall.length && transcripts.length ? { recall } : {}),
    learnerTurns: turns.filter(turn => turn.speaker === "learner").length,
    sentences: transcripts.reduce((count, line) => count + [...sentences.segment(line)].filter(({ segment }) => /\p{L}/u.test(segment)).length, 0),
    distinctWords: new Set(transcripts.flatMap((line) => line.normalize("NFC").toLocaleLowerCase("de").match(/\p{L}+/gu) ?? [])).size,
  };
}
