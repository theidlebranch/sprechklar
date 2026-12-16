import { expect, test } from "vitest";
import { FeedbackAction } from "./feedback";

test("report actions require a revision and cannot supply a replacement suggestion or old transcript", () => {
  const turn = { revision: 1, turnIndex: 0 };
  for (const input of [
    { action: "deleteSession" },
    { action: "deleteTranscript", revision: -1 },
    { action: "recheck", ...turn, said: "Hallo" },
    { action: "accept", ...turn, better: "Guten Tag" },
    { action: "edit", ...turn, text: " " },
    { action: "edit", ...turn, text: "Hallo", original: "Alt" },
  ]) expect(FeedbackAction.safeParse(input).success).toBe(false);
  const edit = { action: "edit", ...turn, text: "  Grüße! " };
  expect(FeedbackAction.parse(edit)).toEqual(edit);
});
