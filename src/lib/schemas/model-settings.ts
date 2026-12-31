import { z } from "zod";

export const ModelProvider = z.enum(["openrouter", "compatible"]);
export const ModelReasoning = z.enum(["none", "minimal", "low", "medium", "high"]);
const ModelId = z.string().trim().min(1).max(200).regex(/^[!-~]+$/);
const Revision = z.uuid().nullable();
const Credential = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("keep") }),
  z.strictObject({ action: z.literal("remove") }),
  z.strictObject({ action: z.literal("replace"), key: z.string().trim().min(1).max(4096).regex(/^[!-~]+$/) }),
]);

const Draft = z.strictObject({
  provider: ModelProvider,
  model: ModelId,
  reasoning: ModelReasoning.nullable(),
  decisionModel: ModelId,
  reportModel: ModelId.optional(),
  decisionReasoning: ModelReasoning.nullable(),
  credential: Credential,
  revision: Revision,
});

export const ModelSettingsRequest = z.discriminatedUnion("action", [
  Draft.extend({ action: z.literal("save") }),
  Draft.extend({ action: z.literal("test") }),
  z.strictObject({ action: z.literal("reset"), revision: z.uuid() }),
]);

export const PublicModelSettings = z.strictObject({
  source: z.enum(["saved", "deployment", "unconfigured"]),
  provider: ModelProvider,
  model: z.string(),
  reasoning: ModelReasoning.nullable(),
  decisionModel: z.string(),
  reportModel: z.string().nullable(),
  decisionReasoning: ModelReasoning.nullable(),
  keyConfigured: z.boolean(),
  compatibleAvailable: z.boolean(),
  savingEnabled: z.boolean(),
  encryptionAvailable: z.boolean(),
  revision: Revision,
});

const ConnectionTest = z.strictObject({ reply: z.string().min(1), latencyMs: z.int().nonnegative() });

export const ModelSettingsResponse = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("saved"), settings: PublicModelSettings, test: ConnectionTest.optional() }),
  z.strictObject({ action: z.literal("reset"), settings: PublicModelSettings }),
  ConnectionTest.extend({ action: z.literal("tested") }),
]);

export type ModelSettingsRequest = z.infer<typeof ModelSettingsRequest>;
export type PublicModelSettings = z.infer<typeof PublicModelSettings>;
