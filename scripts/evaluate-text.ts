import { OpenSetup } from "../src/lib/schemas/open-practice";
import { buildGuidedSession, buildOpenSession } from "../src/server/conversation/open";
import { practicePlan } from "../src/server/conversation/goals";
import { readCurriculum } from "../src/server/curriculum";
import { buildSession, converse } from "../src/server/conversation/engine";
import type { Message } from "../src/server/conversation/engine";
import { decisionMaxTokens } from "../src/lib/settings/model-options";
import { modelClient } from "../src/server/conversation/model";
import { usingDatabase } from "../src/server/db/client";
import { activeModel } from "../src/server/settings/model-settings";

const costs: number[] = [];
const timings: number[] = [];
let requests = 0;
process.env.APP_MODE = "local";
const options = {
  seed: 42,
  onUsage: ({ cost }: { cost?: number }) => {
    if (cost !== undefined) costs.push(cost);
  },
};

const active = process.argv.includes("--active");
const generate = active
  ? await usingDatabase((db) => activeModel(db, options))
  : modelClient({
    ...options,
    baseUrl: process.env.MODEL_BASE_URL,
    model: process.env.MODEL_NAME,
    key: process.env.MODEL_API_KEY,
    reasoningEffort: process.env.MODEL_REASONING_EFFORT,
  });
const decide = active
  ? await usingDatabase((db) => activeModel(db, { ...options, role: "decision" }))
  : modelClient({
    ...options,
    structuredTask: "goals",
    maxTokens: decisionMaxTokens(process.env.DECISION_REASONING_EFFORT || "none"),
    baseUrl: process.env.MODEL_BASE_URL,
    model: process.env.DECISION_MODEL || process.env.MODEL_NAME,
    key: process.env.MODEL_API_KEY,
    reasoningEffort: process.env.DECISION_REASONING_EFFORT || "none",
  });
if (!generate || !decide) throw new Error("Set MODEL_BASE_URL and MODEL_NAME to run the evaluation.");

