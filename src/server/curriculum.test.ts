import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { loadCurriculum } from "./curriculum";

const curriculumRoot = join(process.cwd(), "curriculum");

test("loads the six lessons in order with practice goals", async () => {
  const units = await loadCurriculum();
  expect(units.map(({ id }) => id)).toEqual([
    "a1-u01-introductions",
    "a1-u02-cafe-order",
    "a1-u03-daily-routine",
    "a2-u06-shopping",
    "a2-u07-restaurant",
    "a2-u08-doctor-appointment",
  ]);
  expect(units.every(({ title, canDo }) => title.length > 0 && canDo.length > 0)).toBe(true);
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
