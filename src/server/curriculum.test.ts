import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { loadCurriculum } from "./curriculum";

const curriculumRoot = join(process.cwd(), "curriculum");

test("loads 24 A1 chapters and the A2 lessons in order with practice goals", async () => {
  const units = await loadCurriculum();
  const chapters = units.filter(unit => unit.level === "A1");
  expect(chapters.map(unit => unit.chapter)).toEqual(Array.from({ length: 24 }, (_, i) => i + 1));
  for (const chapter of chapters) {
    expect(chapter.scenarios.length).toBeGreaterThanOrEqual(2);
    expect(chapter.scenarios.every(s => s.task && s.register)).toBe(true);
  }
  expect(units.slice(chapters.length).map(({ id }) => id)).toEqual([
    "a2-u06-shopping",
    "a2-u07-restaurant",
    "a2-u08-doctor-appointment",
  ]);
  expect(units.every(({ title, canDo }) => title.length > 0 && canDo.length > 0)).toBe(true);
  for (const unit of units.filter(({ level }) => level === "A1" || level === "A2")) {
    for (const scenario of unit.scenarios) {
      const parts = scenario.cast?.map(member => member.part) ?? [];
      expect(parts.filter(part => part === "you"), scenario.id).toHaveLength(1);
      expect(parts.filter(part => part === "partner"), scenario.id).toHaveLength(1);
    }
  }
});

test("rejects a malformed lesson and names its file", async () => {
  const root = await mkdtemp(join(tmpdir(), "sprechklar-curriculum-"));
  try {
    await writeFile(join(root, "common-words.json"), await readFile(join(curriculumRoot, "common-words.json")));
    await mkdir(join(root, "a1"));
    await writeFile(join(root, "a1", "broken.json"), "{}");
    await expect(loadCurriculum(root)).rejects.toThrow("broken.json");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
