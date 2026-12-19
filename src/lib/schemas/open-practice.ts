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

export const setupTextLimit = 120;
const setupText = z.string().trim().normalize().max(setupTextLimit).regex(/^[^\p{Cc}]*$/u);

export const OpenSetup = z.strictObject({
  level: z.enum(["A1", "A2", "B1"]),
  topic: setupText.default(""),
  role: z.enum(roles).default("Conversation partner"),
  customRole: setupText.min(1, "Describe your conversation partner.").optional(),
  customGrammar: setupText.min(1, "Describe the grammar you want to practise.").optional(),
  grammarId: z.string().min(1).optional(),
}).refine(setup => !setup.customRole || setup.role === "Conversation partner",
  "Choose one conversation partner.").refine(setup => !setup.customGrammar || !setup.grammarId,
  "Choose one grammar focus.").transform(setup => ({ ...setup, topic: setup.topic || suggestions[setup.role] }));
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
    || item.customRole !== setup.customRole || item.customGrammar !== setup.customGrammar
    || item.role !== setup.role || item.grammarId !== setup.grammarId);
  return action === "save" ? [setup, ...rest] : rest;
}
