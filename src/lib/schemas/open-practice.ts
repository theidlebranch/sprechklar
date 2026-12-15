import { z } from "zod";
import { grammarTopic } from "../grammar";

export const roles = [
  "Conversation partner", "Coworker", "Waiter", "Shop assistant", "Bank clerk",
  "Hairdresser", "Doctor", "Professor", "Neighbour",
] as const;

const suggestions = {
  "Conversation partner": "Plans for the weekend",
  Coworker: "Planning a lunch break",
  Waiter: "Ordering a meal",
  "Shop assistant": "Finding a present",
  "Bank clerk": "Opening an account",
  Hairdresser: "Booking a haircut",
  Doctor: "Arranging a visit",
  Professor: "Asking about a course",
  Neighbour: "Getting to know the neighbourhood",
};

export const OpenSetup = z.strictObject({
  level: z.enum(["A1", "A2", "B1"]),
  topic: z.string().trim().max(120).regex(/^[^\p{Cc}]*$/u).default(""),
  role: z.enum(roles).default("Conversation partner"),
  grammarId: z.string().min(1).optional(),
}).transform(setup => ({ ...setup, topic: setup.topic || suggestions[setup.role] }));
export type OpenSetup = z.infer<typeof OpenSetup>;

export const NewSetup = OpenSetup.refine(setup => {
  const topic = grammarTopic(setup.grammarId);
  return !setup.grammarId || (topic?.level === setup.level && !!topic.practice);
}, "Choose a grammar point available at this level.");

export const EditSetup = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("save"), setup: NewSetup }),
  z.strictObject({ action: z.literal("remove"), setup: OpenSetup }),
]);

export function editSetups(saved: OpenSetup[], { action, setup }: z.infer<typeof EditSetup>) {
  const rest = saved.filter(item => item.topic !== setup.topic || item.level !== setup.level
    || item.role !== setup.role || item.grammarId !== setup.grammarId);
  return action === "save" ? [setup, ...rest] : rest;
}
