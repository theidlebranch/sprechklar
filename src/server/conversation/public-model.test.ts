import { expect, test, vi } from "vitest";
import { MockAgent } from "undici";
import { publicModelDispatcher } from "./endpoint";
import { modelClient } from "./model";

vi.mock("./endpoint", async importOriginal => {
  const { MockAgent } = await import("undici");
  const agent = new MockAgent();
  agent.disableNetConnect();
  return { ...await importOriginal<typeof import("./endpoint")>(), publicModelDispatcher: agent };
});

test("hosted JSON and streaming requests use the installed dispatcher's protocol", async () => {
  const agent = publicModelDispatcher;
  if (!(agent instanceof MockAgent)) throw new Error("Missing isolated dispatcher");
  const baseUrl = "https://example.test";
  const pool = agent.get(baseUrl);
  const route = {path: "/chat/completions", method: "POST"};
  pool.intercept(route).reply(200, {choices:[{message:{content:"Hallo!"}}]});
  pool.intercept(route).reply(200, 'data: {"choices":[{"delta":{"content":"Grüße!"}}]}\n\ndata: [DONE]\n\n',
    {headers: {"content-type": "text/event-stream"}});
  const generate = modelClient({baseUrl, model: "test", publicOnly:true})!;
  try {
    expect(await generate([])).toBe("Hallo!");
    expect(await generate([], vi.fn())).toBe("Grüße!");
    agent.assertNoPendingInterceptors();
  } finally { await agent.close(); }
});
