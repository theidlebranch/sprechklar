import { beforeAll, expect, test, vi } from "vitest";
import { readCurriculum } from "../curriculum";
import { buildPrompt, buildSession, checkReply, converse, simplifyReply } from "./engine";
import type { LessonSession } from "./engine";
import { modelClient } from "./model";

let curriculum: Awaited<ReturnType<typeof readCurriculum>>;
let lesson: LessonSession;

beforeAll(async () => {
  curriculum = await readCurriculum();
  const result = buildSession({
    ...curriculum,
    unitId: "a1-u01-introductions",
    scenarioId: "new-colleague",
    id: "fixture",
    now: new Date("2026-12-09T12:00:00Z"),
  });
  if (!result) throw new Error("Missing introduction fixture");
  lesson = result;
});

test("starts an A1 lesson with a frozen scenario and no required words", () => {
  expect(lesson.lesson.level).toBe("A1");
  expect(lesson.lesson.knownWords).toContain("heiße");
  expect(lesson.targetWords).toEqual([]);
  expect(lesson.limits).toEqual({ maxSentenceWords: 7, unknownWordBudget: 1 });
});

test("rejects unknown lesson IDs and scenarios from a different lesson", () => {
  const input = { ...curriculum, id: "fixture", now: new Date() };
  expect(buildSession({ ...input, unitId: "wrong", scenarioId: "new-colleague" })).toBeNull();
  expect(buildSession({ ...input, unitId: lesson.unit, scenarioId: "order-coffee" })).toBeNull();
});

test.each([
  "Hallo! Woher kommst du? Wie heißt du?",
  "Hello there. What is your name?",
  "Hallo ich bin hier in Berlin im Team",
  "Gaumenfreude. Außergewöhnlich.",
  "",
])("flags a reply that breaks the level contract: %s", (text) => {
  expect(checkReply(text, lesson, 0).passed).toBe(false);
});

test("keeps umlauts and ß and accepts a reply at the word limit", () => {
  expect(checkReply("Ich heiße Anna und komme aus Berlin.", lesson, 0)).toEqual({
    longestSentence: 7, unknownWords: ["anna"], questionCount: 0, passed: true, needsRetry: false, regenerations: 0,
  });
});

test("gives the model a matched register and a role example without a fixed sentence count", () => {
  const prompt = buildPrompt(lesson);
  expect(prompt).toContain("mit „du“ an");
  expect(prompt).toContain("Du heißt Alex");
  expect(prompt).toContain("Lea ist dabei");
  expect(lesson.lesson.knownWords).toContain("lea");
  expect(prompt).toContain(lesson.lesson.partnerExample);
  expect(prompt).not.toContain("one or two short sentences");
});

test("names the speaking partner in a formal introduction", () => {
  const reception = buildSession({ ...curriculum, unitId: "a1-u01-introductions", scenarioId: "reception", id: "fixture", now: new Date() })!;
  const directory = buildSession({ ...curriculum, unitId: "a1-u02-profile", scenarioId: "directory", id: "fixture", now: new Date() })!;
  expect(buildPrompt(reception)).toContain("Du heißt Frau Berg");
  expect(buildPrompt(reception)).toContain("Jonas ist dabei");
  expect(reception.lesson.knownWords).toEqual(expect.arrayContaining(["berg", "jonas"]));
  expect(buildPrompt(directory)).toContain("Du heißt Frau Keller");
  expect(directory.lesson.knownWords).toContain("keller");
});

test("retries mixed-script leakage within the existing generation budget", async () => {
  const generate = vi.fn().mockResolvedValueOnce("Bitte注意!").mockResolvedValueOnce("Hallo!");
  const answer = await converse(lesson, [{ role: "user", content: "Hallo." }], generate);
  expect(answer).toMatchObject({ text: "Hallo!", check: { passed: true, regenerations: 1 } });
});

