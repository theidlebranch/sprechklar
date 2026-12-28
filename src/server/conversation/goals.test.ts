import { expect, test, vi } from "vitest";
import { b1Scenes } from "./b1-scenes";
import { reportMessages } from "./report-prompt";
import { a2Scenes } from "./a2-scenes";
import { a1Scenes } from "./a1-scenes";
import { readCurriculum } from "../curriculum";
import { buildPrompt, buildSession, converse, type Message } from "./engine";
import { decisionPrompt, goalProgress, isFarewellGoal, practicePlan } from "./goals";
import type { Generate } from "./engine";

const curriculum = await readCurriculum();
const scenarioId = "order-coffee";
// Saved sessions from before the A1 revision retain these three goal IDs.
const lesson = buildSession({ ...curriculum, scenarioId, unitId: "a1-u09-food", now: new Date(), id: "sample",
  plan: { attempt: 1, goals: ["Order a drink using möchte", "Say what you like to eat with coffee", "Say goodbye"], previous: [] } })!;
const history = [{ role: "user" as const, content: "Ich möchte Tee." }];
const spoken = (text = "Und zum Essen?") => async () => text;
const coaching = { done: [] as number[], previous: [] };

function judged(decide: Generate, spoken = "Und zum Essen?", done: number[] = []) {
  return converse(lesson, history, async () => spoken, undefined, { done, previous: [] }, decide);
}

test("all scenarios have distinct tasks across the first three visits", () => {
  for (const scenario of curriculum.units.flatMap(u => u.scenarios)) {
    const plans = [1, 2, 3].map(n => practicePlan(scenario.id, n));
    expect(new Set(plans.map(p => p.goals.join())).size).toBe(3);
    expect(plans[0]!.goals.length).toBeGreaterThanOrEqual(2);
    for (const plan of plans) expect(isFarewellGoal(plan.goals.at(-1) ?? "")).toBe(true);
  }
});

test("retries a bad decision once and keeps only grounded goals", async () => {
  const decide = vi.fn().mockResolvedValueOnce("bad JSON").mockResolvedValueOnce(JSON.stringify({
    achieved: [
      { goal: 0, said: "Ich möchte Tee" }, { goal: 0, said: "Tee" },
      { goal: 1, said: "Kuchen" }, { goal: 7, said: "Tee" },
    ],
  }));
  const speak = vi.fn(spoken());
  expect((await converse(lesson, history, speak, undefined, coaching, decide))?.check).toMatchObject({
    achieved: [0], closed: false, regenerations: 0,
  });
  expect(decide).toHaveBeenCalledTimes(2);
  expect(speak).toHaveBeenCalledTimes(1);
  const failed = vi.fn().mockResolvedValue("invalid");
  const kept = await converse(lesson, history, async () => "Gern.", undefined, coaching, failed);
  expect(kept).toMatchObject({ text: "Gern.", check: { achieved: [], closed: false, goalCheckFailed: true } });
  expect(failed).toHaveBeenCalledTimes(2);
});

test("streams the spoken reply directly", async () => {
  const chunks: (string | null)[] = [];
  const answer = await converse(lesson, history, async (_, send) => {
    for (const part of ["Hal", "lo!"]) send?.(part);
    return "Hallo!";
  }, part => chunks.push(part), coaching, async () => JSON.stringify({ achieved: [] }));
  expect(chunks.join("")).toBe("Hallo!");
  expect(answer?.text).toBe("Hallo!");
});

test("a finished content goal keeps the partner's answer", async () => {
  const result = await judged(async () => JSON.stringify({
    achieved: [{ goal: 0, said: "Ich möchte Tee." }],
  }), "Was noch?", [1]);
  expect(result?.check).toMatchObject({ achieved: [0], closed: false });
  expect(result?.text).toBe("Was noch?");
});

test("goal closure never replaces the spoken reply", async () => {
  const result = await converse(lesson, [{ role: "user", content: "Tschüss!" }], async () => "Was noch?", undefined,
    { done: [0, 1], previous: [] }, async () => JSON.stringify({ achieved: [{ goal: 2, said: "Tschüss!" }] }));
  expect(result?.check.closed).toBe(true);
  expect(result?.text).toBe("Was noch?");
});

