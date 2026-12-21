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

test("structured learning requires a catalogue ID or a complete new label", async () => {
  const {learningEntry, memoryClassification} = await import("./structured-model");
  const item = {turnIndex: 0, said: "Guten Tag", outcome: "independent"};
  expect(learningEntry.safeParse({...item, patternId:null, category:null, pattern:null}).success).toBe(false);
  expect(learningEntry.safeParse({...item, patternId:0}).success).toBe(true);
  expect(learningEntry.safeParse({...item, category:"Communication", pattern:"Greetings"}).success).toBe(true);
  expect(memoryClassification.safeParse({assignments:[], successes:[{...item, outcome:"mistake", patternId:0}]}).success).toBe(false);
});
