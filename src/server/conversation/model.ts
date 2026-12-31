import type { ModelFailureReason } from "../../lib/settings/model-failures";
import { generateStructured, ProviderError, type StructuredTask } from "./structured-model";
import { fetch as publicFetch } from "undici";
import { createParser } from "eventsource-parser";
import { z } from "zod";
import { OPENROUTER_BASE_URL, replyMaxTokens } from "../../lib/settings/model-options";
import { modelBaseUrl, publicModelDispatcher } from "./endpoint";
import type { Generate } from "./engine";

const Completion = z.object({
  choices: z.array(z.object({ message: z.object({ content: z.string().nullable() }), finish_reason: z.string().nullish() })).min(1),
});
const count = z.int32().nonnegative().nullish();
const ServedModel = z.string().trim().min(1).max(200).regex(/^[a-zA-Z0-9._:/@+-]+$/);
const ModelUsage = z.object({
  cost: z.number().nonnegative().nullish().transform(value => value ?? undefined).catch(undefined),
  completion_tokens_details: z.object({ reasoning_tokens: count }).nullish().catch(undefined),
  prompt_tokens: count,
  completion_tokens: count,
  prompt_tokens_details: z.object({ cached_tokens: count }).nullish(),
  prompt_cache_hit_tokens: count,
});
export type Usage = z.infer<typeof ModelUsage>;
export type CallDetails = { attempt: number; durationMs: number; servedModel?: string };

function parseUsage(result: unknown): Usage | undefined {
  const parsed = z.object({ usage: ModelUsage.nullish() }).safeParse(result);
  if (!parsed.success) console.warn("Invalid model usage metadata.");
  return parsed.data?.usage ?? undefined;
}

export class ModelRequestError extends Error {
  constructor(public readonly kind: ModelFailureReason, public readonly providerStatus?: number) {
    super("The model provider could not complete the request.");
  }
}

function rejectStatus(status: number): never {
  const reasons: Partial<Record<number, ModelFailureReason>> = {
    400: "model", 401: "credential", 402: "credits", 403: "forbidden", 404: "model",
    408: "timeout", 422: "model", 429: "rate_limit", 504: "timeout",
  };
  throw new ModelRequestError(reasons[status] ?? "unavailable", status);
}

