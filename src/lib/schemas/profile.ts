import { PersonalWord } from "./manual-targets";
import { OpenSetup } from "./open-practice";
import { z } from "zod";
import { Level } from "./common";

export const UnitStatus = z.enum(["not_started", "in_progress", "done"]);

export const Settings = z.object({
  /** Raises the unknown-word budget a little (see session-and-prompts.md). */
  stretch: z.boolean(),
  /** Countdown per learner answer, in seconds. null = no timer. */
  timerSeconds: z.number().int().positive().nullable(),
  /** Short non-blocking hints during the conversation. Off automatically in timer mode. */
  liveHints: z.boolean(),
  feedbackLanguage: z.enum(["en", "de"]),
  stt: z.enum(["browser", "mistral"]),
  tts: z.enum(["browser", "mistral"]),
  ankiDeck: z.string().min(1),
  mistakeDeck: z.string().min(1),
});
export type Settings = z.infer<typeof Settings>;

export const WeeklyGoal = z.int().positive();
export const defaultWeeklyGoal = 2;

export const LearnerProfile = z.object({
  weeklyGoal: WeeklyGoal.optional(),
  reportMode: z.enum(["Simple", "Nerd"]).optional(),
  level: Level,
  unitProgress: z.record(z.string(), UnitStatus),
  personalWords: z.array(PersonalWord).optional(),
  savedConversations: z.array(OpenSetup).optional(),
  dismissedPractice: z.array(z.string()).optional(),
  interests: z.array(z.string()),
  settings: Settings,
});
export type LearnerProfile = z.infer<typeof LearnerProfile>;
