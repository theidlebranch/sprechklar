import { expect, test } from "vitest";
import { checkGrammar } from "./memory-grammar";
import { readMemoryReport } from "./memory-report";
import { Feedback } from "../../lib/schemas/feedback";

test("the changed object, not the surface pronoun, determines the case skill", () => {
  expect(checkGrammar("Hilfst du mich?", "mich", "mir", "pronouns")).toBe("dative");
  expect(checkGrammar("Er hilft mich.", "mich", "mir", "pronouns")).toBe("dative");
  expect(checkGrammar("Kannst du ihn mal helfen?", "ihn", "ihm", "accusative")).toBe("dative");
  expect(checkGrammar("Er hilft mir.", "mir", "mich", "pronouns")).toBeNull();
  expect(checkGrammar("Sie hat dir abgeholt.", "dir", "dich", "pronouns")).toBe("accusative");
  expect(checkGrammar("Er holt mir ab.", "mir", "mich", "pronouns")).toBe("accusative");
  expect(checkGrammar("Er holt mir die Jacke ab.", "mir", "mich", "pronouns")).toBeNull();
  expect(checkGrammar("Wir möchten ihn abholen.", "ihn", "ihm", "dative")).toBeNull();
  expect(checkGrammar("Ich brauche helfen.", "helfen", "Hilfe", "dative")).toBe("word");
});

test("rejects a proposed accusative for membership and avoids counting a bundled correction", () => {
  const turn = "Sie möchte in dem Chor beitreten.";
  expect(checkGrammar(turn, "in dem Chor", "den Chor", "accusative")).toBeNull();
  expect(checkGrammar(turn, "in dem Chor", "dem Chor", "place")).toBe("dative");
  expect(checkGrammar("Sie ist die Partei beigetreten.", "die Partei", "der Partei", "gender")).toBe("dative");
  expect(checkGrammar("Er hat den Bund beigetreten.", "hat den Bund", "ist dem Bund", "perfekt")).toBeNull();
  expect(checkGrammar("Er hat dem Bund beigetreten.", "hat", "ist", "perfekt")).toBe("perfekt");
});

test("preposition case takes priority over verb proximity, with two-way and gender exceptions", () => {
  expect(checkGrammar("Ich kann ohne dir helfen.", "dir", "dich", "dative")).toBe("preposition-case");
  expect(checkGrammar("Ich fahre mit euch und mit ihn.", "mit ihn", "mit ihm", "pronouns")).toBe("preposition-case");
  expect(checkGrammar("Alles für ihn!", "für ihn", "für ihm", "dative")).toBeNull();
  expect(checkGrammar("Seit vier Woche", "Woche", "Wochen", "time")).toBe("preposition-case");
  expect(checkGrammar("Er steht neben dem Tür.", "dem Tür", "der Tür", "gender")).toBe("gender");
  expect(checkGrammar("Er sitzt auf den Stuhl.", "den Stuhl", "dem Stuhl", "twoway")).toBe("twoway");
  expect(checkGrammar("Ich komme mit dem Frau.", "dem Frau", "der Frau", "gender")).toBe("gender");
});

test("ambiguous repairs remain report-only, including a possible compound paraphrase", () => {
  expect(checkGrammar("Das ist ein Kleinwagen.", "ein Kleinwagen", "ein kleiner Wagen", "adjectives")).toBeNull();
  expect(checkGrammar("Das ist ein klein Wagen.", "ein klein Wagen", "ein kleiner Wagen", "adjectives")).toBe("adjectives");
  expect(checkGrammar("Ich komme vom Hafen.", "Ich komme vom Hafen.", "Ich komme zum Hafen.", "place")).toBeNull();
  expect(checkGrammar("Ich fahre ab fünf.", "ab fünf", "um fünf", "time")).toBeNull();
  expect(checkGrammar("Ich sehe ihn und mag ihn.", "ihn", "ihm", "pronouns")).toBeNull();
});

test("keeps retained feedback but publishes only safe classifications", () => {
  const text = "Könnt ihr mir helfen? Ich warte seit drei Monate.";
  const mistakes = [{said: "mir", better: "mich"}, {said: "seit drei Monate", better: "seit drei Monaten"}]
    .map(item => ({ ...item, turnIndex: 0, explanation: "Check case", memory: "pronouns" }));
  const result = readMemoryReport(JSON.stringify({strength: null, focus: null, mistakes, observations: []}),
    [{speaker: "learner", index: 0, text}], "A2", Feedback.parse({}))!;
  expect(result.issues).toMatchObject({withheld: 1, reassigned: 1});
  expect(result.analysis.mistakes).toHaveLength(2);
  expect(result.observations).toMatchObject([{skillId: "preposition-case", correction: "seit drei Monaten"}]);
});

test("do not score a dropped clause, inferred speaker, change of intent or possible typo", () => {
  const check = (s: string, fix: string, skill: Parameters<typeof checkGrammar>[3]) => checkGrammar(s, s, fix, skill);
  expect(check("Wir besuchen den Zoo, dann wir fahren heim.", "Dann fahren wir heim.", "v2")).toBeNull();
  expect(check("Ich suche sie.", "Ich suche dich.", "pronouns")).toBeNull();
  expect(check("Morgen fahre och.", "Morgen fahre ich.", "word")).toBeNull();
  expect(check("Braucht ihr Unterstützung?", "Könnt ihr mir helfen?", "dative")).toBeNull();
  expect(check("Ich mag die Lieder.", "Ich mag die Lieder spielen.", "word")).toBeNull();
  expect(checkGrammar("Ich muss nach Schule fahren. Tschüss!", "nach Schule fahren.", "nach der Schule fahren.", "place")).toBeNull();
  expect(check("Ich kenne die Mann.", "Ich kenne den Mann.", "accusative")).toBe("accusative");
});

test("equivalent articles and meaningful count data do not justify rewriting learner intent", () => {
  const count = "Ich mag die Hunde.";
  expect(checkGrammar(count, count, "Ich mag die Katze.", "plural")).toBeNull();
  const validPlural = "Ich habe drei Hund.";
  expect(checkGrammar(validPlural, validPlural, "Ich habe drei Hunde.", "plural")).toBe("plural");
});
