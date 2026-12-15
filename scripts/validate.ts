import { grammarTopics, practiceChoices } from "../src/lib/grammar";
import { join } from "node:path";
import { loadCurriculum } from "../src/server/curriculum";

try {
  const units = await loadCurriculum(join(import.meta.dirname, "..", "curriculum"));
  const choices = practiceChoices(units);
  for (const [level, topics] of Map.groupBy(grammarTopics, topic => topic.level)) {
    const ready = topics.filter(topic => topic.practice);
    for (const topic of ready) {
      for (const id of topic.practice?.scenarios ?? []) {
        const matches = choices.filter(choice => choice.scenarioId === id);
        if (matches.length !== 1 || matches[0]?.level !== level) {
          throw new Error(`Invalid scenario for ${topic.id}: ${id}`);
        }
      }
    }
    console.log(`${level} grammar: ${ready.length}/${topics.length} topics available`);
  }
  console.log(`Curriculum OK: ${units.length} units`);
} catch (error) {
  console.error(error instanceof Error ? error.message : "Curriculum validation failed");
  process.exitCode = 1;
}