test("shows minor overshoots without a retry and records question count", async () => {
  const generate = vi.fn().mockResolvedValue("Hallo! Woher kommst du? Wie heißt du?");
  const answer = await converse(lesson, [{ role: "user", content: "Hallo." }], generate);
  expect(generate).toHaveBeenCalledTimes(1);
  expect(answer?.check).toMatchObject({ passed: false, questionCount: 2, needsRetry: false, regenerations: 0 });
});

test("uses the better German reply if both attempts overshoot", async () => {
  const first = "Hallo, ich bin hier in Berlin im Team und ich arbeite hier im Büro.";
  const generate = vi.fn()
    .mockResolvedValueOnce(first)
    .mockResolvedValueOnce("Schneeglöckchen Quantenphysik Lebkuchenhäuser Gartenzwerge Donnerwetter Extrawurst.");
  const answer = await converse(lesson, [{ role: "user", content: "Hallo." }], generate);
  expect(generate).toHaveBeenCalledTimes(2);
  expect(answer).toMatchObject({ text: first, check: { passed: false, needsRetry: true, regenerations: 1 } });
});

test.each([
  "ich ".repeat(14),
  "Gaumenfreude. Außergewöhnlich. Vorstellungsvermögen.",
  "Hello there. What is your name?",
])("retries a clear overshoot or English and uses the next usable reply", async (first) => {
  const firstReply = first.includes("Gaumenfreude") ? first + " Quantenmechanik." : first;
  const generate = vi.fn().mockResolvedValueOnce(firstReply).mockResolvedValueOnce("Wie heißt du?");
  const answer = await converse(lesson, [{ role: "user", content: "Hallo." }], generate);
  expect(generate).toHaveBeenCalledTimes(2);
  expect(answer).toMatchObject({ text: "Wie heißt du?", check: { passed: true, regenerations: 1 } });
});

test("accepts a good retry and gives up after two empty replies", async () => {
  const history = [{ role: "user", content: "Hallo." }] as const;
  const generate = vi.fn().mockResolvedValueOnce(null).mockResolvedValueOnce("Wie heißt du?");
  expect((await converse(lesson, [...history], generate))?.check).toMatchObject({ passed: true, regenerations: 1 });
  const empty = vi.fn().mockResolvedValue("  ");
  expect(await converse(lesson, [...history], empty)).toBeNull();
  expect(empty).toHaveBeenCalledTimes(2);
});

test("reports an unavailable model without exposing its response", async () => {
  expect(modelClient({ model: "fixture" })).toBeNull();
  const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("secret from provider", { status: 503 }));
  try {
    const generate = modelClient({ model: "fixture", baseUrl: "https://example.test/v1", key: "test-key" })!;
    await expect(generate([])).rejects.toThrow("The model provider could not complete the request.");
    expect(fetchMock).toHaveBeenCalledWith(
      "https://example.test/v1/chat/completions",
      expect.objectContaining({ redirect: "error", headers: expect.objectContaining({ Authorization: "Bearer test-key" }) }),
    );
  } finally {
    fetchMock.mockRestore();
  }
});

test("allows the learner’s introduced name without exempting ordinary German nouns", async () => {
  const generate = vi.fn().mockResolvedValue("Hallo Anna! Ich bin Alex. Woher kommst du?");
  const answer = await converse(lesson, [{ role: "user", content: "Hallo! Ich heiße Anna." }], generate);
  expect(answer?.check).toMatchObject({ passed: true, unknownWords: [], regenerations: 0 });
  expect(generate).toHaveBeenCalledTimes(1);
});

test("preserves a usable first reply when its retry fails", async () => {
  const generate = vi.fn()
    .mockResolvedValueOnce("ich ".repeat(14))
    .mockRejectedValueOnce(new Error("network error"));
  const answer = await converse(lesson, [{ role: "user", content: "Hallo." }], generate);
  expect(answer?.check).toMatchObject({ passed: false, regenerations: 1 });
});

