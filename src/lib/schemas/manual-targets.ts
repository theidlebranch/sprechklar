import { z } from "zod";
import { tokens } from "../essentials";

export const targetLimit = 3;
const characterLimit = 100;
const expression = z.string().trim().normalize("NFC")
  .max(characterLimit, `Use at most ${characterLimit} characters per expression.`)
  .regex(/^(?=\p{L})\p{Script=Latin}[\p{Script=Latin}\p{M} ’'.,!?…–-]*$/u, "Use German words or phrases, one per line.");

export const ManualTargets = z.array(expression)
  .max(targetLimit, `Choose up to ${targetLimit} expressions.`);

export function validSelection({ focus, manualTargets = [] }: { focus?: string; manualTargets?: string[] }) {
  const labels = focus ? [focus, ...manualTargets] : manualTargets;
  return labels.length <= targetLimit && new Set(labels.map(label => tokens(label).join(" "))).size === labels.length;
}

export const selectionError = `Choose up to ${targetLimit} different expressions, including any selected focus.`;
