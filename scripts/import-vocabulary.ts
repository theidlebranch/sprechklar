import { execFileSync } from "node:child_process";
import { mkdirSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { deckSchema } from "../src/lib/schemas/vocabulary-deck";

const args = z.union([
  z.tuple([z.literal("A1"), z.literal("--local-a1")]),
  z.tuple([z.enum(["A1", "A2", "B1"]), z.string().endsWith(".apkg")]),
]);

try {
  const [level, file] = args.parse(process.argv.slice(2));
  const source = file === "--local-a1" ? "Local Anki · A1" : `Nicos Weg · ${level}`;
  const raw = execFileSync("python3", [join(import.meta.dirname, "anki-text.py"), file], {
    encoding: "utf8", maxBuffer: 16 * 1024 * 1024,
  });
  const deck = deckSchema.parse({ source, entries: JSON.parse(raw) });
  const dir = join(process.cwd(), "data");
  mkdirSync(dir, { recursive: true });
  const dest = join(dir, `${level}.json`);
  const temp = `${dest}.${process.pid}.tmp`;
  writeFileSync(temp, JSON.stringify(deck), { mode: 0o600, flag: "wx" });
  renameSync(temp, dest);
  console.log(`${source}: ${deck.entries.length} notes saved to data/${level}.json`);
} catch (error) {
  console.error(error instanceof Error ? error.message : "Deck import failed");
  process.exitCode = 1;
}
