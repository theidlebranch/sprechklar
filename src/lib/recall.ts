import { z } from "zod";
import { tokens } from "./essentials";

const identity = { id: z.string().min(1), label: z.string().min(1) };
export const RecallTargetSchema = z.object({
  ...identity, forms: z.array(z.string().min(1)).min(1),
});
export type RecallTarget = z.infer<typeof RecallTargetSchema>;

const use = z.enum(["independent", "prompted", "corrected"]);
export const RecallResultSchema = z.object({
  ...identity,
  outcome: z.union([use, z.literal("unused")]),
  evidence: z.array(z.object({
    turnIndex: z.int().nonnegative(), said: z.string().min(1), outcome: use,
    matchedForm: z.string().min(1).optional(), cueTurnIndex: z.int().nonnegative().optional(),
  })),
});
export type RecallResult = z.infer<typeof RecallResultSchema>;

// Reviewed forms only. Unknown expressions retain their literal token sequence.
// Expand at session start so future edits cannot reclassify a saved attempt.
const verbs = new Map([
  ["bestellen", "bestelle bestellst bestellt"],
  ["bezahlen", "bezahle bezahlst bezahlt"],
  ["brauchen", "brauche brauchst braucht gebraucht"],
  ["bringen", "bringe bringst bringt brachte gebracht"],
  ["essen", "esse isst esst aß gegessen"],
  ["fahren", "fahre fährst fährt fahrt fuhr gefahren"],
  ["fragen", "frage fragst fragt gefragt"],
  ["geben", "gebe gibst gibt gebt gab gegeben"],
  ["gehen", "gehe gehst geht ging gegangen"],
  ["haben", "habe hast hat habt hatte gehabt"],
  ["helfen", "helfe hilfst hilft helft half geholfen"],
  ["kaufen", "kaufe kaufst kauft gekauft"],
  ["kommen", "komme kommst kommt kam gekommen"],
  ["lesen", "lese liest lest las gelesen"],
  ["machen", "mache machst macht gemacht"],
  ["nehmen", "nehme nimmst nimmt nehmt nahm genommen"],
  ["reservieren", "reserviere reservierst reserviert"],
  ["schreiben", "schreibe schreibst schreibt schrieb geschrieben"],
  ["sehen", "sehe siehst sieht seht sah gesehen"],
  ["sein", "bin bist ist sind seid war waren gewesen"],
  ["sprechen", "spreche sprichst spricht sprecht sprach gesprochen"],
  ["suchen", "suche suchst sucht gesucht"],
  ["treffen", "treffe triffst trifft trefft traf getroffen"],
  ["trinken", "trinke trinkst trinkt trank getrunken"],
  ["vereinbaren", "vereinbare vereinbarst vereinbart"],
  ["verschieben", "verschiebe verschiebst verschiebt verschob verschoben"],
  ["wohnen", "wohne wohnst wohnt gewohnt"],
  ["zahlen", "zahle zahlst zahlt gezahlt"],
]);

const variants = new Map([
  ["apfel", "äpfel äpfeln"], ["arzt", "ärzte ärzten"], ["bahnhof", "bahnhöfe bahnhöfen"],
  ["brot", "brote broten"], ["buch", "bücher büchern"],
  ["fahrkarte", "fahrkarten"], ["frage", "fragen"], ["haus", "häuser häusern"],
  ["kind", "kinder kindern"], ["rechnung", "rechnungen"], ["straße", "straßen"],
  ["termin", "termine terminen"], ["tisch", "tische tischen"], ["wohnung", "wohnungen"], ["wasser", "wässer"],
  ["zug", "züge zügen"], ["gut", "gute guten gutem guter gutes besser besten"],
  ["groß", "große großen großem großer großes größer größten"],
  ["teuer", "teure teuren teurem teurer teures teuersten"],
]);

