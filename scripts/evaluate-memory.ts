import { mkdir, readFile, writeFile } from "node:fs/promises";
import { OPENROUTER_BASE_URL, recommendedModel } from "../src/lib/settings/model-options";
import { Feedback } from "../src/lib/schemas/feedback";
import { readCurriculum } from "../src/server/curriculum";
import { buildSession } from "../src/server/conversation/engine";
import { modelClient, ModelRequestError } from "../src/server/conversation/model";
import { generateMemoryReport } from "../src/server/conversation/memory-report";
import { REPORT_OUTPUT_TOKENS } from "../src/server/conversation/report";
import { compare, latency, pairConversations, summarize } from "./memory-benchmark";

const concurrency = 3;

async function evaluate() {
  const [, , transcriptPath, goldenPath, mode, ...flags] = process.argv;
  if (!transcriptPath || !goldenPath || (mode !== "--run" && mode !== "--dry-run") ||
      flags.some(flag => flag !== "--private-audit" && !/^--blocks=[1-9]\d*(?:,[1-9]\d*)*$/.test(flag))) {
    throw new Error("Usage: evaluate-memory <transcript.txt> <golden.json> --dry-run|--run [--private-audit] [--blocks=1,2]");
  }
  const { counts, cases } = pairConversations(await readFile(transcriptPath, "utf8"), JSON.parse(await readFile(goldenPath, "utf8")));
  const curriculum = await readCurriculum();
  const subset = flags.find(f => f.startsWith("--blocks="))?.slice("--blocks=".length).split(",").map(Number);
  const selected = subset ? cases.filter(c => subset.includes(c.conversation.block)) : cases;
  if (subset && subset.length !== selected.length) throw new Error("Usage: evaluate-memory requires unique labelled block numbers");
  const inputs = selected.map(({ conversation, labels }) => {
    const { scenarioId, date, turns, block } = conversation;
    const units = curriculum.units.filter(u => u.scenarios.some(s => s.id === scenarioId));
    if (units.length !== 1) throw new Error(`Missing or ambiguous scenario at block ${block}`);
    const spec = buildSession({ ...curriculum, scenarioId, unitId: units[0]!.id, id: "benchmark", now: new Date(date) });
    if (!spec) throw new Error(`Invalid session at block ${block}`);
    return { spec, turns, labels, block };
  });
  const model = process.env.MEMORY_BENCHMARK_MODEL || recommendedModel.id;
  const reasoning = recommendedModel.reasoning;
  console.log({ model, ...counts, selected: inputs.length });
  if (mode === "--dry-run") return;
  const key = process.env.MODEL_API_KEY;
  if (!key) throw new Error("Missing MODEL_API_KEY");
  // Only an explicit local run can write evidence. Never print it to the console.
  const audit = flags.includes("--private-audit") ? "data/memory-audit-" + Date.now() : undefined;
  if (audit) {
    await mkdir(audit, { mode: 0o700 });
    console.log({ audit });
  }
  const elapsed: number[] = [];
  const costs: number[] = [];
  const served = new Set<string>();
  const generate = modelClient({
    structuredTask: "report", publicOnly: true, baseUrl: OPENROUTER_BASE_URL, key,
    model, reasoningEffort: reasoning, maxTokens: REPORT_OUTPUT_TOKENS,
    onUsage(usage, details) {
      if (usage.cost !== undefined) costs.push(usage.cost);
      if (details.servedModel) served.add(details.servedModel);
    },
  });
  if (!generate) throw new Error("Invalid model configuration");

  const strict: ReturnType<typeof compare>[] = [];
  const contained: ReturnType<typeof compare>[] = [];
  const failures: { block: number; reason: string; labels: number }[] = [];
  const issues: Record<string, number> = {};
  let words = 0;
  let incomplete = 0;
  const run = async ({ spec, turns, labels, block }: typeof inputs[number]) => {
    try {
      const start = performance.now();
      const result = await generateMemoryReport(generate, spec, turns, Feedback.parse({}));
      const ms = Math.round(performance.now() - start);
      if (!result) {
        failures.push({ block, reason: "invalid report", labels: labels.length });
        return;
      }
      if (audit) {
        const { observations, words, issues } = result;
        await writeFile(audit + "/" + block + ".json", JSON.stringify({ block, ms, observations, words, issues }, null, 2),
          { mode: 0o600, flag: "wx" });
      }
      elapsed.push(ms);
      strict.push(compare(labels, result.observations, false));
      contained.push(compare(labels, result.observations, true));
      words += result.words.length;
      if (result.analysis.memoryIncomplete) incomplete++;
      for (const [k,v] of Object.entries(result.issues)) issues[k] = (issues[k] ?? 0) + v;
    } catch (error) {
      failures.push({ block, reason: error instanceof ModelRequestError ? error.kind : "processing", labels: labels.length });
    }
  };

  // Check that the selected model accepts the schema before submitting the rest.
  await run(inputs[0]!);
  if (!failures.some(f => ["credential", "model", "rate_limit", "unavailable"].includes(f.reason))) {
    for (let i = 1; i < inputs.length; i += concurrency) {
      await Promise.all(inputs.slice(i, i + concurrency).map(run));
      console.log({ completed: strict.length, failed: failures.length });
    }
  }
  const summary = JSON.stringify({ model, ...counts, subset, latencyMs: latency(elapsed), served: [...served], completed: strict.length, failures,
    skipped: inputs.length - strict.length - failures.length, incomplete, words, issues,
    responsesWithCost: costs.length, reportedUSD: costs.reduce((a,b) => a+b, 0),
    strict: summarize(strict), contained: summarize(contained) }, null, 2);
  if (audit) await writeFile(audit + "/summary.json", summary, { mode: 0o600, flag: "wx" });
  console.log(summary);
  if (failures.length) process.exitCode = 1;
}

// Do not print raw validation errors, provider bodies, or learner messages.
evaluate().catch(error => {
  const safe = /^(Usage: evaluate-memory|Missing MODEL_API_KEY|Invalid model configuration|Invalid transcript block|Unresolved or ambiguous conversation matches|Missing or ambiguous scenario at block|Invalid session at block)/;
  console.error(error instanceof Error && safe.test(error.message) ? error.message :
    "Cannot evaluate. Check the transcript, golden-set JSON and configured model.");
  process.exitCode = 1;
});
