import { freezeTargets } from "../../lib/recall";
import { createHash } from "node:crypto";
import { grammarTopic, openSituations } from "../../lib/grammar";
import { OpenSetup } from "../../lib/schemas/open-practice";
import type { CurriculumUnit } from "../../lib/schemas/unit";
import { LessonSession } from "./engine";

// Profile settings apply to open practice only. Reuse reviewed curriculum forms,
// never the free-text topic or the learner's private vocabulary exports.
const profiles = {
  A1: {
    levels: ["A1"],
    limits: { maxSentenceWords: 8, unknownWordBudget: 1 },
    grammar: ["Kurze Hauptsätze, einfache Fragen, Präsens, Modalverben und vertraute Perfektformen"],
    exclusions: ["lange Nebensätze", "Passiv", "Relativsätze"],
    forms: "alex gerne passt schön danke klar sagen sag sagst erzählen erzähl möchtest lieber zusammen machen macht machst gibt brauchen brauchst bank konto geld haare schneiden einkaufen",
    goals: ["Say something about the topic", "Ask a simple question"],
  },
  A2: {
    levels: ["A1", "A2"],
    limits: { maxSentenceWords: 10, unknownWordBudget: 2 },
    grammar: ["Einfache Sätze im Präsens und Perfekt", "kurze Begründungen mit weil, Vergleiche und höfliche Bitten"],
    exclusions: ["verschachtelte Nebensätze", "komplizierte Passivformen", "abstrakte Fachsprache"],
    forms: "deshalb trotzdem dass wenn damit obwohl zuerst danach später dann hätte hätten könnte könnten lieber vielleicht wichtig meinen meinst klingt stimmt erklären erzählst empfehlen vorschlag vorschlagen versuchen entscheiden termin vereinbaren kosten preis bezahlen karte bar überweisen abheben öffnen länge kürzer länger spitzen waschen vorlesung studieren nachbarn",
    goals: ["Share a preference or experience", "Give a reason or an example", "Ask a follow-up question"],
  },
  B1: {
    levels: ["A1", "A2", "B1"],
    limits: { maxSentenceWords: 14, unknownWordBudget: 3 },
    grammar: ["Haupt- und Nebensätze, Relativsätze, Vergangenheit und Konjunktiv II", "Meinungen begründen und Alternativen vergleichen"],
    exclusions: ["lange Satzketten", "dichter Nominalstil", "seltene Fachausdrücke"],
    forms: "außerdem allerdings einerseits andererseits deswegen sobald während nachdem bevor falls ob obwohl statt trotz wegen seitdem würde würden wäre wären eigentlich wahrscheinlich möglich möglichkeit beispiel beispiele eigene eigenen erfahrung erfahrungen meinung grund gründe vorteil nachteil alternative lösung verändern ändern anders darüber dazu davon dabei darauf daran woran worauf denken denkst findest scheint verstehe vorstellen vergleichen bedeuten bedeutet überzeugt vorschläge schwierigkeiten situation entscheidung zustimmen",
    goals: ["Explain your point of view", "Give a concrete example", "Respond to another perspective"],
  },
} as const;

export function buildOpenSession({ units, commonWords, id, now, manualTargets = [], open: input }: {
  units: CurriculumUnit[];
  commonWords: string[];
  id: string;
  now: Date;
  manualTargets?: string[];
  open: OpenSetup;
}): LessonSession | null {
  const parsed = OpenSetup.safeParse(input);
  if (!parsed.success) return null;
  const open = parsed.data;
  const { level, role, topic, grammarId, customRole, customGrammar } = open;
  const grammar = grammarTopic(grammarId);
  if (grammarId !== undefined && (grammar?.level !== level || !grammar.practice)) return null;

  const profile = profiles[level];
  const recallTargets = freezeTargets(manualTargets);
  const knownWords = new Set([
    ...commonWords,
    ...recallTargets.flatMap(t => t.forms.flatMap(form => form.split(" "))),
    ...profile.levels.flatMap(key => profiles[key].forms.split(" ")),
    ...profile.levels.flatMap(key => units.filter(unit => unit.level === key).flatMap(unit => unit.practiceForms)),
  ]);
  const identity = JSON.stringify([level, customRole ?? role, topic.normalize("NFC"), customGrammar ? { customGrammar } : grammarId]);
  const scenario = "open-" + createHash("sha256").update(identity).digest("hex");
  const goal = "Have a conversation in your own words.";
  return LessonSession.parse({
    sessionId: id,
    createdAt: now.toISOString(),
    unit: "open-" + level.toLowerCase(),
    scenario,
    open,
    grammarId,
    mode: "writing",
    plan: { attempt: 1, goals: profile.goals, previous: [] },
    targetWords: [], recallTargets,
    weakGrammar: null,
    limits: profile.limits,
    lesson: {
      level,
      title: "Open conversation",
      scenarioTitle: topic,
      partnerRole: customRole ?? role,
      learnerRole: "yourself",
      goal,
      task: profile.goals.join(". ") + ".",
      grammarNote: customGrammar ?? grammar?.practice?.rule,
      grammar: profile.grammar,
      exclusions: profile.exclusions,
      knownWords: [...knownWords],
    },
  });
}

export function buildGuidedSession(base: Omit<Parameters<typeof buildOpenSession>[0], "open">,
  input: { unitId: string; scenarioId: string; grammarId?: string; focus?: string }) {
  const match = openSituations.find(item => item.unitId === input.unitId && item.scenarioId === input.scenarioId);
  if (!match || input.focus || (input.grammarId && input.grammarId !== match.grammarId)) return null;
  const open = OpenSetup.parse({ level: match.level, topic: match.title, grammarId: input.grammarId });
  const session = buildOpenSession({ ...base, open });
  if (!session) return null;
  session.scenario = input.scenarioId;
  return session;
}
