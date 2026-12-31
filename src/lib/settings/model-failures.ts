import { z } from "zod";
import { modelOptions } from "./model-options";

export const ModelFailureReason = z.enum([
  "credential", "credits", "forbidden", "model", "rate_limit", "timeout",
  "unavailable", "network", "empty", "token_limit", "invalid_response",
]);
export type ModelFailureReason = z.infer<typeof ModelFailureReason>;

export const ModelDiagnostics = z.object({
  modelReason: ModelFailureReason,
  modelRole: z.enum(["conversation", "goals", "report"]),
  providerStatus: z.int().min(400).max(599).optional(),
  modelId: z.enum(Object.values(modelOptions).flat().map(option => option.id)).optional(),
});
export type ModelDiagnostics = z.infer<typeof ModelDiagnostics>;
