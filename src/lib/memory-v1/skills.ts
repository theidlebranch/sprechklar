import { z } from "zod";

export const groups = ["Verbs", "Cases and articles", "Word order and sentences", "Prepositions"] as const;
type Level = "A1" | "A2" | "B1";
type TopicId = `${Level}-${number}`;

function inGroup(group: typeof groups[number]) {
  return <Id extends string>(id: Id, title: string, search: string, ...topicIds: [TopicId, ...TopicId[]]) => {
    const level: Level = topicIds.some(t => t.startsWith("A1-")) ? "A1"
      : topicIds.some(t => t.startsWith("A2-")) ? "A2" : "B1";
    return { id, title, group, level, search: "German " + search, topicIds } as const;
  };
}

const verb = inGroup("Verbs");
const noun = inGroup("Cases and articles");
const sentence = inGroup("Word order and sentences");
const preposition = inGroup("Prepositions");

// IDs are permanent. A checklist topic can teach several decisions, so its
// presence in two rows never means that one attempt should receive both IDs.
export const skills = [
  verb("present", "Present tense endings", "present tense conjugation", "A1-01"),
  verb("modals", "Modal verbs", "modal verbs A1", "A1-12"),
  verb("separable", "Separable verbs", "separable verbs", "A1-13"),
  verb("perfekt", "Talking about the past (Perfekt)", "Perfekt haben or sein", "A1-15", "A2-07"),
  verb("polite", "Polite set phrases", "ich moechte ich haette gern", "A1-16"),
  verb("reflexive", "Reflexive verbs (sich)", "reflexive verbs sich", "A2-10"),
  verb("imperative", "Giving instructions", "imperative du ihr Sie", "A1-14"),
  verb("preterite", "Simple past (Präteritum)", "Präteritum war hatte", "A1-15", "A2-09", "B1-10"),
  verb("past-modals", "Modal verbs in the past", "modal verbs Präteritum konnte musste", "A2-08", "B1-10"),
  verb("position-verbs", "Placing and positioning", "stellen stehen legen liegen hängen", "A2-14"),
  verb("polite-subjunctive", "Polite requests and advice", "Konjunktiv II könnte sollte würde", "A2-21"),
  verb("passive", "Passive voice", "passive voice werden with modal verbs", "A2-22", "B1-13"),
  verb("past-perfect", "Earlier past events", "Plusquamperfekt hatte war", "B1-11"),
  verb("future", "Plans and predictions", "Futur I werden infinitive", "B1-12"),
  verb("unreal-present", "Imaginary situations", "Konjunktiv II wenn hätte wäre", "B1-14"),
  verb("unreal-past", "Imagining a different past", "Konjunktiv II Vergangenheit", "B1-15"),
  verb("lassen", "Using lassen", "lassen with infinitive B1", "B1-22"),

  noun("gender", "der, die, das and ein, eine", "der die das articles", "A1-05", "A1-06"),
  noun("accusative", "Accusative: the direct object", "nominative vs accusative", "A1-07"),
  noun("dative", "Dative verbs and phrases", "dative verbs helfen danken mir geht es", "A1-08"),
  noun("pronouns", "Pronouns (mich, mir, Sie)", "personal pronouns accusative dative", "A1-10", "A2-17"),
  noun("possessives", "mein, dein, unser endings", "possessive pronouns endings", "A1-11", "A2-16"),
  noun("adjectives", "Adjective endings", "adjective endings A2 B1", "A2-20", "B1-20"),
  noun("plural", "Plural nouns", "plural noun endings", "A1-05"),
  noun("name-genitive", "Possession with names", "Genitiv names s", "A1-09", "A2-18"),
  noun("basic-adjectives", "Describing things with adjectives", "predicate adjectives sein", "A1-20"),
  noun("numbers", "Numbers, prices and times", "numbers prices telling time A1", "A1-20"),
  noun("word-building", "Building nouns and adjectives", "Wortbildung compounds prefixes suffixes", "A1-21", "B1-26"),
  noun("double-objects", "Verbs with two objects", "verbs dative accusative objects geben", "A2-15"),
  noun("comparison", "Comparing things", "Komparativ Superlativ als wie", "A2-19"),
  noun("genitive", "Genitive articles", "Genitiv articles and possessives", "B1-18"),
  noun("participle-adjectives", "Participles as adjectives", "Partizip I II als Adjektiv", "B1-21"),
  noun("indefinite-pronouns", "Indefinite pronouns", "Indefinitpronomen jemand niemand irgend", "B1-23"),
  noun("n-declension", "Masculine nouns ending in -n", "n Deklination masculine nouns", "B1-27"),

  sentence("v2", "Verb in second place", "verb second position", "A1-02"),
  sentence("questions", "Asking questions", "questions W-Fragen A1", "A1-03"),
  sentence("negation", "nicht and kein", "nicht vs kein", "A1-04"),
  sentence("coordination", "Joining sentences", "conjunctions und oder aber denn", "A1-19"),
  sentence("reason-clauses", "Giving reasons", "weil denn word order", "A2-01"),
  sentence("dass-clauses", "Reporting ideas with dass", "dass clauses word order", "A2-02"),
  sentence("conditional-purpose", "Conditions and purpose", "wenn damit clauses", "A2-03"),
  sentence("connectors", "Connecting ideas", "aber deshalb trotzdem word order", "A2-04"),
  sentence("indirect-questions", "Indirect questions", "indirekte Fragen ob W-Fragen", "A2-05", "B1-06"),
  sentence("relative-clauses", "Relative clauses", "Relativsätze relative pronouns", "A2-06", "B1-16"),
  sentence("time-adverbs", "Sequencing events", "temporal adverbs zuerst dann danach", "A2-24"),
  sentence("als-wenn", "When to use als and wenn", "als vs wenn time clauses", "B1-01"),
  sentence("time-clauses", "Time clauses", "bevor nachdem während seitdem", "B1-02"),
  sentence("subordinate-clauses", "Subordinate clauses", "obwohl da falls indem Nebensätze", "B1-03"),
  sentence("paired-connectors", "Two-part connectors", "zweiteilige Konnektoren entweder oder", "B1-04"),
  sentence("je-desto", "Comparing changes with je … desto", "je desto word order", "B1-05"),
  sentence("zu-infinitive", "Infinitives with zu", "Infinitiv mit zu", "B1-07"),
  sentence("infinitive-clauses", "Purpose and alternatives", "um zu ohne zu statt zu damit", "B1-08"),
  sentence("brauchen-zu", "Expressing necessity with brauchen", "brauchen nicht zu infinitive", "B1-09"),
  sentence("pronoun-order", "Order of object pronouns", "dative accusative pronoun order", "B1-24"),
  sentence("degree-particles", "Expressing intensity", "Gradpartikeln sehr ziemlich zu", "B1-25"),

  preposition("place", "Choosing a preposition", "prepositions in an auf nach zu", "A1-18", "A2-23"),
  preposition("twoway", "in, an, zwischen: which case", "two way prepositions", "A2-13"),
  preposition("time", "Time expressions", "time prepositions am um im", "A1-17", "A2-23"),
  preposition("preposition-case", "Case after a fixed preposition", "dative accusative prepositions mit für", "A1-18", "A2-23"),
  preposition("verb-prepositions", "Verbs with prepositions", "Verben mit Präpositionen warten auf", "A2-11", "B1-17"),
  preposition("da-wo", "da- and wo- words", "Pronominaladverbien darauf worauf", "A2-12"),
  preposition("genitive-prepositions", "Prepositions with the genitive", "Genitiv wegen trotz statt", "B1-19"),
] as const;

export type Skill = typeof skills[number];
export type SkillId = Skill["id"];
export const SkillId = z.enum(skills.map(skill => skill.id));
