import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { deckSchema, type VocabularyDeck } from "../lib/schemas/vocabulary-deck";
import { essentials, tokens } from "../lib/essentials";

export const decks = { A1: "1228519730", A2: "1761273876", B1: "492301569" };
export type LevelDeck = keyof typeof decks;
type Entry = VocabularyDeck["entries"][number];
type Activity = { id: string; words: string[]; lines: string[]; title: string; day: string; hasReport: boolean };

export async function readDeck(level: LevelDeck) {
  try {
    const file = join(process.cwd(), "data", level + ".json");
    return deckSchema.parse(JSON.parse(await readFile(/* turbopackIgnore: true */ file, "utf8")));
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return null;
    throw new Error("Cannot read the " + level + " vocabulary. Check the imported file and try again.", { cause: error });
  }
}

// Match whole forms, including explicitly written noun plurals. Ignore shorthand
// endings and grammatical annotations. Never infer unseen inflections.
export function matchForms(label: string) {
  const clean = label.replace(/\([^)]*\)/g, "").replaceAll("|", "");
  const [first = "", plural] = clean.split(/,\s*/);
  const variants = [first];
  if (plural && /^die /i.test(plural)) variants.push(plural);
  return [...new Set(variants.map(value => tokens(value.replace(/^(der|die|das)\s+(?=\p{Lu})/u, "")).join(" ")).filter(Boolean))];
}

export function library(sessions: Activity[], level: "Essentials" | "My words" | LevelDeck, entries: Entry[]) {
  // Activity arrives newest first, including conversations completed on the same day.
  // Keep that order even when two different forms of a noun match different sessions.
  const info = new Map(sessions.map(({ id, day, title, hasReport }, order) =>
    [id, { summary: { id, day, title, hasReport }, order }] as const));
  const byWord = new Map<string, Activity[]>();
  for (const session of sessions) {
    for (const word of session.words) {
      const list = byWord.get(word) ?? [];
      list.push(session);
      byWord.set(word, list);
    }
  }
  const items: (Entry | {label: string; meaning: string})[] = level === "My words" ? [...byWord.keys()].map(label => ({ label, meaning: "" }))
    : level === "Essentials" ? essentials : entries;
  return items.map(item => {
    const forms = level === "Essentials" || level === "My words" ? [tokens(item.label).join(" ")] : matchForms(item.label);
    const matches = new Set<string>();
    for (const form of forms) {
      for (const session of byWord.get(form.split(" ")[0]!) ?? []) {
        if (!form.includes(" ") || session.lines.some(line => line.includes(" " + form + " "))) matches.add(session.id);
      }
    }
    const conversations = [...matches].map(id => info.get(id)!)
      .sort((a, b) => b.summary.day.localeCompare(a.summary.day) || a.order - b.order)
      .map(item => item.summary);
    const entry = "topic" in item ? item : null;
    return {
      label: item.label, meaning: item.meaning, count: matches.size,
      id: entry?.id ?? item.label, topic: entry?.topic ?? "", notes: entry?.notes ?? "",
      conversations,
    };
  }).sort((a,b) => b.count - a.count || a.label.localeCompare(b.label, "de"));
}
