import { hosted } from "../beta";
import { resolveLearnerId } from "../access";
import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { ENV } from "varlock/env";
import { ModelProvider, ModelReasoning } from "../../lib/schemas/model-settings";
import type { ModelSettingsRequest, PublicModelSettings } from "../../lib/schemas/model-settings";
import { OPENROUTER_BASE_URL, decisionMaxTokens, decisionModel, modelOptions, modelPreset, recommendedModel } from "../../lib/settings/model-options";
import { modelBaseUrl } from "../conversation/endpoint";
import { testConnection } from "./test-connection";
import { modelClient } from "../conversation/model";
import type { Database, Transaction } from "../db/client";
import { recordUsage, type Operation, type UsageContext } from "../metrics";
import { modelSettings } from "../db/schema";
import { PracticeError } from "../errors";
import { decryptCredential, encryptCredential, encryptionKey } from "./credentials";

type ModelSettingsRow = typeof modelSettings.$inferSelect;
type Draft = Exclude<ModelSettingsRequest, { action: "reset" }>;

async function deployment() {
  const id = ENV.MODEL_SETTINGS_ID?.trim();
  const privateBeta = hosted();
  const learner = await resolveLearnerId();
  const publicOnly = privateBeta || ENV.MODEL_ENDPOINT_NETWORK !== "local";
  return {
    learner,
    id: privateBeta ? JSON.stringify([id || "default", learner]) : id,
    encryption: encryptionKey(ENV.MODEL_SETTINGS_ENCRYPTION_KEY),
    baseUrl: privateBeta ? null : modelBaseUrl(ENV.MODEL_BASE_URL, publicOnly),
    model: privateBeta ? undefined : ENV.MODEL_NAME?.trim(),
    key: privateBeta ? undefined : ENV.MODEL_API_KEY || undefined,
    reasoning: ModelReasoning.safeParse(ENV.MODEL_REASONING_EFFORT).data ?? null,
    publicOnly,
  };
}

type Deployment = Awaited<ReturnType<typeof deployment>>;

async function loadSaved(db: Database | Transaction, id: string | undefined) {
  if (!id) return undefined;
  const [record] = await db.select().from(modelSettings).where(eq(modelSettings.deploymentId, id));
  return record;
}

function resolveDecision(baseUrl: string | undefined, conversationModel: string, conversationReasoning: string | null, saved?: ModelSettingsRow) {
  const openRouter = !baseUrl || baseUrl === OPENROUTER_BASE_URL;
  const model = saved?.decisionModel || ENV.DECISION_MODEL?.trim() || (openRouter ? decisionModel.id : conversationModel);
  const reasoning = ModelReasoning.nullable().parse(saved?.decisionModel
    ? saved.decisionReasoning
    : ModelReasoning.safeParse(ENV.DECISION_REASONING_EFFORT).data
      ?? (openRouter ? decisionModel.reasoning : conversationReasoning));
  return { model, reasoning };
}

function publicSettings(defaults: Deployment, saved?: ModelSettingsRow): PublicModelSettings {
  const provider = defaults.baseUrl && defaults.baseUrl !== OPENROUTER_BASE_URL ? "compatible" : "openrouter";
  const defaultConfigured = Boolean(defaults.baseUrl && defaults.model);
  const model = saved?.model ?? defaults.model ?? (provider === "openrouter" ? recommendedModel.id : "");
  const reasoning = saved ? ModelReasoning.nullable().parse(saved.reasoning)
    : defaultConfigured || provider === "compatible" ? defaults.reasoning : recommendedModel.reasoning;
  const decision = resolveDecision(saved?.baseUrl ?? defaults.baseUrl ?? undefined, model, reasoning, saved);
  return {
    source: saved ? "saved" : defaultConfigured ? "deployment" : "unconfigured",
    provider: saved ? ModelProvider.parse(saved.provider) : provider,
    model,
    reasoning,
    decisionModel: decision.model,
    reportModel: saved ? saved.reportModel : provider === "openrouter" ? modelOptions.report[0].id : null,
    decisionReasoning: decision.reasoning,
    keyConfigured: saved
      ? Boolean(saved.encryptedKey || (saved.useDeploymentKey && saved.baseUrl === defaults.baseUrl && defaults.key))
      : Boolean(defaults.baseUrl && defaults.key),
    compatibleAvailable: Boolean(defaults.baseUrl && defaults.baseUrl !== OPENROUTER_BASE_URL),
    savingEnabled: Boolean(defaults.id),
    encryptionAvailable: Boolean(defaults.encryption),
    revision: saved?.revision ?? null,
  };
}