test("goodbye can complete alongside another goal", async () => {
  const result = await converse(lesson, [{ role: "user", content: "Ich möchte Tee. Tschüss!" }], async () => "Gerne!",
    undefined, { done: [1], previous: [] }, async () => JSON.stringify({
      achieved: [{ goal: 0, said: "Ich möchte Tee" }, { goal: 2, said: "Tschüss!" }],
    }));
  expect(result?.check).toMatchObject({ achieved: [0, 2], closed: true });
  expect(result?.text).toBe("Gerne!");
});

test("the second turn sends the earlier partner line as dialogue", async () => {
  const prior = 'Gerne! Noch "etwas" dazu?';
  const dialogue = [...history,
    { role: "assistant" as const, content: prior },
    { role: "user" as const, content: "Ich esse gern Kuchen." },
  ];
  const generate = vi.fn(async (messages: Message[]) => {
    expect(messages.find(message => message.role === "assistant")?.content).toBe(prior);
    return "Danke!";
  });
  const replyText = await converse(lesson, dialogue, generate, undefined, { done: [0], previous: [] },
    async () => JSON.stringify({ achieved: [{ goal: 1, said: "Kuchen" }] }));
  expect(replyText?.text).toBe("Danke!");
  expect(replyText?.check).toMatchObject({ achieved: [1], closed: false });
  expect(generate).toHaveBeenCalledTimes(1);
  expect(dialogue[1]?.content).toBe(prior);
});

const course = buildSession({ ...curriculum, scenarioId: "language-course", unitId: "a1-u01-introductions",
  now: new Date(), id: "sample", plan: { ...practicePlan("language-course", 3), previous: [] } })!;

test("a reciprocal question counts only when the decision quotes it", async () => {
  const turns = [
    { role: "assistant" as const, content: "Wie geht es dir, Mia?" },
    { role: "user" as const, content: "Mig geht's gut! Danke, und dir?" },
  ];
  const missed = await converse(course, turns, async () => "Danke!", undefined, coaching,
    async () => JSON.stringify({ achieved: [] }));
  expect(missed?.check.achieved).toEqual([]);
  const credited = await converse(course, turns, async () => "Danke!", undefined, coaching,
    async () => JSON.stringify({ achieved: [{ goal: 3, said: "und dir?" }] }));
  expect(credited?.check.achieved).toEqual([3]);
  expect(credited?.check.goalCorrections).toEqual([]);
});

test("a quoted farewell correction is stored and closes the session", async () => {
  const goals = course.plan?.goals ?? [];
  const farewell = goals.length - 1;
  const result = await converse(course, [{ role: "user", content: "Tschüß!" }], async () => "Danke!", undefined,
    { done: goals.flatMap((_, index) => index === farewell ? [] : [index]), previous: [] },
    async () => JSON.stringify({ achieved: [{ goal: farewell, said: "Tschüß!", better: "Tschüss!" }] }));
  expect(result?.check).toMatchObject({
    achieved: [farewell], goalCorrections: [{ goal: farewell, said: "Tschüß!", better: "Tschüss!" }], closed: true,
  });
});

test("only grounded corrections earn credit and both kinds of success count", async () => {
  const result = await converse(lesson, [{ role: "user", content: "Ich möchtet Tee. Ich esse gern Kuchen." }],
    async () => "Danke!", undefined, coaching, async () => JSON.stringify({ achieved: [
      { goal: 0, said: "Ich möchte Brot", better: "Ich möchte Tee" },
      { goal: 0, said: "Ich möchtet Tee", better: "Ich möchte Tee" },
      { goal: 1, said: "Ich esse gern Kuchen" },
    ] }));
  expect(result?.check).toMatchObject({
    achieved: [0, 1], goalCorrections: [{ goal: 0, said: "Ich möchtet Tee", better: "Ich möchte Tee" }], closed: false,
  });
});

const family = buildSession({ ...curriculum, scenarioId: "translation", unitId: "a1-u03-family", now: new Date(), id: "family",
  plan: { attempt: 1, goals: ["Explain two family relationships", "Compare the languages you speak", "Say goodbye"], previous: [] } })!;
