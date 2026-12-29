import type { SkillId } from "../../lib/memory-v1/skills";

// Restricted to a changed complement with an identifiable governor. The
// surrounding sentence is used only for disambiguation. Never invent a fix.
// Sources and the limits of these checks are in docs/memory-v1.md.
const dative = new Set(["aus", "bei", "mit", "nach", "seit", "von", "zu"]);
const accusative = new Set(["durch", "für", "gegen", "ohne", "um"]);
const casePairs = [
  ["mir", "mich"], ["dir", "dich"], ["ihm", "ihn"], ["ihnen", "sie"], ["ihr", "sie"],
  ["dem", "das"], ["dem", "den"], ["der", "die"], ["den", "die"],
  ["einem", "ein"], ["einem", "einen"], ["einer", "eine"],
] as const;
const normal = (s: string) => s.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

function localEdit(text: string, said: string, better: string) {
  const pos = text.indexOf(said);
  if (pos < 0 || text.lastIndexOf(said) !== pos) return;
  if (/[\p{L}\p{N}]$/u.test(text.slice(0, pos)) ||
      /^[\p{L}\p{N}]/u.test(text.slice(pos + said.length))) return;
  const original = normal(said).split(" ");
  const before = [...original];
  const after = normal(better).split(" ");
  const left = /^[.,;:?!]/u.test(said) ? "" : text.slice(0, pos).split(/[.,;:?!]/u).at(-1)!;
  const right = /[.,;:?!]$/u.test(said) ? "" : text.slice(pos + said.length).split(/[.,;:?!]/u)[0]!;
  while (before.length && before.at(-1) === after.at(-1)) {
    before.pop();
    after.pop();
  }
  let start = 0;
  while (start < before.length && before[start] === after[start]) start++;
  return {
    left: normal(left + " " + before.slice(0, start).join(" ")),
    right: normal(original.slice(before.length).join(" ") + " " + right),
    from: before.slice(start).join(" "),
    to: after.slice(start).join(" "),
  };
}

// Only withhold uncertain claims. These checks do not repair the report.
// A lost clause, change of participants or a spelling-only word suggestion
// is a poor basis for scoring even when both quotes are well grounded.
function ambiguousRewrite(said: string, better: string, skill: SkillId | "word", from: string, to: string) {
  const result = new Set(normal(better).split(" "));
  const clauses = said.split(/[,;.!?]+/u).map(normal).filter(Boolean);
  if (clauses.length > 1 && clauses.some(c => {
    const content = c.split(" ").filter(word => !/^(?:ich|du|er|sie|es|wir|ihr|und|oder|aber|der|die|das|den|dem|ein|eine)$/u.test(word));
    return content.length >= 2 && content.every(word => !result.has(word));
  })) return true;
  if (skill === "word") {
    if (!from || !to) return true;
    if (!from.includes(" ") && from.length === to.length &&
        [...from].filter((letter, i) => letter !== to[i]).length === 1) return true;
  }
  if (skill === "plural" && !from.includes(" ") && !to.includes(" ") &&
      /^(?:der|die|das)$/u.test(normal(said).split(" ").at(-2) ?? "")) return true;
  if (skill === "dative" && /^(?:kann|können|kannst|könnt|könnte|könnten) /u.test(to) &&
      /^(?:brauche|brauchen|brauchst|braucht) /u.test(from)) return true;
  if (skill === "dative" && /^(?:ich bin|du bist|wir sind|ihr seid) /u.test(normal(said)) &&
      /^(?:mir|dir|uns|euch) geht/u.test(normal(better))) return true;
  if (skill === "pronouns" && /^(?:ich|du|er|sie|es|wir|ihr|mich|dich|ihn|uns|euch)$/u.test(from) &&
      /^(?:ich|du|er|sie|es|wir|ihr|mich|dich|ihn|uns|euch)$/u.test(to)) return true;
  return false;
}

