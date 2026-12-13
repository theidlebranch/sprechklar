import { createUIMessageStream, createUIMessageStreamResponse } from "ai";
import { PartnerTurn } from "../../lib/schemas/session";
import { PracticeError } from "../errors";
import type { DraftUpdate } from "./engine";

export function turnStream(run: (update: DraftUpdate) => Promise<unknown>) {
  const stream = createUIMessageStream({
    execute: async ({ writer }) => {
      try {
        const turn = PartnerTurn.parse(await run(delta => {
          writer.write({ type: "data-draft", transient: true, data: { delta } });
        }));
        const id = String(turn.index);
        writer.write({ type: "start", messageId: id });
        writer.write({ type: "text-start", id });
        writer.write({ type: "text-delta", id, delta: turn.text });
        writer.write({ type: "text-end", id });
        writer.write({ type: "finish", finishReason: "stop" });
      } catch (error) {
        const failure = error instanceof PracticeError ? error :
          new PracticeError(500, "PRACTICE_UNAVAILABLE", "Practice is temporarily unavailable. Try again.");
        writer.write({ type: "data-failure", transient: true, data: { code: failure.code, message: failure.message } });
        writer.write({ type: "error", errorText: failure.message });
      }
    },
  });
  return createUIMessageStreamResponse({ stream, headers: { "X-Accel-Buffering": "no" } });
}
