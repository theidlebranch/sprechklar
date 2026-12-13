import { afterEach, expect, test, vi } from "vitest";
import { OPENROUTER_BASE_URL } from "../../lib/settings/model-options";
import { isPublicAddress, modelBaseUrl } from "./endpoint";
import { modelClient } from "./model";

afterEach(() => vi.unstubAllGlobals());

test("requires HTTPS and public network addresses on hosted deployments", () => {
  expect(modelBaseUrl("http://host.docker.internal:11434/v1")).toBe("http://host.docker.internal:11434/v1");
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
