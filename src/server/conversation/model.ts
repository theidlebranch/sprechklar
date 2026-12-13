import { createParser } from "eventsource-parser";
import { z } from "zod";
import { OPENROUTER_BASE_URL } from "../../lib/settings/model-options";
import { modelBaseUrl, publicModelDispatcher } from "./endpoint";
import type { Generate } from "./engine";

const Completion = z.object({
  choices: z.array(z.object({ message: z.object({ content: z.string().nullable() }) })).min(1),
});
const ModelUsage = z.object({ cost: z.number().nonnegative().optional() });

export class ModelRequestError extends Error {
  constructor(public readonly kind: "credential" | "model" | "rate_limit" | "timeout" | "unavailable") {
    super("The model provider could not complete the request.");
  }
}

export function modelClient(configuration: {
  baseUrl?: string;
  model?: string;
  key?: string;
  reasoningEffort?: string;
  seed?: number;
  maxTokens?: number;
  publicOnly?: boolean;
  onUsage?: (usage: { cost?: number }) => void;
}): Generate | null {
  const base = modelBaseUrl(configuration.baseUrl, configuration.publicOnly);
  if (!base || !configuration.model) return null;
  const endpoint = `${base}/chat/completions`;
  const model = configuration.model;
  const isOpenRouter = base === OPENROUTER_BASE_URL;
  const effort = configuration.reasoningEffort;
  const providerOptions = isOpenRouter
    ? { provider: { allow_fallbacks: false }, reasoning: effort === "none" ? { enabled: false } : effort ? { effort } : undefined }
    : { reasoning_effort: effort };

  return async (messages, onDelta) => {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (configuration.key) headers.Authorization = `Bearer ${configuration.key}`;
    const signal = AbortSignal.timeout(45_000);
    const options = {
      method: "POST",
      headers,
      body: JSON.stringify({ model, messages, temperature: 0.3, max_tokens: configuration.maxTokens ?? 256, stream: Boolean(onDelta), seed: configuration.seed, ...providerOptions }),
      signal,
      redirect: "error" as const,
      cache: "no-store" as const,
      dispatcher: configuration.publicOnly ? publicModelDispatcher : undefined,
    };
    let response: Response;
    try {
      response = await fetch(endpoint, options);
    } catch {
      throw new ModelRequestError(signal.aborted ? "timeout" : "unavailable");
    }
    if (!response.ok) {
      switch (response.status) {
        case 401:
        case 403:
          throw new ModelRequestError("credential");
        case 400:
        case 404:
          throw new ModelRequestError("model");
        case 402:
        case 429:
          throw new ModelRequestError("rate_limit");
        default:
          throw new ModelRequestError("unavailable");
      }
    }
    if (onDelta && response.headers.get("content-type")?.startsWith("text/event-stream")) {
      if (!response.body) throw new ModelRequestError("unavailable");
      try {
        return await readCompletion(response.body, onDelta, configuration.onUsage);
      } catch {
        throw new ModelRequestError(signal.aborted ? "timeout" : "unavailable");
      }
    }
    const result = await response.json().catch(() => null);
    if (signal.aborted) throw new ModelRequestError("timeout");
    const completion = Completion.safeParse(result);
    if (!completion.success) return null;
    if (configuration.onUsage) {
      const usage = z.object({ usage: ModelUsage }).safeParse(result);
      if (usage.success) configuration.onUsage(usage.data.usage);
    }
    return completion.data.choices[0]!.message.content;
  };
}

const StreamChunk = z.object({
  choices: z.array(z.object({
    delta: z.object({ content: z.string().nullish() }),
    finish_reason: z.string().nullish(),
  })),
  usage: ModelUsage.nullish(),
});

async function readCompletion(body: ReadableStream<Uint8Array<ArrayBuffer>>, append: (delta: string) => void,
  onUsage?: (usage: z.infer<typeof ModelUsage>) => void) {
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
      if (chunk.usage) onUsage?.(chunk.usage);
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
  const reader = body.pipeThrough(new TextDecoderStream("utf-8", { fatal: true })).getReader();
  try {
    while (!done) {
      const part = await reader.read();
      if (part.done) break;
      parser.feed(part.value);
    }
    if (!done && !finished) throw new ModelRequestError("unavailable");
    return text;
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}