// A null result keeps the report intact but withholds this claim from Memory.
export function checkGrammar(text: string, said: string, better: string, skill: SkillId | "word"): SkillId | "word" | null {
  const edit = localEdit(text, said, better);
  if (!edit) return null;
  const { left, right, from, to } = edit;
  if (ambiguousRewrite(said, better, skill, from, to)) return null;
  // A noun compound rewritten as an adjective + noun is not an ending error.
  if (skill === "adjectives" && !from.includes(" ")) {
    const [adj, noun, more] = to.split(" ");
    if (adj && noun && !more && adj.replace(/e[rmns]?$/u, "") + noun === from) return null;
  }
  // With a motion verb these alternatives can reverse origin and
  // destination, or switch between a time and a destination.
  if (/^(?:nach|aus|von|vom|zu|zum|zur)(?: |$)/u.test(from) &&
      /^(?:nach|aus|von|vom|zu|zum|zur)(?: |$)/u.test(to) &&
      /(?:^| )(?:gehen|gehe|fahre|fahren|komme|kommen)(?: |$)/u.test(normal(said))) return null;
  if (/(?:^| )nach$/u.test(left) && !from && /^(?:der|dem)$/u.test(to) &&
      /^\p{L}+ (?:gehen|fahren|kommen)$/u.test(right)) return null;
  if ((from === "ab" && to === "um") || (from === "um" && to === "ab")) return null;
  if (skill === "word") return skill;
  if (from === "helfen" && to === "hilfe" && /(?:^| )(?:brauche|brauchst|braucht|brauchen)(?: (?:ich|du|er|sie|es|wir|ihr))?$/u.test(left)) return "word";
  const prep = left.split(" ").at(-1)!;
  const takesDative = dative.has(prep);
  const takesAccusative = accusative.has(prep);
  const toDat = casePairs.some(([dat, acc]) => from === acc && to === dat);
  const toAcc = casePairs.some(([dat, acc]) => from === dat && to === acc);

  if (takesDative || takesAccusative) {
    // den also marks dative plural. A switch between dem and den can
    // change number, so never reject den solely on that basis.
    if ((takesDative && toDat) || (takesAccusative && toAcc)) return "preposition-case";
    if ((takesDative && toAcc && to !== "den") || (takesAccusative && toDat && to !== "den")) return null;
  }

  // The plural ending can itself carry dative after a numeral.
  const numeral = left.match(/(?:^| )(aus|bei|mit|nach|seit|von|zu) (?:\d+|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn)$/u);
  if (numeral && /^\p{L}+e$/u.test(from) && to === from + "n") return "preposition-case";

  // Accept a single unambiguous object, not a beneficiary plus another
  // object ("Hol mir das Paket ab") or a prepositional phrase.
  const direct = /^(?:mich|mir|dich|dir|ihn|ihm|ihnen|sie|ihr)$/u.test(from);
  const governed = /(?:^| )(?:an|auf|hinter|in|neben|über|unter|vor|zwischen|wegen|trotz|statt)$/u.test(left);
  if (direct && !governed && !takesDative && !takesAccusative && (toAcc || toDat)) {
    if (/^(?:ein|eine|einen|das|den|die|mein|meine|meinen) \p{L}+ (?:abholen|abgeholt|ab)$/u.test(right)) return null;
    const helper = /^(?:(?:bitte|kurz|mal|heute|morgen) )*(?:helfen|geholfen)(?: |$)/u.test(right) ||
      /(?:^| )(?:helfe|hilfst|hilft|helfen|helft|hilf|half|halfen)(?: (?:ich|du|er|sie|es|wir|ihr))?$/u.test(left);
    if (helper) return toDat ? "dative" : null;
    const pickup = /^(?:(?:bitte|kurz|mal|heute|morgen) )*(?:abholen|abgeholt)(?: |$)/u.test(right) ||
      (/(?:^| )(?:hol|hole|holst|holt|holen|holte|holten)(?: (?:ich|du|er|sie|es|wir|ihr))?$/u.test(left) && /^(?:(?:bitte|kurz|mal|heute|morgen) )*ab$/u.test(right));
    if (pickup) return toAcc ? "accusative" : null;
  }

  // A correction changing both auxiliary and object is not one decision.
  if (/^\p{L}+ beigetreten(?: |$)/u.test(right) &&
      /^(?:habe|hast|hat|haben|habt) /u.test(from) && /^(?:bin|bist|ist|sind|seid) /u.test(to)) return null;
  // Beitreten takes a dative member organization.
  if (from === "in" && !to && /^(?:dem|der|einem|einer) \p{L}+ (?:beitreten|beigetreten)(?: |$)/u.test(right)) return "dative";
  if (/^\p{L}+ (?:beitreten|beigetreten)(?: |$)/u.test(right)) {
    if (/^(?:den|einen|das|ein|die|eine)$/u.test(to)) return null;
    if (/^(?:dem|der|einem|einer)$/u.test(to) && (toDat || /^(?:in|im)(?: |$)/u.test(from))) return "dative";
  }
  return skill;
}
