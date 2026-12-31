import { afterEach, expect, test, vi } from "vitest";
import { OPENROUTER_BASE_URL } from "../../lib/settings/model-options";
import { isPublicAddress, modelBaseUrl } from "./endpoint";
import { modelClient } from "./model";

afterEach(() => vi.unstubAllGlobals());

test("requires HTTPS and public network addresses on hosted deployments", () => {
  expect(modelBaseUrl("http://127.0.0.1:11434/v1")).toBe("http://127.0.0.1:11434/v1");
  for (const host of ["localhost", "127.1", "10.1.1.1", "169.254.169.254", "[::1]", "[::ffff:7f00:1]"]) {
    expect(modelBaseUrl(`https://${host}/v1`, true)).toBeNull();
  }
  expect(modelBaseUrl("http://example.test/v1", true)).toBeNull();
  expect(modelBaseUrl("https://example.test/v1/", true)).toBe("https://example.test/v1");
  expect(modelBaseUrl("https://user:pass@example.test/v1")).toBeNull();
  expect(isPublicAddress("8.8.8.8")).toBe(true);
  expect(isPublicAddress("2606:4700:4700::1111")).toBe(true);
  expect(isPublicAddress("fc00::1")).toBe(false);
});

test("disables redirects and sends one OpenRouter request with explicit reasoning and no fallback", async () => {
  const fetch = vi.fn().mockResolvedValue(Response.json({ choices: [{ message: { content: "Guten Tag!" } }] }));
  vi.stubGlobal("fetch", fetch);
  const generate = modelClient({ baseUrl: OPENROUTER_BASE_URL, model: "test-model", reasoningEffort: "none", key: "test-key" })!;
  expect(await generate([{ role: "user", content: "Hallo!" }])).toBe("Guten Tag!");
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch).toHaveBeenCalledWith(`${OPENROUTER_BASE_URL}/chat/completions`, expect.objectContaining({
    redirect: "error", headers: { "Content-Type": "application/json", Authorization: "Bearer test-key" },
    body: expect.stringContaining('"reasoning":{"enabled":false}'),
  }));
  expect(fetch.mock.calls[0]?.[1].body).toContain('"allow_fallbacks":false');
});

test("handles a rejected key, a timeout and an unusable reply without exposing provider data", async () => {
  const setTimeout = vi.spyOn(AbortSignal, "timeout").mockReturnValueOnce(AbortSignal.abort());
  const fetch = vi.fn()
    .mockRejectedValueOnce(new Error("provider details"))
    .mockResolvedValueOnce(new Response("secret in response", { status: 401 }))
    .mockResolvedValueOnce(Response.json({ choices: [{ message: { content: null } }] }));
  vi.stubGlobal("fetch", fetch);
  const generate = modelClient({ baseUrl: OPENROUTER_BASE_URL, model: "test-model" })!;
  try {
    await expect(generate([])).rejects.toMatchObject({ kind: "timeout" });
    await expect(generate([])).rejects.toMatchObject({ kind: "credential", message: "The model provider could not complete the request." });
    await expect(generate([])).resolves.toBeNull();
  } finally {
    setTimeout.mockRestore();
  }
});

test("decodes split UTF-8 and SSE frames before the provider finishes", async () => {
  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
  const writer = writable.getWriter();
  const fetch = vi.fn().mockResolvedValue(new Response(readable, { headers: { "Content-Type": "text/event-stream" } }));
  vi.stubGlobal("fetch", fetch);
  const generate = modelClient({ model: "test", baseUrl: "https://example.test/v1" })!;
  const append = vi.fn();
  const result = generate([], append);
  const frame = new TextEncoder().encode('data: {"choices":[{"delta":{"content":"Grüße"}}]}\r\n\r\n');
  for (const byte of frame) await writer.write(Uint8Array.of(byte));
  await vi.waitFor(() => expect(append).toHaveBeenCalledWith("Grüße"));
  await writer.write(new TextEncoder().encode('data: {"choices":[{"delta":{"content":"!"}}]}\n\ndata: [DONE]\n\n'));
  expect(await result).toBe("Grüße!");
  expect(fetch.mock.calls[0]?.[1].body).toContain('"stream":true');
});