const parents = "Hallo Tim! Hier sind meine Eltern, sie heißt Bob und Lara. Sie kommen aus Tunesien. Hier ist meine Schwester, sie kommt auch aus Tunesien und studiert Medizin.";

test("the chapter prompt keeps the grammar sample away from the partner", () => {
  const prompt = buildPrompt(family);
  expect(prompt).toContain(family.lesson.grammarNote);
  expect(prompt).toContain("Sage sie nicht selbst");
  expect(prompt).toContain("Wiederhole keinen Satz");
  expect(prompt).not.toContain("Sage die Lösung nicht vor");
  expect(prompt).not.toContain("Antworte nur als JSON");
});

test("two named relatives count when the decision quotes the learner", async () => {
  const result = await converse(family, [{ role: "user", content: parents }], async () => "Schön.", undefined, coaching,
    async () => JSON.stringify({ achieved: [
      { goal: 0, said: "Hier sind meine Eltern" },
      { goal: 0, said: "meine Schwester" },
    ] }));
  expect(result).toMatchObject({ text: "Schön.", check: { achieved: [0], closed: false } });
});

test("goodbye counts independently but missing goals keep the session open", async () => {
  const mixed = "Okay, sehr gut! Danke und Tschüss.";
  const blocked = await converse(family, [{ role: "user", content: mixed }], async () => "Tschüss! Bis bald!",
    undefined, { done: [1], previous: [] }, async () => JSON.stringify({ achieved: [{ goal: 2, said: "Danke und Tschüss" }] }));
  expect(blocked).toMatchObject({ text: "Tschüss! Bis bald!", check: { achieved: [2], closed: false } });
  const thanks = await converse(family, [{ role: "user", content: mixed }], async () => "Tschüss! Bis bald!",
    undefined, { done: [0, 1], previous: [] }, async () => JSON.stringify({ achieved: [{ goal: 2, said: "Danke und Tschüss" }] }));
  expect(thanks?.check).toMatchObject({ achieved: [2], closed: true });
  const clean = await converse(family, [{ role: "user", content: "Auf wiedersehen!" }], async () => "Ok.",
    undefined, { done: [0, 1], previous: [] }, async () => JSON.stringify({ achieved: [{ goal: 2, said: "Auf wiedersehen!" }] }));
  expect(clean?.check).toMatchObject({ achieved: [2], closed: true });
  expect(clean?.text).toBe("Ok.");
});

test("a quote missing from the learner message does not count", async () => {
  const result = await converse(family, [{ role: "user", content: parents }], async () => "Schön.", undefined, coaching,
    async () => JSON.stringify({ achieved: [{ goal: 0, said: "sie heißen Bob und Lara" }] }));
  expect(result?.check.achieved).toEqual([]);
});

test("history counts distinct planned goals and uses goodbye for completion", () => {
  const goals = ["Order coffee", "Pay", "Say goodbye"];
  expect(goalProgress(goals, [0, 0, 1, 3])).toEqual({ goalCount: 2, goodbyeReached: false });
  expect(goalProgress(goals, [0, 2])).toEqual({ goalCount: 2, goodbyeReached: true });
});

test("a missed comparison can be recognised on the next exchange", async () => {
  const dialogue: Message[] = [
    { role: "user", content: "Ich spreche Englisch und ein bisschen Deutsch." },
    { role: "assistant", content: "Ich spreche nur zwei Sprachen." },
    { role: "user", content: "Zwei ist auch gut." },
  ];
  const result = await converse(family, dialogue, spoken(), undefined, { ...coaching, done: [0] },
    async () => JSON.stringify({ achieved: [{ goal: 1, said: "Englisch und ein bisschen Deutsch" }] }));
  expect(result?.check.achieved).toEqual([1]);
});

