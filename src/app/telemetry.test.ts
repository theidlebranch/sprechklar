import { expect, test } from "vitest";
import { routeOnly } from "./telemetry";

test("Vercel events omit session IDs, practice parameters and transcript anchors", () => {
  expect(routeOnly({ type: "vital", url: "https://example.org/session/abc/report?practise=private#turn-1" }))
    .toEqual({ type: "vital", url: "https://example.org/session/[id]/report" });
  expect(routeOnly({ url: "https://example.org/?practise=private" }).url).toBe("https://example.org/");
});
