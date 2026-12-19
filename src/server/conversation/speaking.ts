import { duration, type Speaking } from "../../lib/schemas/speaking";

// Character-level Levenshtein distance, preserving case, whitespace and punctuation.
export function editDistance(raw: string, sent: string) {
  const target = Array.from(sent);
  const row = Array.from({ length: target.length + 1 }, (_, i) => i);
  for (const character of raw) {
    let diagonal = row[0]!;
    row[0] = diagonal + 1;
    for (let j = 1; j < row.length; j++) {
      const above = row[j]!;
      row[j] = Math.min(above + 1, row[j - 1]! + 1, diagonal + Number(character !== target[j - 1]));
      diagonal = above;
    }
  }
  return row[target.length]!;
}

function milliseconds(value: number) {
  return duration.safeParse(value).data ?? null;
}

export function turnMetrics(sentText: string, data?: Speaking) {
  if (!data) return { sentText };
  const { takes, firstTypedAt, typingMs, partnerTtsEndedAt, hintTierUsed } = data;
  const rawSttText = takes.map(t => t.text).join("") || null;
  const speechStartedAt = takes[0]?.start ?? null;
  const speechEndedAt = takes.at(-1)?.end ?? null;
  const speakingMs = takes.length && takes.every(t => t.start)
    ? milliseconds(takes.reduce((sum, t) => sum + (Date.parse(t.end) - Date.parse(t.start!)), 0)) : null;
  const first = [firstTypedAt, speechStartedAt].filter((t): t is string => !!t).sort()[0];
  const scores = takes.flatMap(t => t.confidence === null ? [] : [t.confidence]);
  return {
    sentText, rawSttText, speechStartedAt, speechEndedAt, speakingMs, partnerTtsEndedAt, hintTierUsed,
    inputMode: rawSttText ? firstTypedAt ? "mixed" : "spoken" : "typed",
    editDistance: rawSttText === null ? null : editDistance(rawSttText, sentText),
    sttConfidence: scores.length ? scores.reduce((a, b) => a + b) / scores.length : null,
    activeMs: takes.length && speakingMs === null ? null : milliseconds(typingMs + (speakingMs ?? 0)),
    responseLatencyMs: first && partnerTtsEndedAt && (!takes.length || speechStartedAt)
      ? milliseconds(Date.parse(first) - Date.parse(partnerTtsEndedAt)) : null,
  };
}
