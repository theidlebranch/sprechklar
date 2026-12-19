import { expect, test } from "vitest";
import { summarize } from "./report-detail";

test("legacy and typed replies do not create zero speech or latency measurements", () => {
  const typed = { text:"Ich heiße Jo.", speakingMs:null, responseLatencyMs:null };
  expect(summarize([])).toEqual({speaking:null, latency:null, words:null});
  expect(summarize([typed])).toEqual({speaking:null, latency:null, words:3});
  expect(summarize([typed, {text:"Öl", speakingMs:1200, responseLatencyMs:0}]))
    .toEqual({speaking:1.2, latency:0, words:2});
});
