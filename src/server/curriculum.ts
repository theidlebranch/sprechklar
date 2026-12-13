import { readdir, readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { CommonWords, CurriculumUnit } from "../lib/schemas/unit";

async function readJson(file: string): Promise<unknown> {
  try {
    return JSON.parse(await readFile(/* turbopackIgnore: true */ file, "utf8"));
  } catch (error) {
    throw new Error(`${file}: unable to read curriculum JSON`, { cause: error });
  }
}

export async function readCurriculum(root = join(process.cwd(), "curriculum")) {
  const commonWordsFile = join(root, "common-words.json");
  const commonWords = CommonWords.safeParse(await readJson(commonWordsFile));
  if (!commonWords.success) {
    throw new Error(`${commonWordsFile}: ${commonWords.error.message}`);
  }
  const forms = commonWords.data.forms;
  if (new Set(forms).size !== forms.length || forms.some(
    (form) => form !== form.toLowerCase().normalize("NFC") || /\s/.test(form),
  )) {
    throw new Error(`${commonWordsFile}: forms must be distinct lowercase NFC single words`);
  }

  const paths = (await readdir(/* turbopackIgnore: true */ root, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
    .map((entry) => join(entry.parentPath, entry.name))
    .filter((path) => path !== commonWordsFile)
    .sort();
  const ids = new Set<string>();
  const units = [];
  for (const path of paths) {
    const parsed = CurriculumUnit.safeParse(await readJson(path));
    if (!parsed.success) throw new Error(`${path}: ${parsed.error.message}`);
    const unit = parsed.data;
    const level = unit.level.toLowerCase();
    if (!unit.id.startsWith(`${level}-`) || path !== join(root, level, `${unit.id}.json`)) {
      throw new Error(`${path}: filename and level folder must match ${unit.id}`);
    }
    if (ids.has(unit.id)) throw new Error(`${path}: duplicate unit ${unit.id}`);
    ids.add(unit.id);
    if (new Set(unit.scenarios.map(({ id }) => id)).size !== unit.scenarios.length) {
      throw new Error(`${basename(path)}: duplicate scenario ids`);
    }
    units.push(unit);
  }
  if (!units.length) throw new Error(`${root}: no curriculum units found`);
  return { units, commonWords: forms };
}

export async function loadCurriculum(root?: string) {
  return (await readCurriculum(root)).units;
}
