import { readCurriculum } from "../src/server/curriculum";
import { buildSession, converse } from "../src/server/conversation/engine";
import type { Message } from "../src/server/conversation/engine";
import { modelClient } from "../src/server/conversation/model";
import { usingDatabase } from "../src/server/db/client";
import { activeModel } from "../src/server/settings/model-settings";

const costs: number[] = [];
const timings: number[] = [];
let requests = 0;
const options = {
  seed: 42,
  onUsage: ({ cost }: { cost?: number }) => {
    if (cost !== undefined) costs.push(cost);
  },
};

const generate = process.argv.includes("--active")
  ? await usingDatabase((db) => activeModel(db, options))
  : modelClient({
    ...options,
    baseUrl: process.env.MODEL_BASE_URL,
    model: process.env.MODEL_NAME,
    key: process.env.MODEL_API_KEY,
    reasoningEffort: process.env.MODEL_REASONING_EFFORT,
  });
if (!generate) throw new Error("Set MODEL_BASE_URL and MODEL_NAME to run the evaluation.");

const fixtures: ReadonlyArray<readonly [string, string, ...string[]]> = [
  ["a1-u01-introductions", "new-colleague", "Hallo! Ich heiße Anna.", "Ich komme aus Berlin."],
  ["a1-u01-introductions", "language-course", "Guten Tag. Ich bin Paul.", "Ich wohne in Wien."],
  ["a1-u02-cafe-order", "order-coffee", "Ich möchte einen Kaffee, bitte.", "Mit Milch, bitte.", "Ach, Moment. Heute lieber Wasser, bitte."],
  ["a1-u02-cafe-order", "wrong-drink", "Entschuldigung, das ist Tee.", "Ich möchte Kaffee."],
  ["a1-u03-daily-routine", "typical-day", "Ich stehe um sieben auf.", "Ich arbeite am Vormittag."],
  ["a2-u06-shopping", "clothes-shop", "Ich suche einen blauen Pullover.", "Haben Sie Größe M?"],
  ["a2-u06-shopping", "too-small", "Die Hose ist zu klein.", "Haben Sie eine größere Hose?"],
  ["a2-u07-restaurant", "asking-for-the-bill", "Können wir zahlen, bitte?", "Getrennt, bitte."],
  ["a2-u07-restaurant", "wrong-item", "Entschuldigung, ich habe den Salat bestellt.", "Ja, bitte."],
  ["a2-u08-doctor-appointment", "make-appointment", "Ich brauche einen Termin.", "Am Montag kann ich kommen."],
];
const curriculum = await readCurriculum();
let passed = 0;
for (const [unitId, scenarioId, ...learnerLines] of fixtures) {
  const spec = buildSession({ ...curriculum, unitId, scenarioId, id: scenarioId, now: new Date() });
  if (!spec) throw new Error(`Invalid fixture: ${scenarioId}`);
  const history: Message[] = [];
  let sessionPassed = true;
  for (const content of learnerLines) {
    history.push({ role: "user", content });
    console.log(`Learner: ${content}`);
    const started = Date.now();
    const answer = await converse(spec, history, (messages) => {
      requests++;
      return generate(messages);
    });
    timings.push(Date.now() - started);
    if (!answer) {
      console.log(`[${spec.lesson.level} / ${scenarioId}] No usable reply.`);
      sessionPassed = false;
      break;
    }
    history.push({ role: "assistant", content: answer.text });
    console.log(`[${spec.lesson.level} / ${scenarioId}] ${answer.text}`, answer.check);
    sessionPassed &&= !(answer.check.needsRetry ?? !answer.check.passed);
  }
  if (sessionPassed) passed++;
}
console.log(`${passed}/${fixtures.length} sessions stayed within the automated overshoot thresholds.`);
if (passed < 9) process.exitCode = 1;

const ordered = timings.toSorted((left, right) => left - right);
if (ordered.length) {
  console.log(`${requests} requests. Median turn latency ${ordered[Math.ceil(ordered.length / 2) - 1]} ms, p90 ${ordered[Math.ceil(ordered.length * 0.9) - 1]} ms.`);
}
if (costs.length) {
  console.log(`Provider-reported cost across ${costs.length}/${requests} requests is $${costs.reduce((sum, cost) => sum + cost, 0).toFixed(6)}.`);
}
