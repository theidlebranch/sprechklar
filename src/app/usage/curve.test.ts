import { expect, test } from "vitest";
import { dailyCurve } from "./curve";

test("passes through each day and keeps peaks and zero days flat at their bounds", () => {
  const points = [0, 3, 12, 0, 0].map((y,i) => ({x: i * 3, y}));
  expect(dailyCurve(points)).toBe("M0,0 C1,0 2,2 3,3 C4,4 5,12 6,12 C7,12 8,0 9,0 C10,0 11,0 12,0");
});
