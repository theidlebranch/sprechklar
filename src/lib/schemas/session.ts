import { RecallTargetSchema } from "../recall";
import { OpenSetup } from "./open-practice";
import { z } from "zod";
import { IsoTimestamp, Level, Limits } from "./common";
import { CastMember } from "./unit";

export const MistakeCategory = z.enum([
  "article-gender",
  "verb-position",
  "case",
  "word-order",
  "vocabulary",
  "pronunciation-guess",
]);
export type MistakeCategory = z.infer<typeof MistakeCategory>;

export const GrammarId = z.string().regex(/^(?:A1|A2|B1)-\d{2}$/, "Expected a grammar topic ID such as A1-07.");

export const SessionSpec = z.object({
  sessionId: z.string().min(1),
  createdAt: IsoTimestamp,
  unit: z.string().min(1),
  scenario: z.string().min(1),
  open: OpenSetup.optional(),
  followUp: z.object({ key: z.string(), sources: z.array(z.string()) }).optional(),
  grammarId: GrammarId.optional(),
  mode: z.enum(["speaking", "writing"]),
  recallTargets: z.array(RecallTargetSchema).optional(),
  /** Curated focus retained separately for existing sessions and suggestions. */
  targetWords: z.array(z.string().min(1)).max(10),
  /** One weak grammar point taken from the mistake log, or null. */
  weakGrammar: MistakeCategory.nullable(),
  limits: Limits,
  plan: z.object({
    attempt: z.int().positive(),
    goals: z.array(z.string().min(1)).min(1),
    previous: z.array(z.string()),
    // Frozen on new curated sessions. Older snapshots keep their original checklist.
    scene: z.object({
      setting: z.string().min(1),
      setup: z.string().min(1),
      written: z.boolean(),
      direction: z.string().min(1),
    }).optional(),
  }).optional(),
  lesson: z.object({
    level: Level,
    title: z.string(),
    goal: z.string(),
    scenarioTitle: z.string(),
    partnerRole: z.string(),
    learnerRole: z.string(),
    cast: z.array(CastMember).min(2).optional(),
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
  achieved: z.array(z.int().nonnegative()).optional(),
  goalSources: z.array(z.object({ goal: z.int().nonnegative(), turnIndex: z.int().nonnegative() })).optional(),
  goalCheckFailed: z.boolean().optional(),
  goalCorrections: z.array(z.object({
    goal: z.int().nonnegative(), said: z.string().min(1), better: z.string().min(1),
  })).optional(),
  closed: z.boolean().optional(),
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
  /** The exact message submitted to the conversation model. */
  text: z.string().min(1),
  latencyMs: LatencyMs.optional(),
});

export const Turn = z.discriminatedUnion("speaker", [PartnerTurn, LearnerTurn]);
export type Turn = z.infer<typeof Turn>;


// Legacy checks credited the immediately preceding submission.
export function goalSource(check: CheckResult, replyIndex: number, goal: number) {
  return check.goalSources?.find(item => item.goal === goal)?.turnIndex ?? replyIndex - 1;
}
