import { expect, test } from "vitest";
import { progression } from "../../lib/learning-progress";
import { memoryBand } from "./band";

function band(...outcomes: Parameters<typeof progression>[0][number]["outcome"][]) {
  return memoryBand(progression(outcomes.map((outcome, i) => ({ sessionId: String(i), outcome }))));
}

test("classifies new observations without requiring a previous mistake", () => {
  expect(band("prompted")).toBe("Struggling");
  expect(band("independent", "prompted")).toBe("Improving");
  expect(band("independent", "independent", "independent", "independent", "independent")).toBe("Solid");
});

test("respects recurring corrections and relapses", () => {
  expect(band("mistake", "mistake", "independent")).toBe("Struggling");
  expect(band("mistake", "mistake", "independent", "independent")).toBe("Improving");
  expect(band("mistake", "mistake", "independent", "independent", "mistake")).toBe("Struggling");
});
