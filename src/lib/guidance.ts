import { usage } from "./essentials";

// A short example demonstrates one achievable step in a specific task.
export const opportunities = [
  ["reception", "Guten Tag", "Guten Tag, ich bin Mia."],
  ["reception", "Wie geht es Ihnen", "Wie geht es Ihnen heute?"],
  ["reception", "Auf Wiedersehen", "Danke, auf Wiedersehen!"],
  ["language-course", "Ich heiße", "Ich heiße Mia. Und du?"],
  ["language-course", "Wie geht es dir", "Und wie geht es dir?"],
  ["directory", "Ich komme aus", "Ich komme aus Bonn."],
  ["bio", "Ich wohne in", "Ich wohne in Köln."],
  ["photo", "Das ist", "Das ist mein Bruder."],
  ["showroom", "Ich suche", "Ich suche einen Tisch."],
  ["showroom", "Wie viel kostet", "Wie viel kostet der Tisch?"],
  ["counter", "Wie sagt man", "Wie sagt man das auf Deutsch?"],
  ["counter", "Noch einmal", "Noch einmal, bitte."],
  ["counter", "Vielen Dank", "Vielen Dank für Ihre Hilfe!"],
  ["label", "Was bedeutet", "Was bedeutet Flasche?"],
  ["phone", "Ich habe eine Frage", "Ich habe eine Frage zum Drucker."],
  ["studio", "Kannst du", "Kannst du mir helfen?"],
  ["music", "Ich kann", "Ich kann Klavier spielen."],
  ["cinema", "Um wie viel Uhr", "Um wie viel Uhr treffen wir uns?"],
  ["order-coffee", "Ich möchte", "Ich möchte einen Kaffee."],
  ["wrong-drink", "Ich möchte", "Ich möchte einen Kaffee, bitte."],
  ["order-coffee", "Ich esse gern", "Ich esse gern Kuchen."],
  ["breakfast", "Ich trinke gern", "Ich trinke gern Tee."],
  ["dinner", "Ich mag", "Ich mag Reis."],
  ["station", "Haben Sie", "Haben Sie eine Fahrkarte nach Bonn?"],
  ["map", "Wo ist", "Wo ist das Hotel?"],
  ["map", "Wie komme ich", "Wie komme ich zum Hotel?"],
  ["moving", "Gibt es", "Gibt es hier einen Park?"],
  ["repair", "Können Sie", "Können Sie mir helfen?"],
  ["repair", "Kein Problem", "Kein Problem, ich habe morgen Zeit."],
  ["cover", "Kann ich", "Kann ich dir helfen?"],
  ["crossing", "Ich muss", "Ich muss bei Rot warten."],
  ["pool", "Ich finde", "Ich finde die Regel gut."],
  ["outfit", "Ich nehme", "Ich nehme die blaue Jacke."],
  ["rain", "Ich brauche", "Ich brauche einen Schirm."],
  ["birthday", "Bis bald", "Bis bald auf der Party!"],
  ["clothes-shop", "Haben Sie", "Haben Sie die Jacke in Blau?"],
  ["clothes-shop", "Ich nehme", "Ich nehme diese Jacke."],
  ["clothes-shop", "Wie viel kostet", "Wie viel kostet die Jacke?"],
  ["cafe-order", "Ich hätte gern", "Ich hätte gern einen Kaffee."],
  ["cafe-order", "Ich möchte", "Ich möchte einen Tee."],
  ["asking-for-the-bill", "Können Sie", "Können Sie mir die Rechnung bringen?"],
  ["make-appointment", "Ich brauche", "Ich brauche einen Termin."],
  ["at-the-doctor", "Ich habe eine Frage", "Ich habe eine Frage zum Medikament."],
  ["new-colleague", "Guten Morgen", "Guten Morgen, ich bin Max."],
  ["dinner", "Guten Abend", "Guten Abend, willkommen!"],
  ["pool", "Darf ich", "Darf ich hier rennen?"],
  ["counter", "Ich verstehe nicht", "Ich verstehe nicht. Noch einmal, bitte."],
  ["station", "Etwas langsamer", "Etwas langsamer, bitte."],
  ["rain", "Ich glaube", "Ich glaube, es regnet."],
  ["map", "Ich weiß nicht", "Ich weiß nicht. Wo ist das Hotel?"],
  ["phone", "Alles klar", "Alles klar, bis morgen!"],
  ["wrong-drink", "Es tut mir leid", "Es tut mir leid, ich möchte Tee."],
  ["breakfast", "Ja bitte", "Ja, bitte. Ich möchte Kaffee."],
  ["order-coffee", "Nein danke", "Nein, danke. Nur Kaffee."],
  ["cover", "Gern geschehen", "Gern geschehen!"],
] as const;

type Line = { index: number; speaker: "learner" | "partner"; text: string };
type Correction = { turnIndex: number; said: string; better: string };
type Kind = "corrected" | "echo" | "uncued";
export type Evidence = { label: string; kind: Kind };

export function expressionEvidence(dialogue: Line[], corrections: Correction[]) {
  const best = new Map<string, Kind>();
  const priority = { corrected: 0, echo: 1, uncued: 2 };
  let cue: string[] = [];
  for (const turn of dialogue) {
    const { expressions } = usage([turn.text]);
    if (turn.speaker === "partner") {
      cue = expressions;
      continue;
    }
    for (const label of expressions) {
      const changed = corrections.some(c => c.turnIndex === turn.index && turn.text.includes(c.said)
        && usage([c.said]).expressions.includes(label) && !usage([c.better]).expressions.includes(label));
      const kind = changed ? "corrected" : cue.includes(label) ? "echo" : "uncued";
      const prior = best.get(label);
      if (!prior || priority[kind] > priority[prior]) best.set(label, kind);
    }
    cue = [];
  }
  return Array.from(best, ([label, kind]) => ({ label, kind }));
}

export function familiarity(sessions: readonly { day: string; evidence?: Evidence[] }[]) {
  const history = new Map<string, { day: string; kind: Kind; uncued: number }>();
  for (const { day, evidence } of sessions) {
    for (const { label, kind } of evidence ?? []) {
      const prior = history.get(label);
      history.set(label, {
        ...(prior && prior.day >= day ? prior : { day, kind }),
        uncued: (prior?.uncued ?? 0) + Number(kind === "uncued"),
      });
    }
  }
  return history;
}