test.each(["data: invalid\n\n", 'data: {"choices":[{"delta":{"content":"unfinished"}}]}\n\n'])(
  "discards malformed or incomplete streams", async data => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(data, { headers: { "Content-Type": "text/event-stream" } })));
    const generate = modelClient({ model: "test", baseUrl: "https://example.test/v1" })!;
    await expect(generate([], vi.fn())).rejects.toMatchObject({ kind: "unavailable" });
  },
);

test("accepts a complete JSON response to a stream request without another call", async () => {
  const fetch = vi.fn().mockResolvedValue(Response.json({ choices: [{ message: { content: "Hallo!" } }] }));
  vi.stubGlobal("fetch", fetch);
  const generate = modelClient({ model: "test", baseUrl: "https://example.test/v1" })!;
  expect(await generate([], vi.fn())).toBe("Hallo!");
  expect(fetch).toHaveBeenCalledTimes(1);
});

test("requests streamed usage and reports the final cumulative counts once", async () => {
  const usage = { prompt_tokens: 120, completion_tokens: 7, prompt_tokens_details: { cached_tokens: 80 } };
  const events = [
    { model: "actual/model", choices: [{ delta: { content: "Hallo" } }], usage: { prompt_tokens: 120 } },
    { choices: [], usage },
  ].map(event => "data: " + JSON.stringify(event) + "\n\n").join("");
  const fetch = vi.fn().mockResolvedValue(new Response(events + "data: [DONE]\n\n", {
    headers: { "content-type": "text/event-stream" },
  }));
  vi.stubGlobal("fetch", fetch);
  const onUsage = vi.fn();
  const generate = modelClient({ baseUrl: OPENROUTER_BASE_URL, model: "test-model", onUsage })!;
  expect(await generate([], vi.fn())).toBe("Hallo");
  expect(fetch.mock.calls[0]?.[1].body).toContain('"include_usage":true');
  expect(onUsage).toHaveBeenCalledTimes(1);
  expect(onUsage).toHaveBeenCalledWith(usage, {
    attempt: 1, durationMs: expect.any(Number), servedModel: "actual/model",
  });
});

test("records usage even for unusable content and keeps replies with malformed metadata", async () => {
  const usage = { prompt_tokens: 12, completion_tokens: 1, prompt_cache_hit_tokens: 2 };
  const response = (content: string | null, metadata: unknown) =>
    Response.json({ choices: [{ message: { content } }], usage: metadata });
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(response(null, usage))
    .mockResolvedValueOnce(response("Hallo", { prompt_tokens: -1 })));
  const onUsage = vi.fn();
  const generate = modelClient({ baseUrl: OPENROUTER_BASE_URL, model: "test-model", onUsage })!;
  expect(await generate([])).toBeNull();
  expect(await generate([])).toBe("Hallo");
  expect(onUsage).toHaveBeenCalledTimes(1);
  expect(onUsage).toHaveBeenCalledWith(usage, expect.objectContaining({ attempt: 1 }));
});

test("times each attempt and keeps reasoning, reported price and safe served model identifiers", async () => {
  const usage = { prompt_tokens: 41, completion_tokens: 19, cost: 0.0000023,
    completion_tokens_details: { reasoning_tokens: 12 } };
  const reply = (model: string) => Response.json({ model, usage, choices: [{ message: { content: "Hallo" } }] });
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(reply("echo-secret")).mockResolvedValueOnce(reply("actual/model")));
  const onUsage = vi.fn();
  const generate = modelClient({ model: "requested", key: "secret", baseUrl: OPENROUTER_BASE_URL, onUsage })!;
  await generate([]);
  await generate([]);
  expect(onUsage.mock.calls).toEqual([
    [usage, { attempt: 1, durationMs: expect.any(Number), servedModel: undefined }],
    [usage, { attempt: 2, durationMs: expect.any(Number), servedModel: "actual/model" }],
  ]);
  expect(Number.isInteger(onUsage.mock.calls[1]?.[1].durationMs)).toBe(true);
});

