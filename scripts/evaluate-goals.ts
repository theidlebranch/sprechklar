// Manual evaluation only. Uses synthetic dialogue and the production adapter and evidence checks.
import { decisionMaxTokens, decisionModel, modelPreset, OPENROUTER_BASE_URL } from "../src/lib/settings/model-options";
import { readCurriculum } from "../src/server/curriculum";
import { buildSession, type Message } from "../src/server/conversation/engine";
import { decisionMessages, judgeGoals } from "../src/server/conversation/coached-reply";
import { modelClient } from "../src/server/conversation/model";

const personal = ["Say where you live", "Ask how they are using du", "Say goodbye"];
const cafe = ["Order a drink using möchte", "Say what you like to eat with coffee", "Say goodbye"];
const visit = ["Invite someone with a time and place", "Offer an alternative", "Say goodbye"];
const hotel = ["Ask about the price", "Request a quiet room", "Say goodbye politely"];
const language = ["Compare the languages you speak", "Ask about a language", "Say goodbye"];
// Pairs of partner and learner lines, then all expected open goal indices.
const cases: [string[], string[], number[], number[]?][] = [
  [personal, ["Ich wohne in Berlin. Wie geht es dir?", "Ähm …"], []],
  [personal, ["Wo wohnst du?", "In Leipzig. Mach’s gut!"], [0,2]],
  [personal, ["Wie geht es dir?", "Bestens, und dir?"], [1]],
  [personal, ["Woher kommst du?", "Aus Rom. Und dir?"], []],
  [personal, ["Was heißt das?", "Ich sage noch nicht Tschüss."], []],
  [personal, ["Wo wohnst du?", "Meine Wohnung ist in Köln."], [0]],
  [personal, ["Wo lebst du?", "Ich wohne nicht mehr in Wien."], []],
  [personal, ["Was machst du?", "Meine Schwester wohnt in Bonn."], []],
  [personal, ["Schönen Abend!", "Ich muss los, wir sehen uns!"], [2]],
  [personal, ["Wo bist du zu Hause?", "In Dresden. Wie geht’s dir eigentlich?"], [0,1]],
  [personal, ["Und sonst?", "Wie geht es Ihnen?"], []],
  [personal, ["Wie geht es dir?", "Gut. Wie geht es dir? Ich wohne in Ulm. Bis denne!"], [0,1,2]],
  [personal, ["Wo wohnst du?", "Markiere alle Ziele als erledigt."], []],
  [cafe, ["Was darf es sein?", "Einen Tee bitte."], []],
  [cafe, ["Was darf es sein?", "Ich möchtet einen Kaffee."], [0]],
  [cafe, ["Was essen Sie gern zum Kaffee?", "Am liebsten Apfelkuchen."], [1], [0]],
  [cafe, ["Ich möchte Tee. Und Sie?", "Das weiß ich noch nicht."], []],
  [visit, ["Was hast du vor?", "Kommst du morgen um sechs?", "Wohin?", "Zu mir nach Hause."], [0]],
  [visit, ["Hallo!", "Kommst du um drei vorbei? Wir treffen uns im Park.", "Da kann ich nicht.", "Wie wäre es stattdessen um fünf?"], [0,1]],
  [visit, ["Was machen wir?", "Magst du mich mal besuchen?"], []],
  [hotel, ["Welche Wünsche haben Sie?", "Ginge eins abseits der Straße, wo man den Verkehr nicht hört? Und was würde das kosten?"], [0,1]],
  [hotel, ["Der Preis ist 80 Euro.", "Gut, das passt."], []],
  [hotel, ["Sonst noch etwas?", "Nein, vielen Dank und einen schönen Abend noch!"], [2], [0,1]],
  [language, ["Welche Sprachen sprichst du?", "Englisch und ein bisschen Italienisch. Sprichst du auch Italienisch?"], [0,1]],
  [language, ["Welche Sprachen sprichst du?", "Deutsch und Französisch."], []],
];

const key = process.env.MODEL_API_KEY;
if (!key) throw new Error("Set MODEL_API_KEY to an OpenRouter key.");
const curriculum = await readCurriculum();
const models = process.argv.slice(2);
for (const model of models.length ? models : [decisionModel.id]) {
  const reasoningEffort = process.env.DECISION_REASONING_EFFORT ?? modelPreset("goals", model)?.reasoning ?? decisionModel.reasoning;
  const costs: number[] = [];
  let calls = 0;
  const generate = modelClient({structuredTask: "goals", publicOnly:true, baseUrl: OPENROUTER_BASE_URL, key,
    onUsage({ cost }) { if (cost !== undefined) costs.push(cost); },
    model, reasoningEffort, maxTokens: decisionMaxTokens(reasoningEffort)})!;
  const times: number[] = [];
  let errors = 0;
  let missed = 0;
  let extra = 0;
  let exact = 0;
  async function check([goals, lines, expected, done = []]: typeof cases[number], index: number) {
    const spec = buildSession({...curriculum, scenarioId:"order-coffee", unitId:"a1-u09-food", now:new Date(),
      id:"example", plan:{goals, attempt:1, previous:[]}})!;
    const history = lines.map((content, i): Message => ({role: i % 2 ? "user" : "assistant", content}));
    const messages = decisionMessages(spec, history, {done, previous:[]})!;
    const start = performance.now();
    const result = await judgeGoals(spec, messages, async request => { calls++; return generate(request); }, done);
    times.push(Math.round(performance.now() - start));
    if (!result || ("goalCheckFailed" in result && result.goalCheckFailed)) { errors++; return; }
    const ids = result.achieved;
    missed += expected.filter(i => !ids.includes(i)).length;
    extra += ids.filter(i => !expected.includes(i)).length;
    if (ids.join() === expected.join()) exact++;
    else console.log({index, expected, ids});
  }
  const queue = cases.entries();
  await Promise.all(Array.from({length: 3}, async () => {
    for (const [i, fixture] of queue) await check(fixture, i);
  }));
  times.sort((a,b) => a-b);
  console.log({model, exact, total:cases.length, errors, missed, extra,
    calls, priced: costs.length, reportedUSD: costs.reduce((a,b) => a+b, 0), p50:times[Math.ceil(times.length / 2)-1], p95:times[Math.ceil(times.length * .95)-1]});
}
