import { join } from "node:path";
import { loadCurriculum } from "../src/server/curriculum";

try {
  const units = await loadCurriculum(join(import.meta.dirname, "..", "curriculum"));
  console.log(`Curriculum OK: ${units.length} units`);
} catch (error) {
  console.error(error instanceof Error ? error.message : "Curriculum validation failed");
  process.exitCode = 1;
}