function reviewedForms(id: string, label: string) {
  const forms = new Set([id]);
  const noun = /^(der|die|das) [^ ]+$/u.test(id) &&
    (variants.has(id.split(" ")[1]!) || /\s\p{Lu}\p{Ll}/u.test(label));
  const key = noun ? id.split(" ")[1]! : id;
  forms.add(key);
  for (const form of (variants.get(key) ?? verbs.get(id))?.split(" ") ?? []) forms.add(form);

  // German object + infinitive can surface in either order. Keep the entire
  // object together and require adjacency rather than searching a bag of words.
  const parts = id.split(" ");
  const verb = parts.pop()!;
  const conjugations = verbs.get(verb);
  if (parts.length && conjugations && !["ich", "du", "wir", "ihr", "sie"].includes(parts[0]!)) {
    const object = parts.join(" ");
    for (const form of [verb, ...conjugations.split(" ")]) {
      forms.add(form + " " + object);
      forms.add(object + " " + form);
      if (form === verb) forms.add(form + " sie " + object);
      if (form.endsWith("st")) forms.add(form + " du " + object);
    }
  }
  return [...forms];
}

export function freezeTargets(labels: readonly string[]): RecallTarget[] {
  const unique = new Map<string, RecallTarget>();
  for (const raw of labels) {
    const label = raw.normalize("NFC").trim();
    const id = tokens(label).join(" ");
    if (!unique.has(id)) unique.set(id, RecallTargetSchema.parse({ id, label, forms: reviewedForms(id, label) }));
  }
  return [...unique.values()];
}

type Turn = { index: number; speaker: "partner" | "learner"; text: string | null };
type Correction = { turnIndex: number; said: string; better: string };

const articles = new Set("der den dem die das des ein eine einen einem einer eines".split(" "));

// Keep the matched form and its article so changing an unrelated part of a
// long quote doesn't downgrade correct recall. Use the longest match first.
function matches(text: string, forms: string[][]) {
  const found: string[] = [];
  for (const sentence of text.split(/[.!?;\n]+/u)) {
    const words = tokens(sentence);
    for (let i = 0; i < words.length; i++) {
      const match = forms.find(form => form.every((word, j) => word === words[i + j]));
      if (!match) continue;
      const previous = words[i - 1];
      found.push(previous && articles.has(previous) ? [previous, ...match].join(" ") : match.join(" "));
      i += match.length - 1;
    }
  }
  return found;
}

// A rewrite can introduce a word the learner never attempted. For new
// matches require support for each content word, allowing one spelling edit.
const minimumSpellingLength = 4;
function attempted(text: string, phrase: string) {
  const submitted = tokens(text);
  return tokens(phrase).every(word => articles.has(word) || submitted.some(other => {
    if (word === other) return true;
    if (Math.abs(word.length - other.length) > 1 || word.length < minimumSpellingLength) return false;
    let i = 0;
    while (word[i] === other[i]) i++;
    if (word.length === other.length) return word.slice(i + 1) === other.slice(i + 1);
    const [longer, shorter] = word.length > other.length ? [word, other] : [other, word];
    return longer.slice(i + 1) === shorter.slice(i);
  }));
}

export function scoreRecall(targets: readonly RecallTarget[], turns: readonly Turn[], mistakes: readonly Correction[] = []): RecallResult[] {
  const partner = new Map(turns.filter(t => t.speaker === "partner").map(t => [t.index, t.text]));
  return targets.map(({ id, label, forms }) => {
    const patterns = forms.map(tokens).filter(form => form.length).sort((a, b) => b.length - a.length);
    const evidence: RecallResult["evidence"] = [];
    for (const { index, speaker, text } of turns) {
      if (speaker !== "learner" || !text) continue;
      const original = matches(text, patterns);
      const corrected = mistakes.some(m => {
        if (m.turnIndex !== index || !m.said || !text.includes(m.said)) return false;
        // "ein" in "vereinbare ein" must repair the article, not the verb.
        const escaped = m.said.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const quote = new RegExp(`(?<!\\p{L})${escaped}(?!\\p{L})`, "u");
        const revised = text.replace(quote, () => m.better);
        const changes = matches(revised, patterns);
        if (!original.length) return changes.some(phrase => attempted(text, phrase));
        return changes.join("|") !== original.join("|");
      });
      if (!original.length && !corrected) continue;
      const prompted = matches(partner.get(index - 1) ?? "", patterns).length > 0;
      evidence.push({
        turnIndex: index, said: text, outcome: corrected ? "corrected" : prompted ? "prompted" : "independent",
        ...(original.length && { matchedForm: original[0] }),
        ...(prompted && { cueTurnIndex: index - 1 }),
      });
    }
    const outcome = use.options.find(kind => evidence.some(item => item.outcome === kind)) ?? "unused";
    return { id, label, outcome, evidence };
  });
}
