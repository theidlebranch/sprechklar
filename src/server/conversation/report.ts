import { z } from "zod";

export const REPORT_OUTPUT_TOKENS = 1800;
const Evidence = z.object({ turnIndex: z.int().nonnegative(), said: z.string().trim().min(1).max(500) });
const Finding = Evidence.extend({ explanation: z.string().trim().min(1).max(500) });
const Correction = Finding.extend({ better: z.string().trim().min(1).max(500) });
const Payload = z.object({ mistakes: z.array(z.unknown()).max(32), strength: z.unknown(), focus: z.unknown() });

type ReportTurn = { index: number; speaker: "learner" | "partner"; rawTranscript: string | null; text: string | null };

// The store omits text when the submitted message matches the original input.
export function reportTranscript(turns: ReportTurn[]) {
  return turns.map(({ index, speaker, text, rawTranscript }) => ({
    index, speaker, text: speaker === "learner" ? text ?? rawTranscript : text,
  }));
}

export function parseAnalysis(reply: string | null, turns: ReportTurn[]) {
  if (!reply) return null;
  let json: unknown;
  try { json = JSON.parse(reply); } catch { return null; }
  const parsed = Payload.safeParse(json);
  if (!parsed.success) return null;
  const learner = new Map(reportTranscript(turns).filter((turn) => turn.speaker === "learner").map((turn) => [turn.index, turn.text]));
  function evidence<T extends z.output<typeof Evidence>>(schema: z.ZodType<T>, value: unknown) {
    const result = schema.safeParse(value);
    return result.success && learner.get(result.data.turnIndex)?.includes(result.data.said) ? result.data : null;
  }
  return {
    mistakes: parsed.data.mistakes.flatMap((item) => evidence(Correction, item) ?? []).slice(0, 8),
    strength: evidence(Finding, parsed.data.strength),
    focus: evidence(Finding, parsed.data.focus),
  };
}

export function reportMetrics(turns: ReportTurn[]) {
  const transcripts = reportTranscript(turns).flatMap(({ speaker, text }) => speaker === "learner" && text !== null ? [text] : []);
  const sentences = new Intl.Segmenter("de", { granularity: "sentence" });
  return {
    version: 1,
    learnerTurns: transcripts.length,
    sentences: transcripts.reduce((count, line) => count + [...sentences.segment(line)].filter(({ segment }) => /\p{L}/u.test(segment)).length, 0),
    distinctWords: new Set(transcripts.flatMap((line) => line.normalize("NFC").toLocaleLowerCase("de").match(/\p{L}+/gu) ?? [])).size,
  };
}
