import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { ENV } from "varlock/env";
import { ModelProvider, ModelReasoning } from "../../lib/schemas/model-settings";
import type { ModelSettingsRequest, PublicModelSettings } from "../../lib/schemas/model-settings";
import { OPENROUTER_BASE_URL, recommendedModel } from "../../lib/settings/model-options";
import { modelBaseUrl } from "../conversation/endpoint";
import { ModelRequestError, modelClient } from "../conversation/model";
import type { Database, Transaction } from "../db/client";
import { modelSettings } from "../db/schema";
import { PracticeError } from "../errors";
import { decryptCredential, encryptCredential, encryptionKey } from "./credentials";

type ModelSettingsRow = typeof modelSettings.$inferSelect;
type Draft = Exclude<ModelSettingsRequest, { action: "reset" }>;

function deployment() {
  const publicOnly = process.env.VERCEL === "1" || ENV.MODEL_ENDPOINT_NETWORK !== "local";
  return {
    id: ENV.MODEL_SETTINGS_ID?.trim(),
    encryption: encryptionKey(ENV.MODEL_SETTINGS_ENCRYPTION_KEY),
    baseUrl: modelBaseUrl(ENV.MODEL_BASE_URL, publicOnly),
    model: ENV.MODEL_NAME?.trim(),
    key: ENV.MODEL_API_KEY || undefined,
    reasoning: ModelReasoning.safeParse(ENV.MODEL_REASONING_EFFORT).data ?? null,
    publicOnly,
  };
}

type Deployment = ReturnType<typeof deployment>;

async function loadSaved(db: Database | Transaction, id: string | undefined) {
  if (!id) return undefined;
  const [record] = await db.select().from(modelSettings).where(eq(modelSettings.deploymentId, id));
  return record;
}

function publicSettings(defaults: Deployment, saved?: ModelSettingsRow): PublicModelSettings {
  const provider = defaults.baseUrl && defaults.baseUrl !== OPENROUTER_BASE_URL ? "compatible" : "openrouter";
  const defaultConfigured = Boolean(defaults.baseUrl && defaults.model);
  return {
    source: saved ? "saved" : defaultConfigured ? "deployment" : "unconfigured",
    provider: saved ? ModelProvider.parse(saved.provider) : provider,
    model: saved?.model ?? defaults.model ?? (provider === "openrouter" ? recommendedModel.id : ""),
    reasoning: saved ? ModelReasoning.nullable().parse(saved.reasoning)
      : defaultConfigured || provider === "compatible" ? defaults.reasoning : recommendedModel.reasoning,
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
  const defaults = deployment();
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
  options?: Pick<Parameters<typeof modelClient>[0], "seed" | "onUsage" | "maxTokens">,
) {
  const defaults = deployment();
  const saved = await loadSaved(db, defaults.id);
  if (saved && approvedEndpoint(saved.provider, defaults) !== saved.baseUrl) {
    throw new PracticeError(503, "MODEL_ENDPOINT_CHANGED", "The approved endpoint changed. Save the model configuration again in Settings.");
  }
  const key = saved ? savedKey(saved, defaults) : defaults.key;
  const baseUrl = saved?.baseUrl ?? defaults.baseUrl ?? undefined;
  const model = saved?.model ?? defaults.model;
  if (baseUrl === OPENROUTER_BASE_URL && model) requireKey("openrouter", key);
  const generate = modelClient({
    ...options, baseUrl, model, key, publicOnly: defaults.publicOnly,
    reasoningEffort: (saved ? saved.reasoning : defaults.reasoning) ?? undefined,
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

const failureMessages = {
  credential: "The provider rejected the request. Check the API key and its permissions.",
  model: "The provider rejected this configuration. Check the model ID and reasoning setting.",
  rate_limit: "The provider hit a usage limit. Check your balance or try again shortly.",
  timeout: "The provider timed out. Check the endpoint and try again.",
  unavailable: "The provider could not be reached. Check the approved endpoint and try again.",
} as const;

async function testModel(draft: Draft, defaults: Deployment, baseUrl: string, key: string | undefined) {
  const generate = modelClient({
    baseUrl, model: draft.model, key, publicOnly: defaults.publicOnly, reasoningEffort: draft.reasoning ?? undefined,
  });
  if (!generate) throw new PracticeError(400, "MODEL_NOT_CONFIGURED", "Choose a model and an approved endpoint.");
  const started = Date.now();
  let reply: string | undefined;
  try {
    reply = (await generate([
      { role: "user", content: "Begrüße mich auf Deutsch mit einem kurzen, natürlichen Satz." },
    ]))?.trim();
  } catch (error) {
    const kind = error instanceof ModelRequestError ? error.kind : "unavailable";
    throw new PracticeError(502, "MODEL_TEST_FAILED", failureMessages[kind]);
  }
  if (!reply) throw new PracticeError(502, "MODEL_TEST_EMPTY", "The provider returned no usable text. Check the model and reasoning setting.");
  // A compatible endpoint can echo input or headers. Return only the redacted sample.
  return { action: "tested", reply: key ? reply.replaceAll(key, "[redacted]") : reply, latencyMs: Date.now() - started } as const;
}

export async function changeModelSettings(db: Database, input: ModelSettingsRequest) {
  const defaults = deployment();
  const id = defaults.id;
  const saved = await loadSaved(db, id);
  if (input.revision !== (saved?.revision ?? null)) changedSettings();

  if (input.action === "test") {
    const baseUrl = approvedEndpoint(input.provider, defaults);
    const { key } = draftCredential(input, defaults, baseUrl, saved);
    requireKey(input.provider, key);
    return testModel(input, defaults, baseUrl, key);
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
  const record = {
    deploymentId: id, provider: input.provider, baseUrl, model: input.model,
    reasoning: input.reasoning, encryptedKey, useDeploymentKey, revision: randomUUID(),
  };
  const [updated] = saved
    ? await db.update(modelSettings).set(record)
      .where(and(eq(modelSettings.deploymentId, record.deploymentId), eq(modelSettings.revision, saved.revision)))
      .returning()
    : await db.insert(modelSettings).values(record).onConflictDoNothing().returning();
  if (!updated) changedSettings();
  return { action: "saved", settings: publicSettings(defaults, updated) } as const;
}
