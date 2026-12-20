import { expect, test } from "vitest";
import { usage } from "../lib/essentials";
import { library, matchForms, situations } from "./vocabulary";

test("matches normalized tokens within a sentence, keeping umlauts and ß", () => {
  const result = usage(["ICH MO\u0308CHTE einen Kaffee. Ich möchte Milch.", "Ich", "heiße Lisa", "Die Straße. Strasse."]);
  expect(result.expressions).toEqual(["Ich möchte"]);
  expect(result.words).toContain("straße");
  expect(result.words).toContain("strasse");
  expect(usage(["Ich möchte", "Ich. Brauche", "guten Tages"]).expressions).toEqual(["Ich möchte"]);
});

test("uses explicit noun plurals but never counts a shorthand ending", () => {
  expect(matchForms("die Stadt, die Städte")).toEqual(["stadt", "städte"]);
  expect(matchForms("Nachweis, -e (m.)")).toEqual(["nachweis"]);
});

test("counts conversations once per entry and links all matches newest first", () => {
  const session = { id: "1", title: "Test", day: "2026-03-01", hasReport: true,
    ...usage(["Hallo, hallo. Ich möchte einen Kaffee."]) };
  const sessions = [session, { ...session, day: "2026-03-02", id: "2" }];
  expect(library(sessions, "Essentials", []).find(item => item.label === "Ich möchte"))
    .toMatchObject({ count: 2, conversations: [{ id: "2" }, { id: "1" }] });
  expect(library(sessions, "My words", []).find(item => item.label === "hallo")?.count).toBe(2);
  const items = library(sessions, "A1", [{ id:"3", label:"der Kaffee", meaning:"coffee", topic:"Drinks", notes:"" }]);
  expect(items[0]?.count).toBe(2);
});

test("keeps same-day order across plurals, deduplicates variants and omits learner text", () => {
  const entry = { id: "n", label: "die Stadt, die Städte", topic: "", notes: "", meaning: "city" };
  const shared = { day: "2026-03-02", title: "Berlin", hasReport: true };
  const newer = { id: "2", ...shared, ...usage(["Städte"]) };
  const older = { id: "1", ...shared, ...usage(["Eine Stadt und viele Städte."]), hasReport: false };
  const [item] = library([newer, older], "A1", [entry]);
  expect(item?.conversations).toEqual([{ id: "2", ...shared }, { id: "1", ...shared, hasReport: false }]);
  expect(item?.count).toBe(2);
});

test("every Essential has one situation and an example", () => {
  const phrases = library([], "Essentials", []);
  expect(Object.values(situations).flat().sort()).toEqual(phrases.map(item => item.label).sort());
  expect(phrases.filter(item => !item.example)).toEqual([]);
});

test("personal entries preserve spelling, deduplicate and count only actual uses", () => {
  const session = { id: "1", title: "Test", day: "2026-03-01", hasReport: true,
    fallbackWords: ["die Rechnung"], ...usage(["Kaffee, Kaffee. Ich möchte Kaffee."]) };
  const saved = [{ label: "Kaffee", meaning: "coffee" }, { label: "Ich möchte", meaning: "I'd like" }];
  const items = library([session], "My words", [], saved);
  expect(items.filter(item => item.label.toLowerCase() === "kaffee")).toMatchObject([
    { label: "Kaffee", source: "Added by me", count: 1 },
  ]);
  expect(items.find(item => item.label === "Ich möchte")?.count).toBe(1);
  expect(items.find(item => item.label === "die Rechnung")).toMatchObject({ source: "English fallback", count: 0 });
  expect(library([], "My words", [], saved)).toHaveLength(2);
});