export async function readModelSettings(db: Database) {
  const defaults = await deployment();
  return publicSettings(defaults, await loadSaved(db, defaults.id));
}

function approvedEndpoint(provider: string, defaults: Deployment) {
  if (provider === "openrouter") return OPENROUTER_BASE_URL;
  if (provider === "compatible" && defaults.baseUrl && defaults.baseUrl !== OPENROUTER_BASE_URL) return defaults.baseUrl;
  throw new PracticeError(400, "MODEL_ENDPOINT_UNAVAILABLE", "Set an approved compatible endpoint using MODEL_BASE_URL on the server.");
}

function credentialBinding(id: string, provider: string, baseUrl: string) {
  return JSON.stringify([id, provider, baseUrl]);
}

function savedKey(saved: ModelSettingsRow, defaults: Deployment) {
  if (saved.encryptedKey) {
    return decryptCredential(defaults.encryption, saved.encryptedKey, credentialBinding(saved.deploymentId, saved.provider, saved.baseUrl));
  }
  return saved.useDeploymentKey && saved.baseUrl === defaults.baseUrl ? defaults.key : undefined;
}

function requireKey(provider: string, key: string | undefined) {
  if (provider === "openrouter" && !key) {
    throw new PracticeError(400, "MODEL_KEY_REQUIRED", "Enter an OpenRouter API key in Settings.");
  }
}

export async function activeModel(
  db: Database | Transaction,
  options?: Pick<Parameters<typeof modelClient>[0], "seed" | "onUsage" | "maxTokens"> & UsageContext & { role?: "conversation" | "decision"; operation?: Operation },
) {
  const defaults = await deployment();
  const saved = await loadSaved(db, defaults.id);
  if (saved && approvedEndpoint(saved.provider, defaults) !== saved.baseUrl) {
    throw new PracticeError(503, "MODEL_ENDPOINT_CHANGED", "The approved endpoint changed. Save the model configuration again in Settings.");
  }
  const key = saved ? savedKey(saved, defaults) : defaults.key;
  const baseUrl = saved?.baseUrl ?? defaults.baseUrl ?? undefined;
  const conversationModel = saved?.model ?? defaults.model;
  const conversationReasoning = saved ? ModelReasoning.nullable().parse(saved.reasoning) : defaults.reasoning;
  const decision = options?.role === "decision";
  // Older saves and compatible deployments used the conversation model for reports.
  const reporting = options?.operation === "report" || options?.operation === "recheck";
  const report = reporting && saved?.provider === "openrouter" && saved.reportModel
    ? modelPreset("report", saved.reportModel) : undefined;
  if (reporting && saved?.reportModel && !report) {
    throw new PracticeError(400, "MODEL_PRESET_REQUIRED", "Choose an available feedback model in Settings.");
  }
  const choice = decision
    ? resolveDecision(baseUrl, conversationModel ?? "", conversationReasoning, saved)
    : { model: report?.id ?? conversationModel, reasoning: report?.reasoning ?? conversationReasoning };
  if (baseUrl === OPENROUTER_BASE_URL && choice.model) requireKey("openrouter", key);
  const generate = modelClient({
    ...options,
    structuredTask: decision ? "goals" : options?.operation === "report" ? "report" : undefined,
    onUsage: options?.onUsage ?? recordUsage(defaults.learner, baseUrl, choice.model,
      decision ? "goals" : options?.operation ?? "reply", options),
    maxTokens: options?.maxTokens ?? (decision || (report && options?.operation === "recheck")
      ? decisionMaxTokens(choice.reasoning) : undefined),
    baseUrl, model: choice.model, key, publicOnly: defaults.publicOnly,
    reasoningEffort: choice.reasoning ?? undefined,
  });
  if (!generate) throw new PracticeError(503, "MODEL_NOT_CONFIGURED", "Choose a conversation model in Settings or configure deployment defaults.");
  return generate;
}

function changedSettings(): never {
  throw new PracticeError(409, "MODEL_SETTINGS_CHANGED", "Settings changed in another window. Reload and try again.");
}

