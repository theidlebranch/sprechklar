import { expect, test, vi } from "vitest";
import { Feedback } from "../../lib/schemas/feedback";
import { readCurriculum } from "../curriculum";
import { buildSession, type Generate } from "./engine";
import { correctionKey } from "./correction-key";
import { generateMemoryReport, readMemoryReport } from "./memory-report";

const rows = [
  { index: 0, speaker: "learner" as const, text: "Hallo! Ich fahre mit den Bus und kaufe ein Apfel. Ich möchte Sport spielen." },
  { index: 1, speaker: "partner" as const, text: "Wir gehen heute in die Stadt!" },
  { index: 2, speaker: "learner" as const, text: "Wir gehen heute in die Stadt. Danach fahre ich heim." },
];
const fix = { turnIndex: 0, said: "mit den Bus", better: "mit dem Bus", memory: "preposition-case",
  explanation: "Use the dative after mit.", writingOnly: false };
const use = { turnIndex: 2, quote: "Danach fahre ich heim.", skillId: "v2", outcome: "correct" };
function read(mistakes: unknown[], observations: unknown, feedback = Feedback.parse({})) {
  return readMemoryReport(JSON.stringify({ mistakes, observations, strength: null, focus: null }), rows, "A1", feedback)!;
}

test("classifies one changed span once and retains a separate error on the same turn", () => {
  const apple = { ...fix, said: "ein Apfel", better: "einen Apfel", memory: "accusative" };
  const report = read([fix, { ...fix, said: "den Bus", better: "dem Bus", memory: "gender" }, apple], [use]);
  expect(report.observations).toEqual([
    { turnIndex: 0, quote: fix.said, correction: fix.better, correctionKey: correctionKey(fix),
      outcome: "mistake", skillId: "preposition-case" },
    expect.objectContaining({ skillId: "accusative", correctionKey: correctionKey(apple) }), use,
  ]);
  expect(report.issues.duplicate).toBe(1);
});

test("separates vocabulary and report-only feedback and rejects surface changes and inventions", () => {
  const lexical = {...fix, said: "Sport spielen", better: "Sport treiben", memory: "word"};
  const report = read([lexical, {...fix, memory: null},
    {...fix, writingOnly: true}, {...fix, memory: "made-up"},
    {...fix, better: "Mit den Bus!"}, {...fix, said: "mit der Bahn"}], [
      {...use, quote: "danach fahre ich heim."}, {...use, turnIndex: 1, quote: rows[1]!.text},
      {...use, skillId: "A1-02"}, {...use, skillId: "unknown"}, {...use, outcome: "mistake"},
    ]);
  expect(report.observations).toEqual([]);
  expect(report.words).toEqual([{ turnIndex: 0, quote: lexical.said, correction: lexical.better, correctionKey: correctionKey(lexical) }]);
  expect(report.issues).toMatchObject({ invalid: 4, missingQuote: 3, unsupportedFix: 1 });
  expect(report.analysis.memoryIssue).toBe("evidence");
});

test("copied phrases are prompted, bare greetings and contradictory evidence are excluded", () => {
  const report = read([fix], [
    { ...use, quote: "Wir gehen heute in die Stadt." }, { ...use, turnIndex: 0, quote: "Hallo!" },
    { ...use, turnIndex: 0, quote: "mit den Bus" }, use, use,
  ]);
  expect(report.observations.map(o => o.outcome)).toEqual(["mistake", "prompted", "correct"]);
  expect(report.issues).toMatchObject({ formula: 1, conflict: 1, duplicate: 1 });
});

test("dismissed and edited evidence cannot be restored by a report", () => {
  const report = read([fix], [use], Feedback.parse({ dismissed: [fix], edited: [2] }));
  expect(report.analysis.mistakes).toEqual([]);
  expect(report.observations).toEqual([]);
});

test("malformed observations preserve the original report with a classification warning", () => {
  const report = read([fix], "invalid");
  expect(report.analysis).toMatchObject({ memoryIncomplete: true, memoryIssue: "classification" });
  expect(report.analysis.mistakes).toHaveLength(1);
  expect(readMemoryReport("{}", rows, "A1", Feedback.parse({}))).toBeNull();
});

test("one report request uses fixed skills and omits disputed, edited and private fields", async () => {
  const spec = buildSession({ ...await readCurriculum(), scenarioId: "new-colleague", unitId: "a1-u01-introductions",
    now: new Date(), id: "test" })!;
  const generate = vi.fn<Generate>(async () => JSON.stringify({
    mistakes: [fix], observations: [], strength: null, focus: null, grammar: [],
  }));
  const disputed = { index: 4, speaker: "learner" as const, text: "Private disputed text", disputed: true };
  const turns = [{...rows[0]!, rawSttText: "Private recognition"}, ...rows.slice(1), disputed];
  const result = await generateMemoryReport(generate, spec, turns, Feedback.parse({ edited: [2] }));
  expect(generate).toHaveBeenCalledOnce();
  const body = generate.mock.calls[0]![0][1]!.content;
  expect(body).toContain('"id":"preposition-case"');
  expect(body).not.toContain("Private");
  expect(body).not.toContain("Danach fahre ich heim.");
  expect(body).not.toContain("catalogue");
  expect(result?.observations).toHaveLength(1);
});

