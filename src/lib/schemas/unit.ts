import { z } from "zod";
import { Level, Limits } from "./common";

export const CastMember = z.object({
  name: z.string().min(1),
  role: z.string().min(1),
  /** you: the learner. partner: the person who replies. present: in the room, and silent. */
  part: z.enum(["you", "partner", "present"]),
});
export type CastMember = z.infer<typeof CastMember>;

export const Scenario = z.object({
  /** Short slug, unique inside the unit. */
  id: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string().min(1),
  /** Who the partner plays, in English, for the prompt. */
  partnerRole: z.string().min(1),
  /** Who the learner plays. */
  learnerRole: z.string().min(1),
  register: z.enum(["du", "Sie"]).optional(),
  task: z.string().min(1).optional(),
  partnerExample: z.string().min(1).optional(),
  cast: z.array(CastMember).min(2).optional(),
}).refine(scenario => {
  const cast = scenario.cast;
  if (!cast) return true;
  const count = (part: CastMember["part"]) => cast.filter(member => member.part === part).length;
  return count("you") === 1 && count("partner") === 1 && new Set(cast.map(member => member.name)).size === cast.length;
}, "A cast needs one learner, one speaking partner, and unique names.");
export type Scenario = z.infer<typeof Scenario>;

export const CurriculumUnit = z.object({
  /** `<level>-u<NN>-<slug>`, lowercase, unique across all files. */
  id: z.string().regex(/^(a1|a2|b1|b2|c1|c2)-u\d{2}-[a-z0-9-]+$/),
  level: Level,
  section: z.string().min(1).optional(),
  chapter: z.number().int().positive().optional(),
  title: z.string().min(1),
  canDo: z.string().min(1),
  /** Grammar that is in scope and may be used. */
  grammar: z.array(z.string().min(1)).min(1),
  /** Grammar that must be avoided in partner replies. */
  notYet: z.array(z.string().min(1)),
  vocabThemes: z.array(z.string().min(1)).min(1),
  scenarios: z.array(Scenario).min(1),
  limits: Limits,
  practiceForms: z.array(z.string().regex(/^[\p{L}’-]+$/u)).default([]),
  sources: z.array(z.string().min(1)),
});
export type CurriculumUnit = z.infer<typeof CurriculumUnit>;

/** Normalised word forms that are always allowed (articles, pronouns, common verbs, numbers...). */
export const CommonWords = z.object({
  language: z.literal("de"),
  note: z.string().optional(),
  forms: z.array(z.string().min(1)).min(20),
});
export type CommonWords = z.infer<typeof CommonWords>;
