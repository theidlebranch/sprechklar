import type { Turn } from "../../../../lib/schemas/session";

type Suggestion = { said: string; better: string; explanation?: string; writingOnly?: boolean };

export function transcriptCorrections(turns: Turn[], mistakes: (Suggestion & { turnIndex: number })[]) {
  const byTurn = new Map<number, Suggestion[]>();
  for (const [i, turn] of turns.entries()) {
    if (turn.speaker !== "learner" || ("disputed" in turn && turn.disputed)) continue;
    const next = turns[i + 1];
    const live = next?.speaker === "partner" ? next.check.goalCorrections ?? [] : [];
    const items: Suggestion[] = [];
    // Prefer the report's explanation when live feedback covered the same wording.
    for (const item of [...mistakes.filter(m => m.turnIndex === turn.index), ...live]) {
      if (!turn.text.includes(item.said) || item.said === item.better) continue;
      if (items.some(other => other.said === item.said && other.better === item.better)) continue;
      if ("goal" in item && items.some(other => other.said.includes(item.said) || item.said.includes(other.said))) continue;
      items.push(item);
    }
    if (items.length) byTurn.set(turn.index, items.sort((a, b) => turn.text.indexOf(a.said) - turn.text.indexOf(b.said)));
  }
  return byTurn;
}

// Keep the submitted wording intact, even if the model quotes overlapping spans.
export function markedParts(text: string, corrections: Suggestion[]) {
  const parts: { text: string; marked: boolean }[] = [];
  let cursor = 0;
  for (const { said } of corrections) {
    const start = text.indexOf(said);
    const end = start + said.length;
    if (start < 0 || end <= cursor) continue;
    if (start > cursor) parts.push({ text: text.slice(cursor, start), marked: false });
    parts.push({ text: text.slice(Math.max(start, cursor), end), marked: true });
    cursor = end;
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor), marked: false });
  return parts;
}
