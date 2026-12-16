import { expect, test } from "vitest";
import { freezeTargets, RecallResultSchema, RecallTargetSchema, scoreRecall } from "./recall";

const learner = (text: string, index = 1) => ({ index, speaker: "learner" as const, text });
const partner = (text: string, index = 0) => ({ index, speaker: "partner" as const, text });

test("targets are optional, normalized and stable across session starts", () => {
  expect(scoreRecall(freezeTargets([]), [learner("Hallo")])).toEqual([]);
  const targets = freezeTargets(["  Grüße ", "GRÜßE!", "Grusse"]);
  expect(targets.map(t => t.id)).toEqual(["grüße", "grusse"]);
  expect(targets[0]).toEqual(freezeTargets(["Grüße"])[0]);
  expect(() => freezeTargets(["..."])).toThrow();
  expect(RecallTargetSchema.safeParse({ id: "x", label: "x", forms: [] }).success).toBe(false);
});

test.each([
  ["fahren", "Morgen fährt der Zug."],
  ["der Apfel", "Ich nehme zwei Äpfel."],
  ["die Rechnung", "Ich bezahle meine Rechnungen."],
  ["gut", "Das ist besser."],
  ["einen Termin vereinbaren", "Ich vereinbare einen Termin."],
  ["einen Tisch reservieren", "Ich habe einen Tisch reserviert."],
  ["Kaffee trinken", "Ich trinke Kaffee."],
  ["Wie viel kostet", "Wie viel kostet das?"],
  ["Vielen Dank", "Vielen, vielen Dank!"],
])("credits %s in %s", (label, text) => {
  const [result] = scoreRecall(freezeTargets([label]), [partner("Was noch?"), learner(text)]);
  expect(RecallResultSchema.parse(result)).toMatchObject({
    outcome: "independent", evidence: [{ turnIndex: 1, said: text, outcome: "independent" }],
  });
});

test.each([
  ["fahren", "Wir erfahren es bald."],
  ["Straße", "Strasse"],
  ["Apfel", "Apfelkuchen"],
  ["die Rechnung", "die Suppe"],
  ["einen Termin vereinbaren", "Ich habe einen Termin."],
  ["Kaffee trinken", "Kaffee? Trinken wir Tee?"],
  ["Das ist", "Wo ist mein Buch?"],
])("doesn't credit %s in %s or in the partner's message", (label, text) => {
  expect(scoreRecall(freezeTargets([label]), [partner(label), learner(text)])[0])
    .toMatchObject({ outcome: "unused", evidence: [] });
});

test("uses saved forms without regenerating them", () => {
  expect(scoreRecall([{ id: "fahren", label: "fahren", forms: ["fahren"] }], [learner("Ich fahre.")])[0]?.outcome)
    .toBe("unused");
});

test("only the immediately preceding cue counts, across inflections and questions", () => {
  const targets = freezeTargets(["einen Termin vereinbaren", "fahren"]);
  const turns = [partner("Vereinbaren Sie einen Termin?"), learner("Ich vereinbare einen Termin."),
    partner("Fährst du? ", 2), learner("Ich fahre.", 3),
    partner("Und morgen?", 4), learner("Morgen fahre ich auch.", 5)];
  const results = scoreRecall(targets, turns);
  expect(results.map(r => r.outcome)).toEqual(["prompted", "independent"]);
  expect(results[0]?.evidence[0]).toMatchObject({ cueTurnIndex: 0, matchedForm: "vereinbare einen termin" });
  expect(results[1]?.evidence.map(e => e.outcome)).toEqual(["prompted", "independent"]);
});

test("counts each target once and retains corrections, cues and later success", () => {
  const turns = [partner("Fährst du?"), learner("Ich fährt."),
    partner("Fahrt ihr?", 2), learner("Ja, wir fahren.", 3),
    partner("Und morgen?", 4), learner("Ich fahre. Wir fahren.", 5)];
  const mistakes = [{ turnIndex: 1, said: "fährt", better: "fahre" }];
  const targets = freezeTargets(["fahren", "Fahren!"]);
  expect(scoreRecall(targets, turns.slice(0, 2), mistakes)[0]?.outcome).toBe("corrected");
  const results = scoreRecall(targets, turns, mistakes);
  expect(results).toHaveLength(1);
  expect(results[0]?.outcome).toBe("independent");
  expect(results[0]?.evidence.map(e => e.outcome)).toEqual(["corrected", "prompted", "independent"]);
});

test("checks changed target forms and articles, ignoring unrelated changes and ungrounded corrections", () => {
  const targets = freezeTargets(["das Wasser", "brauchen", "einen Termin vereinbaren", "Brot"]);
  const turns = [learner("Ich brauche eine Wasser."), learner("Ich vereinbare ein Termin.", 3)];
  const mistakes = [
    { turnIndex: 1, said: "Ich brauche eine Wasser.", better: "Ich brauche ein Wasser." },
    { turnIndex: 3, said: "ein", better: "einen" },
    { turnIndex: 1, said: "Brat", better: "Brot" },
    { turnIndex: 2, said: "Wasser", better: "Brot" },
  ];
  expect(scoreRecall(targets, turns, mistakes).map(r => r.outcome))
    .toEqual(["corrected", "independent", "corrected", "unused"]);
});

test("requires a plausible attempt when a correction introduces a target", () => {
  const targets = freezeTargets(["Wasser", "Wasser trinken"]);
  function classify(said: string) {
    return scoreRecall(targets, [learner(said)], [{ turnIndex: 1, said, better: "Ich trinke Wasser." }]).map(r => r.outcome);
  }
  expect(classify("Ich trinke.")).toEqual(["unused", "unused"]);
  expect(classify("Ich trinke Waseer.")).toEqual(["corrected", "corrected"]);
  expect(classify("Ich trinke Waser.")).toEqual(["corrected", "corrected"]);
});
