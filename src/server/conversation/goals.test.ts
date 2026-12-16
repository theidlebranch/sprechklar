import { expect, test, vi } from "vitest";
import { readCurriculum } from "../curriculum";
import { buildSession, converse, type Message } from "./engine";
import { isFarewellGoal, practicePlan } from "./goals";

const curriculum = await readCurriculum();
const scenarioId = "order-coffee";
const lesson = buildSession({ ...curriculum, scenarioId, unitId: "a1-u09-food", now: new Date(), id: "sample",
  plan: { ...practicePlan(scenarioId, 1), previous: [] } })!;
const history = [{ role: "user" as const, content: "Ich möchte Tee." }];

test("all scenarios have distinct tasks across the first three visits", () => {
  for (const scenario of curriculum.units.flatMap(u => u.scenarios)) {
    const plans = [1, 2, 3].map(n => practicePlan(scenario.id, n));
    expect(new Set(plans.map(p => p.goals.join())).size).toBe(3);
    expect(plans[0]!.goals.length).toBeGreaterThanOrEqual(2);
    for (const plan of plans) expect(isFarewellGoal(plan.goals.at(-1) ?? "")).toBe(true);
  }
});

test("credits grounded unique goals only and shares one retry across JSON and level checks", async () => {
  const generate = vi.fn().mockResolvedValueOnce("bad JSON").mockResolvedValueOnce(JSON.stringify({
    reply: "Und zum Essen?", achieved: [
      { goal: 0, said: "Ich möchte Tee" }, { goal: 0, said: "Tee" },
      { goal: 1, said: "Kuchen" }, { goal: 7, said: "Tee" },
    ],
  }));
  expect((await converse(lesson, history, generate))?.check).toMatchObject({ achieved: [0], closed: false, regenerations: 1 });
  expect(generate).toHaveBeenCalledTimes(2);
  expect(await converse(lesson, history, async () => "invalid")).toBeNull();
});

test("only reply prose streams, including with split JSON escapes", async () => {
  const chunks: (string | null)[] = [];
  const answer = await converse(lesson, history, async (_, send) => {
    const parts = ['{"reply":"Hallo', '\\u00', '21","achieved":[]}'];
    parts.forEach(part => send?.(part));
    return parts.join("");
  }, part => chunks.push(part));
  expect(chunks.join("")).toBe("Hallo!");
  expect(answer?.text).toBe("Hallo!");
});

test("a finished content goal keeps the partner's answer", async () => {
  const result = await converse(lesson, history, async () => JSON.stringify({
    reply: "Was noch?", achieved: [{ goal: 0, said: "Ich möchte Tee." }],
  }), undefined, { done: [1], previous: [] });
  expect(result?.check).toMatchObject({ achieved: [0], closed: false });
  expect(result?.text).toBe("Was noch?");
});

test("the farewell closes in role even if the model asks another question", async () => {
  const result = await converse(lesson, [{ role: "user", content: "Tschüss!" }], async () => JSON.stringify({
    reply: "Was noch?", achieved: [{ goal: 2, said: "Tschüss!" }],
  }), undefined, { done: [0, 1], previous: [] });
  expect(result?.check.closed).toBe(true);
  expect(result?.text).toMatch(/Tschüss|Auf Wiedersehen/u);
  expect(result?.text).not.toContain("?");
});

test("goodbye in the same message as another goal stays open", async () => {
  const result = await converse(lesson, [{ role: "user", content: "Ich möchte Tee. Tschüss!" }], async () => JSON.stringify({
    reply: "Gerne!", achieved: [
      { goal: 0, said: "Ich möchte Tee" },
      { goal: 2, said: "Tschüss!" },
    ],
  }), undefined, { done: [1], previous: [] });
  expect(result?.check).toMatchObject({ achieved: [0], closed: false });
  expect(result?.text).toBe("Gerne!");
});

test("the second turn keeps the first partner reply in the coached output format", async () => {
  const prior = 'Gerne! Noch "etwas" dazu?';
  const dialogue = [...history,
    { role: "assistant" as const, content: prior },
    { role: "user" as const, content: "Ich esse gern Kuchen." },
  ];
  const generate = vi.fn(async (messages: Message[]) => {
    // Reproduce a provider mirroring the format of its previous answer.
    const previous = messages.find(message => message.role === "assistant");
    return previous?.content === JSON.stringify({ reply: prior, achieved: [] })
      ? JSON.stringify({ reply: "Danke, tschüss!", achieved: [{ goal: 1, said: "Kuchen" }] })
      : "Danke, tschüss!";
  });
  const reply = await converse(lesson, dialogue, generate, undefined, { done: [0], previous: [] });
  expect(reply?.text).toBe("Danke, tschüss!");
  expect(reply?.check).toMatchObject({ achieved: [1], closed: false });
  expect(generate).toHaveBeenCalledTimes(1);
  expect(dialogue[1]?.content).toBe(prior);
});

const course = buildSession({ ...curriculum, scenarioId: "language-course", unitId: "a1-u01-introductions",
  now: new Date(), id: "sample", plan: { ...practicePlan("language-course", 3), previous: [] } })!;
const noCredit = async () => JSON.stringify({ reply: "Danke!", achieved: [] });

test("a reciprocal question counts in context, despite a typo in a separate sentence", async () => {
  for (const [prior, expected] of [["Wie geht es dir, Mia?", [3]], ["Woher kommst du?", []]] as const) {
    const result = await converse(course, [
      { role: "assistant", content: prior },
      { role: "user", content: "Mig geht's gut! Danke, und dir?" },
    ], noCredit);
    expect(result?.check.achieved).toEqual(expected);
    expect(result?.check.goalCorrections).toEqual([]);
  }
});

test("an understandable farewell closes the session with a spelling correction", async () => {
  const goals = course.plan?.goals ?? [];
  const farewell = goals.length - 1;
  const result = await converse(course, [{ role: "user", content: "Tschüß!" }], noCredit, undefined,
    { done: goals.flatMap((_, index) => index === farewell ? [] : [index]), previous: [] });
  expect(result?.check).toMatchObject({
    achieved: [farewell], goalCorrections: [{ goal: farewell, said: "Tschüß!", better: "Tschüss!" }], closed: true,
  });
});

test("only grounded corrections earn credit and both kinds of success count", async () => {
  const result = await converse(lesson, [{ role: "user", content: "Ich möchtet Tee. Ich esse gern Kuchen." }],
    async () => JSON.stringify({ reply: "Danke, tschüss!", achieved: [
      { goal: 0, said: "Ich möchte Brot", better: "Ich möchte Tee" },
      { goal: 0, said: "Ich möchtet Tee", better: "Ich möchte Tee" },
      { goal: 1, said: "Ich esse gern Kuchen" },
    ] }));
  expect(result?.check).toMatchObject({
    achieved: [0, 1], goalCorrections: [{ goal: 0, said: "Ich möchtet Tee", better: "Ich möchte Tee" }], closed: false,
  });
});
