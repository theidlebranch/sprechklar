import { expect, it } from "vitest";
import { greetingsFor } from "./greetings";

it.each([
  [0, "Noch wach?"], [4, "Noch wach?"], [5, "Guten Morgen!"],
  [11, "Mahlzeit!"], [14, "Grüß dich!"], [18, "Guten Abend!"], [22, "Noch wach?"],
] as const)("offers suitable greetings at %i local time", (hour, greeting) => {
  const choices = greetingsFor(hour);
  expect(choices).toContain(greeting);
  expect(choices).toContain("Servus!");
  expect(choices.includes("Guten Morgen!")).toBe(hour >= 5 && hour < 11);
});