test("a late comparison cannot imply an unjudged goodbye or move corrections", async () => {
  const dialogue: Message[] = [
    { role: "user", content: "Ich spreche Englisch und ein bisschen Deutsch." },
    { role: "assistant", content: "Ich spreche Spanisch." },
    { role: "user", content: "Okay! Sehr gut! Dann bis später." },
  ];
  const check = async (said: string) => (await converse(family, dialogue, spoken(), undefined,
    { ...coaching, done: [0] }, async () => JSON.stringify({ achieved: [{ goal: 1, said, better: "Andere Form" }] })))?.check;
  expect(await check("englisch und ein bisschen deutsch")).toMatchObject({ achieved: [1], closed: false, goalCorrections: [] });
  for (const invalid of ["Spanisch", "Engl", "Deutsch Okay", "Deutsch und Englisch"]) {
    expect(await check(invalid)).toMatchObject({ achieved: [], closed: false });
  }
});

test("an earlier goodbye or a mention of the phrase does not close the scene", async () => {
  const dialogue: Message[] = [
    { role: "user", content: "Tschüss!" },
    { role: "assistant", content: "Was sagst du sonst?" },
    { role: "user", content: "Ich sage noch nicht bis später." },
  ];
  const result = await converse(family, dialogue, spoken(), undefined, { ...coaching, done: [0, 1] },
    async () => JSON.stringify({ achieved: [{ goal: 2, said: "Tschüss!" }] }));
  expect(result?.check).toMatchObject({ achieved: [], closed: false });
});

test("only open IDs reach the judge and a finished plan skips it", async () => {
  const decide = vi.fn(async (messages: Message[]) => {
    expect(messages[0]?.content).toContain('"goal":2');
    expect(messages[0]?.content).not.toContain("Order a drink");
    return '{"achieved":[]}';
  });
  await judged(decide, "Danke!", [0, 1]);
  await judged(decide, "Danke!", [0, 1, 2]);
  expect(decide).toHaveBeenCalledOnce();
});

test("the judge can recover evidence outside the reply window", async () => {
  const full: Message[] = [...history, ...Array.from({length: 9}, () => [
    {role: "assistant" as const, content: "Noch etwas?"}, {role: "user" as const, content: "Nein."},
  ]).flat()];
  const decide = vi.fn(async () => JSON.stringify({achieved: [{goal: 0, said: "Ich möchte Tee."}]}));
  const result = await converse(lesson, full.slice(-15), spoken(), undefined, coaching, decide, full);
  expect(result?.check.goalSources).toEqual([{goal: 0, turnIndex: 0}]);
  expect(decide).toHaveBeenCalledWith([expect.objectContaining({role: "system"}),
    {role: "user", content: JSON.stringify({transcript: full.map(m => ({
      speaker: m.role === "user" ? "learner" : "partner", text: m.content,
    }))})}]);
});

test("a provider failure preserves the dialogue without a second transport attempt", async () => {
  const decide = vi.fn().mockRejectedValue(new Error("network"));
  const result = await judged(decide, "Danke!");
  expect(result).toMatchObject({text:"Danke!", check:{achieved:[], goalCheckFailed:true}});
  expect(decide).toHaveBeenCalledOnce();
});

test("music tracks playing ability and limitations separately across visits", () => {
  for (const attempt of [1, 2, 3]) {
    const { goals } = practicePlan("music", attempt);
    expect(goals.slice(1, 3)).toEqual(["Say you can play the opening chords", "Explain that the fast ending is hard for you"]);
  }
});

