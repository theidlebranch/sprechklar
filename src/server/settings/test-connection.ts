import type { ModelFailureReason } from "../../lib/settings/model-failures";
import { type ModelRole, decisionMaxTokens, modelPreset, OPENROUTER_BASE_URL } from "../../lib/settings/model-options";
import { structuredSchemas } from "../conversation/structured-model";
import { modelClient, ModelRequestError } from "../conversation/model";
import { unwrapJson } from "../conversation/structured";
import { ModelTestError, PracticeError } from "../errors";
import { recordUsage } from "../metrics";

const messages: Record<ModelFailureReason, string> = {
  credential: "The API key was rejected. Paste a valid key and try again.",
  credits: "There aren’t enough credits. Check your balance and the spending limit on this key.",
  forbidden: "Access was denied. Check the key’s model permissions and spending limits.",
  model: "The provider rejected the model settings. Choose another model and try again.",
  rate_limit: "Too many requests. Wait a minute and try again.",
  timeout: "The request timed out. Try again or choose another model.",
  network: "We couldn’t reach the provider. Try again in a moment.",
  unavailable: "The provider is unavailable. Try again or choose another model.",
  empty: "The model returned an empty reply. Try again or choose another model.",
  token_limit: "The model ran out of tokens before completing the test. Try another model.",
  invalid_response: "The model returned an unexpected response. Try again or choose another model.",
};

type Connection = {
  learner: string;
  baseUrl: string;
  model: string;
  reasoning: string | null;
  key?: string;
  publicOnly: boolean;
};

export async function testConnection(connection: Connection, role: ModelRole) {
  const { learner, baseUrl, model, key, publicOnly, reasoning } = connection;
  const task = role === "conversation" ? undefined : role;
  const preset = baseUrl === OPENROUTER_BASE_URL ? modelPreset(role, model) : undefined;
  const generate = modelClient({
    onUsage: recordUsage(learner, baseUrl, model, "test"),
    baseUrl, model, key, publicOnly, reasoningEffort: reasoning ?? undefined,
    structuredTask: task, requireCompleteResponse: true,
    maxTokens: task ? decisionMaxTokens(reasoning) : undefined,
  });
  if (!generate) throw new PracticeError(400, "MODEL_NOT_CONFIGURED", "Choose a model and an approved endpoint.");

  function failure(modelReason: ModelFailureReason, providerStatus?: number) {
    return new ModelTestError({
      modelReason, modelRole: role, ...(preset && { modelId: preset.id }),
      ...(providerStatus && { providerStatus }),
    }, (role === "goals" ? "Goal check failed. " : role === "report" ? "Feedback check failed. " : "") + messages[modelReason]);
  }

  let reply: string | undefined;
  try {
    reply = (await generate(task === "report" ? [
      { role: "system", content: "Return an empty German practice report. Use null for strength and focus, and empty arrays for every list." },
      { role: "user", content: "Hallo!" },
    ] : task === "goals" ? [
      { role: "system", content: "Goal 0 is to introduce yourself. Return achieved goals with the exact quote and null better if correct." },
      { role: "user", content: "Hallo! Ich heiße Anna." },
    ] : [
      { role: "user", content: "Begrüße mich auf Deutsch mit einem kurzen, natürlichen Satz." },
    ]))?.trim();
  } catch (error) {
    throw error instanceof ModelRequestError ? failure(error.kind, error.providerStatus) : failure("unavailable");
  }
  if (!reply) throw failure("empty");
  if (task) {
    try {
      structuredSchemas[task].parse(JSON.parse(unwrapJson(reply)));
    } catch {
      throw failure("invalid_response");
    }
  }
  return key ? reply.replaceAll(key, "[redacted]") : reply;
}