export function modelClient(configuration: {
  structuredTask?: StructuredTask;
  // Settings probes must finish cleanly. Practice has its own retry and salvage rules.
  requireCompleteResponse?: boolean;
  baseUrl?: string;
  model?: string;
  key?: string;
  reasoningEffort?: string;
  seed?: number;
  maxTokens?: number;
  publicOnly?: boolean;
  onUsage?: (usage: Usage, details: CallDetails) => void | Promise<void>;
}): Generate | null {
  const base = modelBaseUrl(configuration.baseUrl, configuration.publicOnly);
  if (!base || !configuration.model) return null;
  const endpoint = `${base}/chat/completions`;
  const model = configuration.model;
  const isOpenRouter = base === OPENROUTER_BASE_URL;
  const effort = configuration.reasoningEffort;
  const routing = { provider: { allow_fallbacks: false }, reasoning: effort === "none" ? { enabled: false } : effort ? { effort } : undefined };
  const providerOptions = isOpenRouter ? routing : { reasoning_effort: effort };

  const maxTokens = configuration.maxTokens ?? replyMaxTokens;
  let attempts = 0;
  return async (messages, onDelta) => {
    const attempt = ++attempts;
    const started = performance.now();
    let servedModel: string | undefined;
    function observeModel(value: unknown) {
      const parsed = ServedModel.safeParse(value);
      if (parsed.success && !(configuration.key && parsed.data.includes(configuration.key))) {
        servedModel = parsed.data;
      }
    }
    function report(usage: Usage) {
      return configuration.onUsage?.(usage, {
        attempt, servedModel, durationMs: Math.round(performance.now() - started),
      });
    }
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (configuration.key) headers.Authorization = `Bearer ${configuration.key}`;
    const signal = AbortSignal.timeout(45_000);
    if (isOpenRouter && configuration.structuredTask && !onDelta) {
      const result = await generateStructured(configuration.structuredTask, {
        messages, model, key: configuration.key, routing, signal, publicOnly: configuration.publicOnly,
        maxTokens, seed: configuration.seed,
      }).catch(() => { throw new ModelRequestError(signal.aborted ? "timeout" : "unavailable"); });
      if (result.failure) throw new ModelRequestError(signal.aborted ? "timeout" : result.failure);
      if (result.status !== undefined) rejectStatus(result.status);
      observeModel(z.object({model: z.unknown().optional()}).safeParse(result.response).data?.model);
      const usage = parseUsage(result.response);
      if (usage) await report(usage);
      if (configuration.requireCompleteResponse && result.finishReason === "length") throw new ModelRequestError("token_limit");
      return result.text;
    }
    const options = {
      method: "POST",
      headers,
      body: JSON.stringify({ model, messages, temperature: 0.3, max_tokens: maxTokens, stream: Boolean(onDelta),
        stream_options: onDelta && configuration.onUsage ? { include_usage: true } : undefined, seed: configuration.seed, ...providerOptions }),
      signal,
      redirect: "error" as const,
      cache: "no-store" as const,
      dispatcher: configuration.publicOnly ? publicModelDispatcher : undefined,
    };
    let response: Response | Awaited<ReturnType<typeof publicFetch>>;
    try {
      // Node's bundled fetch may speak an older dispatcher protocol than the
      // installed Undici agent. Keep DNS validation on the matching client.
      response = configuration.publicOnly ? await publicFetch(endpoint, options) : await fetch(endpoint, options);
    } catch {
      throw new ModelRequestError(signal.aborted ? "timeout" : "network");
    }
    if (!response.ok) {
      rejectStatus(response.status);
    }
    if (onDelta && response.headers.get("content-type")?.startsWith("text/event-stream")) {
      if (!response.body) throw new ModelRequestError("unavailable");
      try {
        let usage: Usage | undefined;
        try {
          return await readCompletion(response.body, onDelta, value => { usage = value; }, observeModel);
        } finally {
          if (usage) await report(usage);
        }
      } catch {
        throw new ModelRequestError(signal.aborted ? "timeout" : "unavailable");
      }
    }
    const result = await response.json().catch(() => null);
    if (signal.aborted) throw new ModelRequestError("timeout");
    observeModel(z.object({ model: z.unknown().optional() }).safeParse(result).data?.model);
    const usage = parseUsage(result);
    if (usage) await report(usage);
    const completion = Completion.safeParse(result);
    if (!completion.success) {
      const failure = ProviderError.safeParse(result);
      if (failure.success) rejectStatus(failure.data.error.code);
      if (configuration.requireCompleteResponse) throw new ModelRequestError("invalid_response");
      return null;
    }
    const choice = completion.data.choices[0]!;
    if (configuration.requireCompleteResponse && choice.finish_reason === "length") throw new ModelRequestError("token_limit");
    return choice.message.content;
  };
}

const StreamChunk = z.object({
  model: z.unknown().optional(),
  choices: z.array(z.object({
    delta: z.object({ content: z.string().nullish() }),
    finish_reason: z.string().nullish(),
  })),
  usage: z.unknown().optional(),
});

async function readCompletion(body: ReadableStream<Uint8Array<ArrayBuffer>> | import("node:stream/web").ReadableStream<Uint8Array>, append: (delta: string) => void,
  onUsage: (usage: Usage) => void, observeModel: (value: unknown) => void) {
  let text = "";
  let done = false;
  let finished = false;
  const parser = createParser({
    onEvent({ data }) {
      if (done) return;
      if (data === "[DONE]") {
        done = true;
        return;
      }
      const chunk = StreamChunk.parse(JSON.parse(data));
      if (chunk.model) observeModel(chunk.model);
      const usage = parseUsage(chunk);
      if (usage) onUsage(usage);
      const choice = chunk.choices[0];
      if (choice?.finish_reason === "error") throw new ModelRequestError("unavailable");
      if (choice?.finish_reason) finished = true;
      const delta = choice?.delta.content;
      if (delta) {
        text += delta;
        append(delta);
      }
    },
  });
  const reader = body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  try {
    while (!done) {
      const part = await reader.read();
      if (part.done) {
        parser.feed(decoder.decode());
        break;
      }
      parser.feed(decoder.decode(part.value, {stream: true}));
    }
    if (!done && !finished) throw new ModelRequestError("unavailable");
    return text;
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}