test("uses constrained SDK output for OpenRouter checks and retains actual usage", async () => {
  const usage = {prompt_tokens: 80, completion_tokens: 12, prompt_tokens_details: {cached_tokens: 40}};
  const content = JSON.stringify({achieved: [{goal: 2, said: "Mach’s gut!", better: null}]});
  const fetch = vi.fn().mockResolvedValue(Response.json({
    model: "actual/model", choices: [{message: {role:"assistant", content}, finish_reason:"stop"}], usage,
  }));
  vi.stubGlobal("fetch", fetch);
  const onUsage = vi.fn();
  const generate = modelClient({model:"test", baseUrl:OPENROUTER_BASE_URL, key:"fake", structuredTask:"goals",
    reasoningEffort:"none", onUsage})!;
  expect(await generate([{role:"system",content:"Judge goals"}, {role:"user", content:"Mach’s gut!"}])).toBe(content);
  expect(fetch).toHaveBeenCalledOnce();
  const request = fetch.mock.calls[0]![1];
  expect(request.redirect).toBe("error");
  expect(request.body).toContain('"type":"json_schema"');
  expect(request.body).toContain('"allow_fallbacks":false');
  expect(request.body).toContain('"reasoning":{"enabled":false}');
  expect(onUsage).toHaveBeenCalledWith(usage, expect.objectContaining({attempt:1, servedModel:"actual/model"}));
});

test("the SDK does not retry transport errors or expose provider messages", async () => {
  const fetch = vi.fn().mockResolvedValue(Response.json({error: {message:"private"}}, {status:429}));
  vi.stubGlobal("fetch", fetch);
  const generate = modelClient({model:"test", baseUrl:OPENROUTER_BASE_URL, structuredTask:"report"})!;
  await expect(generate([{role:"user",content:"Hallo"}])).rejects.toMatchObject({kind:"rate_limit"});
  expect(fetch).toHaveBeenCalledOnce();
});

test("reasoning-enabled decisions reserve space for both reasoning and structured output", async () => {
  const {decisionMaxTokens} = await import("../../lib/settings/model-options");
  expect(decisionMaxTokens("minimal")).toBeGreaterThan(decisionMaxTokens("none"));
  expect(decisionMaxTokens(null)).toBe(decisionMaxTokens("minimal"));
});

test.each([undefined, "goals"] as const)("uses a numeric provider error inside HTTP 200 for %s without exposing its body", async structuredTask => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ error: { code: 402, message: "private" } })));
  const generate = modelClient({ model: "test", baseUrl: OPENROUTER_BASE_URL, structuredTask })!;
  await expect(generate([{role:"user", content:"Hallo"}])).rejects.toMatchObject({
    kind: "credits", providerStatus: 402, message: "The model provider could not complete the request.",
  });
});

test("conversation presets disable reasoning and use the short reply budget", async () => {
  const { modelOptions, replyMaxTokens } = await import("../../lib/settings/model-options");
  const fetch = vi.fn().mockImplementation(() => Response.json({ choices: [{ message: { content: "Hallo!" } }] }));
  vi.stubGlobal("fetch", fetch);
  for (const preset of modelOptions.conversation) {
    await modelClient({ model: preset.id, baseUrl: OPENROUTER_BASE_URL, reasoningEffort: preset.reasoning })!([]);
    expect(JSON.parse(fetch.mock.calls.at(-1)?.[1].body)).toMatchObject({
      max_tokens: replyMaxTokens, reasoning: { enabled: false },
    });
  }
});
