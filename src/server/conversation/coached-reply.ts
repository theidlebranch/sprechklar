import { z } from "zod";
import type { DraftUpdate, Generate, LessonSession, Message } from "./engine";
import { decisionPrompt, isFarewellGoal, type Coaching } from "./goals";

const Decision = z.object({
  achieved: z.array(z.object({
    goal: z.int().nonnegative(),
    said: z.string().trim().min(1),
    better: z.string().trim().nullish(),
  })),
});

type GoalProgress = {
  achieved: number[];
  goalCorrections: { goal: number; said: string; better: string }[];
  closed: boolean;
};

function emptyProgress(goals: string[], done: number[]): GoalProgress {
  return {
    achieved: [],
    goalCorrections: [],
    closed: goals.every((_, index) => done.includes(index)),
  };
}

export async function generateReply(messages: Message[], generate: Generate, update?: DraftUpdate) {
  const text = (await generate(messages, update))?.trim() ?? "";
  return text || null;
}

function parseDecision(raw: string) {
  const json = raw.trim().replace(/^```(?:json)?\s*/iu, "").replace(/\s*```$/u, "");
  return Decision.parse(JSON.parse(json));
}

function acceptDecision(goals: string[], learner: string, raw: string, done: number[]): GoalProgress | null {
  let result: z.infer<typeof Decision>;
  try {
    result = parseDecision(raw);
  } catch {
    return null;
  }
  const achieved: number[] = [];
  const goalCorrections: GoalProgress["goalCorrections"] = [];
  for (let goal = 0; goal < goals.length; goal += 1) {
    if (done.includes(goal)) continue;
    const evidence = result.achieved.find(item => item.goal === goal
      && /[\p{L}\p{N}]/u.test(item.said) && learner.includes(item.said));
    if (!evidence) continue;
    achieved.push(goal);
    const { said, better } = evidence;
    if (better && better !== said) goalCorrections.push({ goal, said, better });
  }
  const farewellIndex = goals.findIndex(label => isFarewellGoal(label));
  if (farewellIndex >= 0 && achieved.includes(farewellIndex)) {
    const earlierReady = goals.every((_, index) => index === farewellIndex || done.includes(index));
    const bundled = achieved.some(goal => goal !== farewellIndex);
    if (!earlierReady || bundled) {
      achieved.splice(achieved.indexOf(farewellIndex), 1);
      for (let index = goalCorrections.length - 1; index >= 0; index -= 1) {
        if (goalCorrections[index]?.goal === farewellIndex) goalCorrections.splice(index, 1);
      }
    }
  }
  const closed = goals.every((_, index) => done.includes(index) || achieved.includes(index));
  return { achieved, goalCorrections, closed };
}

async function ask(generate: Generate, messages: Message[]) {
  try {
    return await generate(messages);
  } catch {
    return null;
  }
}

export async function judgeGoals(spec: LessonSession, messages: Message[], generate: Generate | undefined, done: number[]) {
  const goals = spec.plan?.goals;
  if (!goals) return null;
  const blank = emptyProgress(goals, done);
  const learner = messages.at(-1);
  if (!generate || learner?.role !== "user") return blank;
  const read = async (dialogue: Message[]) => {
    const raw = await ask(generate, dialogue);
    return raw ? acceptDecision(goals, learner.content, raw, done) : null;
  };
  return await read(messages)
    ?? await read([...messages, { role: "user", content: "Antworte nur mit dem JSON-Objekt. Kein anderer Text." }])
    ?? blank;
}

export function decisionMessages(spec: LessonSession, history: Message[], context: Coaching): Message[] | null {
  if (!spec.plan) return null;
  return [{ role: "system", content: decisionPrompt(spec.plan, context) }, ...history];
}

export function closeReply(text: string, progress: GoalProgress, spec: LessonSession) {
  const goals = spec.plan?.goals ?? [];
  const farewellIndex = goals.findIndex(label => isFarewellGoal(label));
  const closing = farewellIndex >= 0 ? progress.achieved.includes(farewellIndex) : progress.closed;
  if (!closing || !/\p{L}/u.test(text)) return text;
  const farewellText = spec.lesson.register === "du" ? "Tschüss!" : "Auf Wiedersehen!";
  if (text.includes("?")) return farewellText;
  if (!/(tschüss|auf wiedersehen|bis (bald|dann|morgen|später)|schönen (tag|abend)|mach.s gut|auf wiederhören)/iu.test(text)) {
    return `${text} ${farewellText}`;
  }
  return text;
}
