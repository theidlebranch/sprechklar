import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { loadCurriculum } from "./curriculum";

const curriculumRoot = join(process.cwd(), "curriculum");

test("each level has 24 ordered chapters with playable scenarios", async () => {
  const units = await loadCurriculum();
  for (const level of ["A1", "A2", "B1"]) {
    const chapters = units.filter(unit => unit.level === level);
    expect(chapters.map(unit => unit.chapter)).toEqual(Array.from({ length: 24 }, (_, i) => i + 1));
  }
  for (const unit of units) {
    expect(unit.section, unit.id).toBeTruthy();
    expect(unit.scenarios.length, unit.id).toBeGreaterThanOrEqual(2);
    expect(unit.scenarios.every(s => s.task && s.register), unit.id).toBe(true);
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