const guided = process.argv.includes("--guided");
const open = process.argv.includes("--open");
const pilot = process.argv.includes("--grammar");
const grammarIds = new Map([
  ["moving", "A1-07"], ["guide", "A1-07"], ["music", "A1-12"],
  ["studio", "A1-12"], ["station", "A1-13"], ["call", "A1-13"],
]);
const fixtures: ReadonlyArray<readonly [string, string, ...string[]]> = guided ? [
  ["A2-20", "a2-20-1", "Hallo, ich suche einen blauen Pullover.", "Haben Sie ihn in Größe M?"],
  ["B1-20", "b1-20-2", "Wir haben Probleme mit der alten Heizung.", "Könnten Sie bitte jemanden schicken?"],
] : open ? [
  ["A1", "Conversation partner", "Hallo! Was machst du am Samstag?", "Ich gehe in den Park."],
  ["A2", "Waiter", "Guten Tag, kann ich draußen sitzen?", "Ich möchte einen Salat, weil ich wenig Zeit habe."],
  ["B1", "Coworker", "Wollen wir öfter von zu Hause arbeiten?", "Ich würde gern zwei Tage im Büro bleiben. Was meinst du?"],
] : pilot ? [
  ["a1-u15-city", "moving", "Hallo, ich bin neu hier.", "Gibt es hier einen Park?"],
  ["a1-u15-city", "guide", "Willkommen in Giesing!", "Es gibt einen Supermarkt."],
  ["a1-u07-hobbies", "music", "Du spielst sehr gut!", "Ich kann Gitarre spielen."],
  ["a1-u07-hobbies", "studio", "Danke!", "Kannst du mir helfen?"],
  ["a1-u10-travel", "station", "Eine Fahrkarte nach Bonn, bitte.", "Wann fährt der Zug ab?"],
  ["a1-u10-travel", "call", "Hallo, ich bin im Zug.", "Ich komme um sechs an."],
] : [
  ["a1-u01-introductions", "new-colleague", "Hallo! Ich heiße Anna.", "Ich komme aus Berlin."],
  ["a1-u01-introductions", "language-course", "Guten Tag. Ich bin Paul.", "Ich wohne in Wien."],
  ["a1-u09-food", "order-coffee", "Ich möchte einen Kaffee, bitte.", "Mit Milch, bitte.", "Ach, Moment. Heute lieber Wasser, bitte."],
  ["a1-u09-food", "wrong-drink", "Entschuldigung, das ist Tee.", "Ich möchte Kaffee."],
  ["a1-u11-routine", "typical-day", "Ich stehe um sieben auf.", "Ich arbeite am Vormittag."],
  ["a2-u06-shopping", "clothes-shop", "Ich suche einen blauen Pullover.", "Haben Sie Größe M?"],
  ["a2-u06-shopping", "too-small", "Die Hose ist zu klein.", "Haben Sie eine größere Hose?"],
  ["a2-u07-restaurant", "asking-for-the-bill", "Können wir zahlen, bitte?", "Getrennt, bitte."],
  ["a2-u07-restaurant", "wrong-item", "Entschuldigung, ich habe den Salat bestellt.", "Ja, bitte."],
  ["a2-u08-doctor-appointment", "make-appointment", "Ich brauche einen Termin.", "Am Montag kann ich kommen."],
];
const curriculum = await readCurriculum();
let passed = 0;
for (const [unitId, scenarioId, ...learnerLines] of fixtures) {
  const base = { ...curriculum, id: scenarioId, now: new Date() };
  const spec = guided ? buildGuidedSession(base, {
    unitId: "open-" + unitId.slice(0, 2).toLowerCase(), scenarioId, grammarId: unitId,
  }) : open ? buildOpenSession({ ...base, open: OpenSetup.parse({
    level: unitId, role: scenarioId, topic: unitId === "B1" ? "Working from home" : undefined,
  }) }) : buildSession({ ...base, unitId, scenarioId, grammarId: pilot ? grammarIds.get(scenarioId) : undefined });
  if (!spec) throw new Error(`Invalid fixture: ${scenarioId}`);
  if (pilot) spec.plan = { ...practicePlan(scenarioId, 1), previous: [] };
  const done = new Set<number>();
  const history: Message[] = [];
  let sessionPassed = true;
  for (const content of learnerLines) {
    history.push({ role: "user", content });
    console.log(`Learner: ${content}`);
    const started = Date.now();
    const answer = await converse(spec, history, (messages) => {
      requests++;
      return generate(messages);
    }, undefined, { done: [...done], previous: [] }, (messages) => {
      requests++;
      return decide(messages);
    });
    timings.push(Date.now() - started);
    if (!answer) {
      console.log(`[${spec.lesson.level} / ${scenarioId}] No usable reply.`);
      sessionPassed = false;
      break;
    }
    for (const goal of answer.check.achieved ?? []) done.add(goal);
    history.push({ role: "assistant", content: answer.text });
    console.log(`[${spec.lesson.level} / ${scenarioId}] ${answer.text}`, answer.check);
    sessionPassed &&= !(answer.check.needsRetry ?? !answer.check.passed);
  }
  if (sessionPassed) passed++;
}
console.log(`${passed}/${fixtures.length} sessions stayed within the automated overshoot thresholds.`);
if (passed < (pilot || open || guided ? fixtures.length : 9)) process.exitCode = 1;

const ordered = timings.toSorted((left, right) => left - right);
if (ordered.length) {
  console.log(`${requests} requests. Median turn latency ${ordered[Math.ceil(ordered.length / 2) - 1]} ms, p90 ${ordered[Math.ceil(ordered.length * 0.9) - 1]} ms.`);
}
if (costs.length) {
  console.log(`Provider-reported cost across ${costs.length}/${requests} requests is $${costs.reduce((sum, cost) => sum + cost, 0).toFixed(6)}.`);
}