test("asks for a simpler version once and makes an unchanged result retryable", async () => {
  const original = "Schön, dass du heute zum ersten Mal hier bist.";
  const generate = vi.fn().mockResolvedValueOnce("Schön, dass du hier bist.").mockResolvedValueOnce(original);
  expect(await simplifyReply(lesson, original, generate)).toBe("Schön, dass du hier bist.");
  expect(generate).toHaveBeenCalledTimes(1);
  expect(generate.mock.calls[0]?.[0]).toContainEqual({ role: "user", content: `Ursprüngliche Antwort:\n${original}` });
  expect(await simplifyReply(lesson, original, generate)).toBeNull();
  expect(generate).toHaveBeenCalledTimes(2);
});

test("resets the draft on retry but keeps the first result when the retry is worse", async () => {
  const first = "Hallo Wald Wiese Felsen Fisch.";
  const second = "Wald Wiese Felsen Fisch Ball Luft.";
  const drafts: (string | null)[] = [];
  const replies = [first, second];
  const result = await converse(lesson, [], async (_, append) => {
    const reply = replies.shift()!;
    append?.(reply);
    return reply;
  }, delta => drafts.push(delta));
  expect(drafts).toEqual([first, null, second]);
  expect(result?.text).toBe(first);
});

test("uses the chosen task and only the current chapter hint in the prompt", () => {
  const spec = buildSession({
    ...curriculum, unitId: "a1-u13-directions", scenarioId: "hotel", id: "hotel", now: new Date(),
  });
  if (!spec) throw new Error("Missing directions scenario");
  expect(spec.lesson.grammarNote).toContain("dative");
  expect(spec.lesson.task).toContain("zwischen");
  const prompt = buildPrompt(spec);
  expect(prompt).toContain(spec.lesson.task);
  expect(prompt).toContain(spec.lesson.grammarNote);
  expect(prompt).toContain("frage einmal");
  expect(prompt).not.toContain(lesson.lesson.grammarNote);
});

test("only a curated scenario focus enters the existing prompt", () => {
  const input = { ...curriculum, unitId: "a1-u09-food", scenarioId: "order-coffee", id: "test", now: new Date() };
  expect(buildSession({ ...input, focus: "Wo ist" })).toBeNull();
  const focused = buildSession({ ...input, focus: "Ich möchte" })!;
  expect(focused.targetWords).toEqual(["Ich möchte"]);
  expect(buildPrompt(focused)).toContain("„Ich möchte“");
  expect(buildPrompt(buildSession(input)!)).not.toContain("Sage den Ausdruck nicht vor");
});

test("freezes an available grammar rule without overriding the lesson constraints", () => {
  const input = {
    ...curriculum, unitId: "a1-u15-city", scenarioId: "moving", id: "city", now: new Date(),
  };
  const ordinary = buildSession(input)!;
  const focused = buildSession({ ...input, grammarId: "A1-07" })!;
  expect(focused.grammarId).toBe("A1-07");
  expect(buildPrompt(focused)).toContain("höchstens eine Frage");
  expect(focused.lesson.grammarNote).toContain("accusative");
  expect(focused.limits).toEqual(ordinary.limits);
  expect(focused.lesson.exclusions).toEqual(ordinary.lesson.exclusions);
  expect(buildPrompt(focused)).toContain("Sage die Lösung nicht vor");
  expect(buildPrompt(ordinary)).not.toContain("Sage die Lösung nicht vor");
  for (const grammarId of ["A1-12", "A1-01", "B1-01", "A1-99"]) {
    expect(buildSession({ ...input, grammarId })).toBeNull();
  }
  const units = curriculum.units.map(u => u.id === input.unitId ? { ...u, level: "A2" as const } : u);
  expect(buildSession({ ...input, units, grammarId: "A1-07" })).toBeNull();
});

test("the train partner gives a short opening without completing the learner's separable verb", () => {
  for (const scenarioId of ["call", "station"]) {
    const spec = buildSession({ ...curriculum, unitId: "a1-u10-travel", scenarioId, grammarId: "A1-13", id: "train", now: new Date() })!;
    const example = spec.lesson.partnerExample!;
    expect(buildPrompt(spec)).toContain(example);
    expect(example).not.toMatch(/fährt .*ab|komm.* an\b/iu);
    expect(checkReply(example, spec, 0).needsRetry).toBe(false);
  }
});
