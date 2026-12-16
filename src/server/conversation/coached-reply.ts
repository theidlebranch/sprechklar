import { tokens } from "../../lib/essentials";
import { z } from "zod";
import type { DraftUpdate, Generate, LessonSession, Message } from "./engine";
import { isFarewellGoal } from "./goals";

const Result = z.object({
  reply: z.string().trim().min(1),
  achieved: z.array(z.object({
    goal: z.int().nonnegative(), said: z.string().trim().min(1), better: z.string().trim().nullish(),
  })),
});

// Stream only the first JSON string value. Wait at incomplete escape sequences.
// Never expose the assessment, even if the provider changes field order.
function draft(update: DraftUpdate) {
  let buffer = "";
  let sent = 0;
  return (delta: string | null) => {
    if (delta === null) {
      buffer = "";
      sent = 0;
      update(null);
      return;
    }
    buffer += delta;
    const prefix = /^\s*\{\s*"reply"\s*:\s*"((?:[^"\\]|\\.)*)/u.exec(buffer)?.[1];
    if (!prefix) return;
    try {
      const text = z.string().parse(JSON.parse('"' + prefix + '"'));
      if (text.length > sent) update(text.slice(sent));
      sent = text.length;
    } catch { /* Wait for the rest of the encoded character. */ }
  };
}

// These short A1 responses are easy to miss when the learner uses an
// elliptical question or an older spelling. Restrict credit to the matching task.
function greetingEvidence(goal: string, text: string, prior: string) {
  const clean = tokens(text).join(" ");
  if (isFarewellGoal(goal) && /^(?:danke )?(?:tschüß|tschüss|bis bald|bis morgen|auf wiedersehen|auf wiederhören)$/u.test(clean)) {
    return { said: text, better: clean.endsWith("tschüß") ? text.replace(/ß/iu, "ss") : undefined };
  }
  if (goal !== "Ask how they are using du") return;
  const question = text.match(/\bund dir\s*\??$/iu);
  if (!question || !/(?:^| )und dir$/u.test(clean)) return;
  const context = tokens(prior).join(" ");
  if (/\bwie geht (?:es dir|s dir|dir)|\bwie gehts dir|\bwie fühlst du dich/u.test(context)) {
    return { said: question[0], better: undefined };
  }
}

export async function generateReply(spec: LessonSession, messages: Message[], generate: Generate,
  update: DraftUpdate | undefined, done: number[]) {
  // Models mirror their own previous output. Keep the coached JSON shape on
  // every turn, with cumulative credit supplied separately by the system prompt.
  const dialogue = messages.map(message => spec.plan && message.role === "assistant"
    ? { ...message, content: JSON.stringify({ reply: message.content, achieved: [] }) }
    : message);
  const raw = await generate(dialogue, spec.plan && update ? draft(update) : update);
  if (!spec.plan) return { text: raw?.trim() ?? "", progress: {} };
  const last = messages.at(-1);
  if (!raw || last?.role !== "user") return null;
  let result: z.infer<typeof Result>;
  try {
    result = Result.parse(JSON.parse(raw));
  } catch {
    return null;
  }
  const goals = spec.plan.goals;
  const prior = messages.at(-2);
  const achieved: number[] = [];
  const goalCorrections = [];
  for (const [goal, label] of goals.entries()) {
    if (done.includes(goal)) continue;
    const evidence = greetingEvidence(label, last.content.trim(), prior?.role === "assistant" ? prior.content : "")
      ?? result.achieved.find(item => item.goal === goal && /[\p{L}\p{N}]/u.test(item.said) && last.content.includes(item.said));
    if (!evidence) continue;
    achieved.push(goal);
    const { said, better } = evidence;
    if (better && better !== said) goalCorrections.push({ goal, said, better });
  }
  const farewellIndex = goals.findIndex(label => isFarewellGoal(label));
  if (farewellIndex >= 0 && achieved.includes(farewellIndex)) {
    const earlierReady = goals.every((_, i) => i === farewellIndex || done.includes(i));
    const bundled = achieved.some(goal => goal !== farewellIndex);
    if (!earlierReady || bundled) {
      achieved.splice(achieved.indexOf(farewellIndex), 1);
      for (let i = goalCorrections.length - 1; i >= 0; i -= 1) {
        if (goalCorrections[i]?.goal === farewellIndex) goalCorrections.splice(i, 1);
      }
    }
  }
  const closed = goals.every((_, i) => done.includes(i) || achieved.includes(i));
  const closing = farewellIndex >= 0 ? achieved.includes(farewellIndex) : closed;
  let text = result.reply;
  if (closing && /\p{L}/u.test(text)) {
    const farewellText = spec.lesson.register === "du" ? "Tschüss!" : "Auf Wiedersehen!";
    if (text.includes("?")) text = farewellText;
    else if (!/(tschüss|auf wiedersehen|bis (bald|dann|morgen|später)|schönen (tag|abend)|mach.s gut|auf wiederhören)/iu.test(text)) {
      text += " " + farewellText;
    }
  }
  return { text, progress: { achieved, goalCorrections, closed } };
}
