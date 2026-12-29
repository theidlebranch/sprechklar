// Offline only. These files contain private submitted wording. Never put them
// in logs, the application bundle or a model prompt.
import { readFile, writeFile } from "node:fs/promises";
import { z } from "zod";
import { SkillId } from "../src/lib/memory-v1/skills";
import { evidenceCaution, Success } from "../src/server/conversation/memory-report";
import { checkGrammar } from "../src/server/conversation/memory-grammar";
import { compare, gradeTransfer, pairConversations, summarize } from "./memory-benchmark";

const Fix = z.object({ turnIndex: z.int().nonnegative(), quote: z.string(), correction: z.string(), correctionKey: z.string() });
const Run = z.object({
  block: z.int().positive(),
  ms: z.int().nonnegative(),
  observations: z.array(z.union([Success, Fix.extend({ skillId: SkillId, outcome: z.literal("mistake") })])),
  words: z.array(Fix),
});
const Review = z.record(z.string().regex(/^\d+\.\d+$/), z.tuple([SkillId.nullable(), z.string().min(1)]));
type Pair = ReturnType<typeof compare>["pairs"][number];
const cell = (s: string) => s.replace(/[&<>|*_~`[\]\\]/g, c => "&#" + c.charCodeAt(0) + ";").replace(/\s+/gu, " ");
const show = (e: { skillId: string; outcome: string; quote: string; correction?: string }) =>
  cell(e.skillId + " · " + e.outcome + " · “" + e.quote + "”" + (e.correction ? " → “" + e.correction + "”" : ""));
const reason = ({ label, prediction }: Pair) => {
  if (!prediction) return "Missed";
  if (prediction.skillId !== label.skillId) return prediction.outcome === label.outcome ? "Skill differs" : "Skill and outcome differ";
  if (prediction.outcome !== label.outcome) return "Outcome differs";
  if (prediction.outcome === "mistake" && prediction.correction !== label.correction) return "Matched, check wording";
  return "Matched";
};

async function review() {
  const replay = process.argv.includes("--grammar-replay");
  const [, , transcriptPath, goldenPath, dir, reviewPath] = process.argv.filter(a => a !== "--grammar-replay");
  const transfer = transcriptPath === "scripts/fixtures/memory-transfer.txt";
  const controls: ReturnType<typeof gradeTransfer>[] = [];
  const reassigned: string[] = [];
  if (!transcriptPath || !goldenPath || !dir || !/^data\/memory-audit-\d+$/.test(dir)) throw new Error();
  const { cases } = pairConversations(await readFile(transcriptPath, "utf8"), JSON.parse(await readFile(goldenPath, "utf8")));
  const edits = Review.parse(reviewPath ? JSON.parse(await readFile(reviewPath, "utf8")) : {});
  const reviewed: ReturnType<typeof compare>[] = [];
  const original: ReturnType<typeof compare>[] = [];
  const strict: ReturnType<typeof compare>[] = [];
  const revisedStrict: ReturnType<typeof compare>[] = [];
  const disagreements: string[] = [];
  const agreements: string[] = [];
  const other: string[] = [];
  const excluded: string[] = [];
  const notes: string[] = [];
  const used = new Set<string>();
  for (const { conversation, labels } of cases) {
    const { block, turns } = conversation;
    const run = Run.parse(JSON.parse(await readFile(dir + "/" + block + ".json", "utf8")));
    if (run.block !== block || [...run.observations, ...run.words].some(o =>
      turns[o.turnIndex]?.speaker !== "learner" || !turns[o.turnIndex]?.text.includes(o.quote))) throw new Error();
    run.observations = run.observations.filter(o => {
      const why = evidenceCaution(o);
      if (why) excluded.push(`| ${block} | ${o.turnIndex} | ${show(o)} | ${why} |`);
      return !why;
    });
    if (replay) {
      run.observations = run.observations.filter(o => {
        if (o.outcome !== "mistake") return true;
        const id = checkGrammar(turns[o.turnIndex]!.text, o.quote, o.correction, o.skillId);
        if (!id) {
          excluded.push(`| ${block} | ${o.turnIndex} | ${show(o)} | Withheld by grammar checks |`);
          return false;
        }
        if (id !== o.skillId) reassigned.push(`| ${block} | ${o.turnIndex} | ${show(o)} | ${id} |`);
        if (id === "word") {
          run.words.push({ turnIndex: o.turnIndex, quote: o.quote, correction: o.correction, correctionKey: o.correctionKey });
          return false;
        }
        o.skillId = id;
        return true;
      });
      run.words = run.words.filter(o => {
        if (checkGrammar(turns[o.turnIndex]!.text, o.quote, o.correction, "word")) return true;
        excluded.push(`| ${block} | ${o.turnIndex} | ${show({...o, outcome: "mistake", skillId: "word"})} | Withheld by grammar checks |`);
        return false;
      });
    }
    if (transfer) controls.push(gradeTransfer(turns, labels, run.observations, run.words));
    const adjusted = labels.flatMap((label, index) => {
      const id = block + "." + index;
      const edit = edits[id];
      if (!edit) return [label];
      const [skillId, comment] = edit;
      used.add(id);
      notes.push(`| ${id} | ${show(label)} | ${skillId ?? "Set aside"} | ${cell(comment)} |`);
      return skillId ? [{ ...label, skillId }] : [];
    });
    const exact = compare(labels, run.observations, false);
    const flexible = compare(labels, run.observations, true);
    strict.push(exact);
    original.push(flexible);
    reviewed.push(compare(adjusted, run.observations, true));
    revisedStrict.push(compare(adjusted, run.observations, false));
    flexible.pairs.forEach((pair, i) => {
      const id = block + "." + i;
      const s = exact.pairs[i]!;
      const shown = (p: Pair) => p.prediction ? show(p.prediction) : "—";
      const comment = edits[id]?.[1] ?? "";
      const destination = reason(pair).startsWith("Matched") ? agreements : disagreements;
      destination.push(`| ${id} | ${pair.label.turn} | ${show(pair.label)} | ${reason(s)} · ${shown(s)} | ${reason(pair)} · ${shown(pair)} | ${cell(comment)} |`);
    });
    for (const o of run.observations) {
      const bins = [exact.extra.includes(o) ? "Strict" : "", flexible.extra.includes(o) ? "Flexible" : ""].filter(Boolean);
      if (bins.length) other.push(`| ${block} | ${o.turnIndex} | ${bins.join(" + ")} | ${show(o)} |`);
    }
    for (const o of run.words) other.push(`| ${block} | ${o.turnIndex} | Words | ${show({ ...o, skillId: "word", outcome: "mistake" })} |`);
  }
  if (used.size !== Object.keys(edits).length) throw new Error();
  const report = [
    "# Memory evidence review", "",
    "Private. Each ID is a one-based transcript block and zero-based deduplicated label position. Turn numbers are zero-based, including partner messages. Strict requires normalized equality. Flexible also allows whole-word containment on the same turn. A match checks skill and outcome. Check replacement wording separately. An unpaired prediction can be correct even though it has no reference.", "",
    "## Flexible disagreements and misses (" + disagreements.length + ")", "",
    "| ID | Turn | Original label | Strict | Flexible | Reference review |", "|---|---|---|---|---|---|",
    ...disagreements, "",
    "## Flexible matches (" + agreements.length + ")", "",
    "Check the strict column for quote differences. A match can still have a different replacement.", "",
    "| ID | Turn | Original label | Strict | Flexible | Reference review |", "|---|---|---|---|---|---|",
    ...agreements, "",
    "## Unpaired predictions and vocabulary", "",
    "| Block | Turn | Unpaired under | Observation |", "|---|---|---|---|", ...other, "",
    "## Additional exclusions on offline replay (" + excluded.length + ")", "",
    "Source files retain the online run. The comparisons above also apply the current final caution checks.", "",
    "| Block | Turn | Original prediction | Reason |", "|---|---|---|---|", ...excluded, "",
    ...(replay ? ["## Grammar reassignments", "", "| Block | Turn | Original prediction | Revised skill |", "|---|---|---|---|", ...reassigned, ""] : []),
    "## Provisional reference changes", "",
    "These are suggestions for a reviewer. Original labels and original comparisons are unchanged.", "",
    "| ID | Original | Proposed skill | Reason |", "|---|---|---|---|", ...notes, "",
  ].join("\n");
  const transferTotals = transfer ? Object.fromEntries(Object.keys(controls[0]!).map(k =>
    [k, controls.reduce((sum, c) => sum + c[k as keyof typeof c], 0)])) : undefined;
  const stats = { transferTotals, reassignments: reassigned.length, replayExclusions: excluded.length, changes: used.size, excluded: Object.values(edits).filter(([id]) => !id).length,
    original: { strict: summarize(strict), flexible: summarize(original) },
    reviewed: { strict: summarize(revisedStrict), flexible: summarize(reviewed) } };
  const base = dir + (replay ? "/grammar-replay" : "/review");
  await writeFile(base + ".md", report, { mode: 0o600 });
  await writeFile(base + ".json", JSON.stringify(stats, null, 2), { mode: 0o600 });
  console.log({ dir, referenceChanges: stats.changes, excluded: stats.excluded,
    original: stats.original.flexible.matches, reviewed: stats.reviewed.flexible.matches });
}

review().catch(() => {
  console.error("Could not review. Check local paths, benchmark completeness and the optional reference edits file.");
  process.exitCode = 1;
});
