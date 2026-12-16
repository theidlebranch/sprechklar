import { expect, test } from "vitest";
import { insertDictation } from "./dictation";

test("an empty take leaves the draft unchanged", () => {
  expect(insertDictation("Hallo", 5, 5, "  ")).toEqual({ text: "Hallo", caret: 5 });
});

test("inserts at the caret and spaces the new words", () => {
  expect(insertDictation("Hallo danke", 5, 5, "ich heiße Nidal")).toEqual({
    text: "Hallo ich heiße Nidal danke", caret: "Hallo ich heiße Nidal".length,
  });
  expect(insertDictation("Hallo", 5, 5, "ich heiße Nidal")).toEqual({
    text: "Hallo ich heiße Nidal", caret: "Hallo ich heiße Nidal".length,
  });
  expect(insertDictation("danke", 0, 0, "Hallo")).toEqual({ text: "Hallo danke", caret: "Hallo".length });
  expect(insertDictation("Hallo ", 6, 6, "du")).toEqual({ text: "Hallo du", caret: "Hallo du".length });
});

test("a selection is replaced", () => {
  expect(insertDictation("Hallo danke", 0, 5, "Guten Tag")).toEqual({
    text: "Guten Tag danke", caret: "Guten Tag".length,
  });
});
