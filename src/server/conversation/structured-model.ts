import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { APICallError, generateText, NoObjectGeneratedError, Output } from "ai";
import { fetch as publicFetch } from "undici";
import { z } from "zod";
import { OPENROUTER_BASE_URL } from "../../lib/settings/model-options";
import { publicModelDispatcher } from "./endpoint";
import { Classification, Success } from "./memory-report";
import type { Message } from "./engine";

export const ProviderError = z.object({ error: z.object({ code: z.int().min(400).max(599) }) });

const quote = z.object({ turnIndex: z.int().nonnegative(), said: z.string() });
const finding = quote.extend({ explanation: z.string() });
const point = quote.extend({ id: z.string() });
const commonReport = {
  strength: finding.nullable(), focus: finding.nullable(),
  englishFallbackTurns: z.array(z.int().nonnegative()),
  abilities: z.array(point),
  grammar: z.array(point.extend({outcome: z.enum(["corrected", "independent", "prompted"])})),
};
export const structuredSchemas = {
  report: z.object({
    ...commonReport,
    mistakes: z.array(finding.extend({ better: z.string(), writingOnly: z.boolean(), memory: Classification })),
    observations: z.array(Success),
  }),
  goals: z.object({ achieved: z.array(z.object({
    goal: z.int().nonnegative(), said: z.string(), better: z.string().nullable(),
  })) }),
};

export type StructuredTask = keyof typeof structuredSchemas;

export async function generateStructured(task: StructuredTask, options: {
  model: string; key?: string; publicOnly?: boolean; messages: Message[];
  maxTokens: number; seed?: number; signal: AbortSignal;
  routing: { provider: {allow_fallbacks: boolean}; reasoning?: {enabled: boolean} | {effort: string} };
}) {
  const provider = createOpenAICompatible({
    name: "openrouter", baseURL: OPENROUTER_BASE_URL, apiKey: options.key,
    supportsStructuredOutputs: true,
    transformRequestBody: body => ({ ...body, ...options.routing }),
    fetch: async (url, init) => {
      // Only JSON POSTs to the configured provider are allowed through this adapter.
      if (String(url) !== OPENROUTER_BASE_URL + "/chat/completions" || typeof init?.body !== "string")
        throw new Error("Unexpected structured model request");
      const request = { method: "POST", body: init.body, signal: options.signal,
        headers: Object.fromEntries(new Headers(init.headers)), redirect: "error", cache: "no-store" } as const;
      if (!options.publicOnly) return fetch(url, request);
      const response = await publicFetch(String(url), {...request, dispatcher: publicModelDispatcher});
      return new Response(await response.arrayBuffer(), {
        status: response.status, headers: Object.fromEntries(response.headers),
      });
    },
  });
  try {
    const result = await generateText({
      model: provider.chatModel(options.model),
      system: options.messages.filter(m => m.role === "system").map(m => m.content).join("\n"),
      messages: options.messages.filter(m => m.role !== "system"),
      temperature: 0.3, maxOutputTokens: options.maxTokens, seed: options.seed,
      abortSignal: options.signal, maxRetries: 0,
      output: Output.object<z.infer<typeof structuredSchemas[StructuredTask]>>({name: task, schema: structuredSchemas[task]}),
    });
    // The SDK's output getter throws for a length stop, even with usable metadata.
    const text = result.finishReason === "length" ? result.text : JSON.stringify(result.output);
    return { text, response: result.response.body, finishReason: result.finishReason };
  } catch (error) {
    // The existing validators can salvage valid observations from a partial report.
    // They alone own the single decision retry and never re-run report generation.
    if (NoObjectGeneratedError.isInstance(error)) return {
      text: error.text ?? null, finishReason: error.finishReason,
      response: { model: error.response?.modelId, usage: error.usage?.raw },
    };
    if (APICallError.isInstance(error)) {
      if (error.statusCode === undefined) return { failure: "network" as const };
      if (error.statusCode >= 400) return { status: error.statusCode };
      // A provider can return an error envelope after sending HTTP 200.
      try {
        const failure = ProviderError.safeParse(JSON.parse(error.responseBody ?? ""));
        if (failure.success) return { status: failure.data.error.code };
      } catch {
        // The provider body is untrusted and must never reach diagnostics.
      }
      return { failure: "invalid_response" as const };
    }
    throw error;
  }
}