test("all curated levels freeze three distinct visits and cycle with cumulative attempts", () => {
  const ids = new Set<string>();
  for (const unit of curriculum.units) {
    for (const scenario of unit.scenarios) {
      const minimum = unit.level === "A1" ? 6 : unit.level === "A2" ? 8 : 10;
      ids.add(scenario.id);
      const directions = new Set<string>();
      for (const attempt of [1, 2, 3]) {
        const plan = practicePlan(scenario.id, attempt);
        expect(plan.goals.length).toBeGreaterThanOrEqual(minimum);
        expect(plan.goals.length).toBeLessThanOrEqual(minimum + 2);
        expect(new Set(plan.goals).size).toBe(plan.goals.length);
        expect(plan.goals.filter(isFarewellGoal)).toHaveLength(1);
        const spec = buildSession({ ...curriculum, scenarioId: scenario.id, unitId: unit.id,
          now: new Date(), id: "scene", plan: { ...plan, previous: [] } })!;
        expect(spec.plan?.scene).toEqual(plan.scene);
        const { direction, setup } = spec.plan!.scene!;
        directions.add(direction);
        expect(spec.plan?.goals).toEqual(plan.goals);
        expect(spec.limits).toEqual(unit.limits);
        expect(spec.lesson).toMatchObject({ register: scenario.register, learnerRole: scenario.learnerRole, partnerRole: scenario.partnerRole });
        expect(reportMessages(spec, [], [])[1]!.content).not.toContain(direction);
        for (const offset of [3, 6, 300]) {
          expect(practicePlan(scenario.id, attempt + offset)).toEqual({ ...plan, attempt: attempt + offset });
        }
        const reply = buildPrompt(spec);
        const judge = decisionPrompt(plan, coaching);
        expect(reply).toContain(direction);
        expect(reply).not.toContain("Grammatikziel für dein Gegenüber");
        expect(reply).not.toContain("frage einmal passend nach");
        expect(reply).toContain(spec.lesson.exclusions.join("; "));
        expect(reply).toContain(setup);
        expect(judge).toContain(setup);
        expect(judge).not.toContain(direction);
        expect(plan.goals.join(" ")).not.toContain(direction);
      }
      expect(directions.size).toBe(3);
    }
  }
  expect(ids).toEqual(new Set([...Object.keys(a1Scenes), ...Object.keys(a2Scenes), ...Object.keys(b1Scenes)]));
});

test("A1 introductions respect who has already spoken and who is still a stranger", () => {
  const plan = practicePlan("new-colleague", 1);
  const spec = buildSession({ ...curriculum, unitId: "a1-u01-introductions", scenarioId: "new-colleague",
    id: "introduction", now: new Date(), plan: { ...plan, previous: [] } })!;
  expect(buildPrompt(spec)).not.toContain("spricht für Lea");
  expect(buildPrompt(spec)).not.toContain("Introduce yourself and Lea");
  expect(plan.goals.join(" ")).not.toContain("Introduce Lea");
  expect(course.plan?.goals.join(" ")).not.toContain("Alex");
  expect(course.plan?.scene?.setup).not.toContain("Alex");
});

test("an entire written reply can earn several goals, including the final sign-off", async () => {
  const plan = practicePlan("email", 1);
  const spec = buildSession({ ...curriculum, unitId: "a1-u06-office", scenarioId: "email",
    id: "mail", now: new Date(), plan: { ...plan, previous: [] } })!;
  expect(buildPrompt(spec)).toContain("schriftliche Antwort");
  expect(buildPrompt(spec)).not.toContain("Verabschiede dich nicht zuerst");
  const proposal: Message = { role: "user", content: "Geht Dienstag um zehn? Viele Grüße, Lea" };
  const initial = await converse(spec, [proposal], spoken("Ja, das passt!"), undefined,
    {done: [0, 1], previous: []}, async () => JSON.stringify({
      achieved: [{goal: 2, said: "Dienstag"}, {goal: 3, said: "Geht Dienstag um zehn?"}, {goal: 5, said: "Viele Grüße"}],
    }));
  expect(initial?.check).toMatchObject({ achieved: [2, 3], closed: false });
  const result = await converse(spec, [proposal, { role: "assistant", content: "Ja, das passt!" },
    { role: "user", content: "Dienstag um zehn passt. Viele Grüße, Lea" }],
    spoken("Danke!"), undefined, {done: [0, 1, 2, 3], previous: []}, async () => JSON.stringify({
      achieved: [{goal: 4, said: "Dienstag um zehn passt"}, {goal: 5, said: "Viele Grüße"}],
    }));
  expect(result?.check).toMatchObject({achieved: [4, 5], closed: true});
});

test("A2 separates a dictated postcard closing from the learner’s farewell", () => {
  const plan = practicePlan("a2-a-postcard-from-the-coast", 1);
  expect(plan.scene?.written).toBe(false);
  expect(plan.goals).toHaveLength(9);
  expect(goalProgress(plan.goals, [7]).goodbyeReached).toBe(false);
  expect(goalProgress(plan.goals, [8]).goodbyeReached).toBe(true);
});

