import { z } from "zod";
import { IsoTimestamp, Level, Limits } from "./common";

export const MistakeCategory = z.enum([
  "article-gender",
  "verb-position",
  "case",
  "word-order",
  "vocabulary",
  "pronunciation-guess",
]);
export type MistakeCategory = z.infer<typeof MistakeCategory>;

export const SessionSpec = z.object({
  sessionId: z.string().min(1),
  createdAt: IsoTimestamp,
  unit: z.string().min(1),
  scenario: z.string().min(1),
  mode: z.enum(["speaking", "writing"]),
  /** Optional target words for the selected practice. */
  targetWords: z.array(z.string().min(1)).max(10),
  /** One weak grammar point taken from the mistake log, or null. */
  weakGrammar: MistakeCategory.nullable(),
  limits: Limits,
  lesson: z.object({
    level: Level,
    title: z.string(),
    goal: z.string(),
    scenarioTitle: z.string(),
    partnerRole: z.string(),
    learnerRole: z.string(),
    register: z.enum(["du", "Sie"]).optional(),
    partnerExample: z.string().optional(),
    task: z.string().min(1).optional(),
    grammarNote: z.string().min(1).optional(),
    grammar: z.array(z.string()),
    exclusions: z.array(z.string()),
    knownWords: z.array(z.string()),
  }).optional(),
});
export type SessionSpec = z.infer<typeof SessionSpec>;

export const CheckResult = z.object({
  longestSentence: z.number().int().min(0),
  unknownWords: z.array(z.string()),
  questionCount: z.number().int().min(0).optional(),
  needsRetry: z.boolean().optional(),
  passed: z.boolean(),
  regenerations: z.number().int().min(0).max(1),
});
export type CheckResult = z.infer<typeof CheckResult>;

export const LatencyMs = z.object({
  stt: z.number().int().min(0).optional(),
  llm: z.number().int().min(0).optional(),
  tts: z.number().int().min(0).optional(),
});

const TurnBase = {
  sessionId: z.string().min(1),
  index: z.number().int().min(0),
};

export const PartnerTurn = z.object({
  ...TurnBase,
  speaker: z.literal("partner"),
  text: z.string().min(1),
  check: CheckResult,
  latencyMs: LatencyMs.optional(),
});

export const LearnerTurn = z.object({
  ...TurnBase,
  speaker: z.literal("learner"),
  /** Exactly what speech to text returned (or what was typed). Never edited. */
  rawTranscript: z.string(),
  /** The reviewed text when the learner edited a recognized transcript. */
  submittedText: z.string().optional(),
  latencyMs: LatencyMs.optional(),
});

export const Turn = z.discriminatedUnion("speaker", [PartnerTurn, LearnerTurn]);
export type Turn = z.infer<typeof Turn>;
