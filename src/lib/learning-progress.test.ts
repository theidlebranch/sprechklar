import { test, expect } from "vitest";
import { progression } from "./learning-progress";

test("counts separate conversations, ignores cues and prioritises mistakes", () => {
  const mistake = (sessionId: string) => ({ sessionId, outcome: "mistake" as const });
  const success = (sessionId: string) => ({ sessionId, outcome: "independent" as const });
  const history = [mistake("a"), mistake("a"), success("a"), mistake("b"), mistake("c"), success("d")];
  expect(progression(history)).toMatchObject({ affected: 3, state: "Recurring", streak: 1 });
  history.push(success("e"));
  expect(progression([...history, { sessionId: "f", outcome: "prompted" }]).state).toBe("Improving");
  history.push(success("g"), success("h"), success("i"));
  expect(progression(history).state).toBe("Consistent");
  expect(progression([...history, mistake("j")]).state).toBe("Needs attention again");
});