test("signed A2 messages get an answer before the final sign-off", async () => {
  const written = Object.keys(a2Scenes).filter(id => practicePlan(id, 1).scene?.written);
  expect(written).toEqual(["a2-a-letter-to-the-editor", "a2-a-breakfast-forum", "a2-a-message-from-hospital"]);
  const scenarioId = "a2-a-letter-to-the-editor";
  const plan = practicePlan(scenarioId, 1);
  const spec = buildSession({ ...curriculum, scenarioId, unitId: "a2-u04-magazine",
    now: new Date(), id: "letter", plan: { ...plan, previous: [] } })!;
  const letter: Message = { role: "user", content: "Mein Titel ist Abendbücher. Viele Grüße, Lea" };
  const signOff = { goal: 7, said: "Viele Grüße" };
  const reply = "Was machen Sie jetzt nach der Arbeit?";
  const initial = await converse(spec, [letter], spoken(reply), undefined, coaching,
    async () => JSON.stringify({ achieved: [{ goal: 3, said: "Mein Titel ist Abendbücher" }, signOff] }));
  expect(initial?.check).toMatchObject({ achieved: [3], closed: false });
  const result = await converse(spec, [letter, { role: "assistant", content: reply },
    { role: "user", content: "Mein neuer Titel ist Mein Abend. Viele Grüße, Lea" }],
    spoken("Danke für den Titel!"), undefined, { done: [0, 1, 2, 3, 4, 5], previous: [] },
    async () => JSON.stringify({ achieved: [{ goal: 6, said: "Mein neuer Titel ist Mein Abend" }, signOff] }));
  expect(result?.check).toMatchObject({ achieved: [6, 7], closed: true });
});

test("B1 treats correspondence as written and dictation to a partner as spoken", () => {
  expect(Object.keys(b1Scenes).filter(id => practicePlan(id, 1).scene?.written)).toEqual([
    "b1-someone-you-can-rely-on", "b1-a-missing-week", "b1-the-repair-that-failed",
    "b1-a-cancelled-workshop", "b1-the-wallet-came-back", "b1-rain-at-the-summer-party",
    "b1-two-events-on-one-evening",
  ]);
});

test("a signed B1 complaint gets an answer before the final sign-off", async () => {
  const scenarioId = "b1-the-repair-that-failed";
  const plan = practicePlan(scenarioId, 2);
  const spec = buildSession({ ...curriculum, scenarioId, unitId: "b1-u04-complaints",
    now: new Date(), id: "complaint", plan: { ...plan, previous: [] } })!;
  const letter: Message = { role: "user", content: "Bitte erstatten Sie mir 70 Euro. Viele Grüße, Lea" };
  const signOff = { goal: 9, said: "Viele Grüße" };
  const reply = "Wir können die Maschine kostenlos reparieren.";
  const initial = await converse(spec, [letter], spoken(reply), undefined, coaching,
    async () => JSON.stringify({ achieved: [{ goal: 3, said: "Bitte erstatten Sie mir 70 Euro" }, signOff] }));
  expect(initial).toMatchObject({ text: reply, check: { achieved: [3], closed: false } });
  const result = await converse(spec, [letter, { role: "assistant", content: reply },
    { role: "user", content: "Ich möchte nur mein Geld zurück. Viele Grüße, Lea" }],
    spoken("Wir überweisen den Betrag."), undefined, { done: [0, 1, 2, 3, 4, 5, 6, 7], previous: [] },
    async () => JSON.stringify({ achieved: [{ goal: 8, said: "Ich möchte nur mein Geld zurück" }, signOff] }));
  expect(result?.check).toMatchObject({ achieved: [8, 9], closed: true });
});

test("a saved B1 task keeps its original goals and partner approach", () => {
  const plan = { attempt: 2, goals: ["Correct the dates", "Summarise the missing week",
    "Request a new certificate", "Say goodbye"], previous: [] };
  const spec = buildSession({ ...curriculum, scenarioId: "b1-a-missing-week", unitId: "b1-u02-internship",
    now: new Date(), id: "legacy", plan })!;
  expect(spec.plan).toEqual(plan);
  expect(buildPrompt(spec)).toContain("Biete zwei konkrete Möglichkeiten an");
});
