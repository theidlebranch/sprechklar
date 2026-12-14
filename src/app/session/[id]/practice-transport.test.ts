import { turnStream } from "../../../server/conversation/turn-stream";
import { afterEach, expect, test, vi } from "vitest";
import { readUIMessageStream } from "ai";
import { practiceTransport } from "./practice-transport";

afterEach(() => vi.unstubAllGlobals());

test("sends only the edited text, then exposes only the checked reply to AI SDK UI", async () => {
  const request = { requestId: "5fd96b20-f09e-4e16-a4cc-122a8682bf31", text: "Guten Tag.", rawTranscript: "guten tack" };
  const fetch = vi.fn().mockResolvedValue(turnStream(async () => ({
      sessionId: "session", index: 1, speaker: "partner", text: "Hallo!",
      check: { longestSentence: 1, unknownWords: [], passed: true, regenerations: 0 },
  })));
  vi.stubGlobal("fetch", fetch);

  const stream = await practiceTransport.sendMessages({
    chatId: "session", messages: [], trigger: "submit-message", messageId: undefined, abortSignal: undefined, body: request,
  });
  const messages = [];
  for await (const message of readUIMessageStream({ stream })) messages.push(message);
  expect(messages.at(-1)?.parts).toEqual([{ type: "text", text: "Hallo!", state: "done" }]);
  expect(fetch).toHaveBeenCalledWith("/api/sessions/session/turns", expect.objectContaining({ body: JSON.stringify({ requestId: request.requestId, text: request.text }) }));
});