test("keeps an unchanged skill inside a broad fix without crediting its error", () => {
  const report = read([{ ...fix, said: "Ich fahre mit den Bus", better: "Ich fahre mit dem Bus" }], [
    { ...use, turnIndex: 0, quote: "Ich fahre", skillId: "present" },
    { ...use, turnIndex: 0, quote: "mit den Bus", skillId: "gender" },
    { ...use, turnIndex: 0, quote: "mit den Bus", skillId: "preposition-case" },
  ]);
  expect(report.observations.map(o => o.skillId)).toEqual(["preposition-case", "present"]);
  expect(report.issues.conflict).toBe(2);
});

test("inversion can succeed despite a local article error, while overlapping case claims cannot", () => {
  const quote = "Heute fahre ich mit den Bus";
  const report = readMemoryReport(JSON.stringify({ mistakes: [fix], strength: null, focus: null,
    observations: ["v2", "preposition-case", "gender"].map(skillId => ({ ...use, turnIndex: 0, skillId, quote })),
  }), [{ index: 0, speaker: "learner", text: quote }], "A1", Feedback.parse({}))!;
  expect(report.observations.map(o => o.skillId)).toEqual(["preposition-case", "v2"]);
});

test("hesitations and colloquial pronunciation alone do not become Memory mistakes", () => {
  const report = readMemoryReport(JSON.stringify({ strength: null, focus: null, observations: [],
    mistakes: [{...fix, said: "mit mit dem Zug", better: "mit dem Zug", memory: "word"},
      {...fix, said: "das is gut", better: "das ist gut", memory: "present"}],
  }), [{ index: 0, speaker: "learner", text: "das is gut, mit mit dem Zug" }], "A1", Feedback.parse({}))!;
  expect(report.observations).toHaveLength(0);
  expect(report.words).toHaveLength(0);
});

test("ignores optional contractions while retaining a real case change", () => {
  const text = "Ich wohne in dem Haus und gehe im Garten.";
  const report = readMemoryReport(JSON.stringify({ strength: null, focus: null, observations: [],
    mistakes: [{...fix, said: "in dem Haus", better: "im Haus", memory: "twoway"},
      {...fix, said: "im Garten", better: "in den Garten", memory: "twoway"}],
  }), [{ index: 0, speaker: "learner", text }], "A1", Feedback.parse({}))!;
  expect(report.observations.map(o => o.quote)).toEqual(["im Garten"]);
  expect(report.issues.speechVariant).toBe(1);
});

test("a dismissed correction cannot be repackaged as a different overlapping success", () => {
  const report = read([fix], [{ ...use, turnIndex: 0, quote: "Ich fahre mit den Bus" }],
    Feedback.parse({ dismissed: [fix] }));
  expect(report.observations).toHaveLength(0);
  expect(report.issues.conflict).toBe(1);
});

test("formula filter handles introductory questions and a named greeting", () => {
  const turns = [{ index: 0, speaker: "learner" as const, text: "Wie geht es dir Max? Wie heißt du? Wo wohnst du?" }];
  const observations = ["Wie geht es dir Max?", "Wie heißt du?", "Wo wohnst du?"].map(quote =>
    ({ ...use, turnIndex: 0, skillId: "questions", quote }));
  const result = readMemoryReport(JSON.stringify({ strength: null, focus: null, mistakes: [], observations }),
    turns, "A1", Feedback.parse({}))!;
  expect(result.observations.map(o => o.quote)).toEqual(["Wo wohnst du?"]);
  expect(result.issues.formula).toBe(2);
});

test("preference-only changes do not become grades and a fix cannot discard another clause", () => {
  const text = "Können Sie kommen? Ich will jetzt zahlen. Ich zahle heute, dann ich gehe.";
  const report = readMemoryReport(JSON.stringify({ strength: null, focus: null, observations: [],
    mistakes: [{...fix, said: "Können Sie kommen?", better: "Kannst du kommen?", memory: "questions"},
      {...fix, said: "Ich will jetzt zahlen.", better: "Ich möchte jetzt zahlen.", memory: "modals"},
      {...fix, said: "Ich zahle heute, dann ich gehe.", better: "gehe ich", memory: "v2"}],
  }), [{ index: 0, speaker: "learner", text }], "A1", Feedback.parse({}))!;
  expect(report.observations).toHaveLength(0);
  expect(report.issues).toMatchObject({ speechVariant: 2, unsupportedFix: 1 });
});

test("leaves a changed owner, inferred tense and potentially shared subject out of Memory", () => {
  const text = "Ich heiße Pia. Mein Rad war rot. Und wohnt hier. Meine Vater ist nett.";
  const report = readMemoryReport(JSON.stringify({ strength: null, focus: null,
    observations: [{ ...use, turnIndex: 0, quote: "Ich heiße Pia.", skillId: "present" }],
    mistakes: [
      {...fix, said: "Mein Rad", better: "Dein Rad", memory: "possessives"},
      {...fix, said: "Mein Rad war rot.", better: "Mein Rad ist rot.", memory: "present"},
      {...fix, said: "Und wohnt hier.", better: "Und er wohnt hier.", memory: "coordination"},
      {...fix, said: "Meine Vater", better: "Mein Vater", memory: "possessives"},
    ],
  }), [{ index: 0, speaker: "learner", text }], "A1", Feedback.parse({}))!;
  expect(report.observations.map(o => o.quote)).toEqual(["Meine Vater"]);
  expect(report.issues.uncertain).toBe(4);
  expect(report.analysis.mistakes).toHaveLength(4);
});
