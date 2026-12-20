import { z } from "zod";
import { tokens } from "../essentials";

export const targetLimit = 3;
export const wordLimit = 5;
const characterLimit = 100;
const expression = z.string().trim().normalize("NFC")
  .max(characterLimit, `Use at most ${characterLimit} characters per expression.`)
  .regex(/^(?=\p{L})\p{Script=Latin}[\p{Script=Latin}\p{M} ’'.,!?…–-]*$/u, "Use German words or phrases, one per line.");

export const PersonalWord = z.strictObject({
  label: expression, meaning: z.string().trim().max(characterLimit),
});
export type PersonalWord = z.infer<typeof PersonalWord>;

export const ManualTargets = z.array(expression)
  .max(targetLimit, `Choose up to ${targetLimit} expressions.`);

export function validSelection({ focus, manualTargets = [] }: { focus?: string; manualTargets?: string[] }, limit = targetLimit) {
  const labels = focus ? [focus, ...manualTargets] : manualTargets;
  return labels.length <= limit && new Set(labels.map(label => tokens(label).join(" "))).size === labels.length;
}

export const selectionError = `Choose up to ${targetLimit} different expressions, including any selected focus.`;
