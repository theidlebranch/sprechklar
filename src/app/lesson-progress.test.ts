import { expect, test } from "vitest";
import { lessonProgress } from "./lesson-progress";

test("lessons prefer unseen scenarios then the oldest latest attempt within this lesson", () => {
  const unit = { id: "lesson", scenarios: ["a","b","c"].map(id => ({
    id, title: id, partnerRole: "seller", learnerRole: "buyer",
  })) };
  const history = ["a","b","a"].map(scenario => ({unit: unit.id, scenario}));
  expect(lessonProgress(unit, [...history, {unit:"other",scenario:"c"}]).next.id).toBe("c");
  const progress = lessonProgress(unit, [{unit:unit.id,scenario:"c"}, ...history]);
  expect(progress.next.id).toBe("b");
  expect(progress.scenarios[0]?.count).toBe(2);
});