function draftCredential(draft: Draft, defaults: Deployment, baseUrl: string, saved?: ModelSettingsRow) {
  if (draft.credential.action === "replace") return { key: draft.credential.key, useDeploymentKey: false };
  if (draft.credential.action === "remove") return { key: undefined, useDeploymentKey: false };
  if (saved?.baseUrl === baseUrl && saved.provider === draft.provider) {
    return { key: savedKey(saved, defaults), useDeploymentKey: saved.useDeploymentKey };
  }
  if (defaults.baseUrl === baseUrl) return { key: defaults.key, useDeploymentKey: Boolean(defaults.key) };
  return { key: undefined, useDeploymentKey: false };
}

async function testModel(draft: Draft, defaults: Deployment, baseUrl: string, key: string | undefined) {
  const started = Date.now();
  const connection = { learner: defaults.learner, publicOnly: defaults.publicOnly, baseUrl, key };
  const reply = await testConnection({ ...connection, model: draft.model, reasoning: draft.reasoning }, "conversation");
  if (draft.provider === "openrouter") {
    const report = modelPreset("report", draft.reportModel);
    await testConnection({ ...connection, model: draft.decisionModel, reasoning: draft.decisionReasoning }, "goals");
    if (report && report.id !== draft.decisionModel) {
      await testConnection({ ...connection, model: report.id, reasoning: report.reasoning }, "report");
    }
  }
  return { reply, latencyMs: Date.now() - started };
}

export async function changeModelSettings(db: Database, input: ModelSettingsRequest) {
  const defaults = await deployment();
  const id = defaults.id;
  const saved = await loadSaved(db, id);
  if (input.revision !== (saved?.revision ?? null)) changedSettings();

  if (input.action !== "reset" && input.provider === "openrouter") {
    const conversation = modelPreset("conversation", input.model);
    const goals = modelPreset("goals", input.decisionModel);
    if (!conversation || !goals || !modelPreset("report", input.reportModel) ||
        input.reasoning !== conversation.reasoning || input.decisionReasoning !== goals.reasoning) {
      throw new PracticeError(400, "MODEL_PRESET_REQUIRED", "Choose a listed model for each task.");
    }
  }
  if (input.action === "test") {
    const baseUrl = approvedEndpoint(input.provider, defaults);
    const { key } = draftCredential(input, defaults, baseUrl, saved);
    requireKey(input.provider, key);
    return { action: "tested", ...await testModel(input, defaults, baseUrl, key) } as const;
  }
  if (!id) {
    throw new PracticeError(503, "MODEL_SETTINGS_ID_REQUIRED", "Set a unique MODEL_SETTINGS_ID on the server to save model settings.");
  }
  if (input.action === "reset") {
    const deleted = await db.delete(modelSettings)
      .where(and(eq(modelSettings.deploymentId, id), eq(modelSettings.revision, input.revision)))
      .returning({ revision: modelSettings.revision });
    if (deleted.length === 0) changedSettings();
    return { action: "reset", settings: publicSettings(defaults) } as const;
  }

  const baseUrl = approvedEndpoint(input.provider, defaults);
  const { key, useDeploymentKey } = draftCredential(input, defaults, baseUrl, saved);
  if (input.credential.action !== "remove") requireKey(input.provider, key);
  let encryptedKey: string | null = null;
  if (key && !useDeploymentKey) {
    if (!defaults.encryption) {
      throw new PracticeError(503, "MODEL_ENCRYPTION_MISSING", "Set MODEL_SETTINGS_ENCRYPTION_KEY on the server before saving an API key.");
    }
    encryptedKey = encryptCredential(defaults.encryption, key, credentialBinding(id, input.provider, baseUrl));
  }
  // Verify a replacement before writing. The revision condition below still guards concurrent saves.
  const test = input.provider === "openrouter" && input.credential.action !== "remove"
    ? await testModel(input, defaults, baseUrl, key) : undefined;
  const record = {
    deploymentId: id, provider: input.provider, baseUrl, model: input.model,
    reportModel: input.provider === "openrouter" ? input.reportModel : null,
    reasoning: input.reasoning, decisionModel: input.decisionModel, decisionReasoning: input.decisionReasoning,
    encryptedKey, useDeploymentKey, revision: randomUUID(),
  };
  const [updated] = saved
    ? await db.update(modelSettings).set(record)
      .where(and(eq(modelSettings.deploymentId, record.deploymentId), eq(modelSettings.revision, saved.revision)))
      .returning()
    : await db.insert(modelSettings).values(record).onConflictDoNothing().returning();
  if (!updated) changedSettings();
  return { action: "saved", settings: publicSettings(defaults, updated), test } as const;
}
