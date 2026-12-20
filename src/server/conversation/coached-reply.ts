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

function tokens(text: string) {
  return text.normalize("NFC").toLocaleLowerCase("de").match(/[\p{L}\p{N}]+/gu)?.join(" ") ?? "";
}

function supports(message: string, quote: string) {
  const phrase = tokens(quote);
  return phrase !== "" && ` ${tokens(message)} `.includes(` ${phrase} `);
}

function clearGoodbye(text: string) {
  const last = text.normalize("NFC").toLocaleLowerCase("de").trim().replace(/[.!]+$/u, "").split(/[.!]/u).at(-1)?.trim();
  return !!last && /^(?:(?:okay|gut|danke|vielen dank|also|und|dann)[, ]+)*(?:tschüss|auf wiedersehen|auf wiederhören|bis bald|bis später|bis dann)$/u.test(last);
}

function acceptDecision(goals: string[], learner: string, earlier: string[], raw: string, done: number[]): GoalProgress | null {
  let result: z.infer<typeof Decision>;
  try {
    result = parseDecision(raw);
  } catch {
    return null;
  }
  const achieved: number[] = [];
  const goalCorrections: GoalProgress["goalCorrections"] = [];
  const recovered = new Set<number>();
  for (const [goal, label] of goals.entries()) {
    if (done.includes(goal)) continue;
    const farewell = isFarewellGoal(label);
    const candidates = result.achieved.filter(item => item.goal === goal);
    const current = candidates.find(item => supports(learner, item.said));
    if (farewell) {
      // A late decision may recover earlier work, but never bundle a new task with goodbye.
      if (!goals.every((_, index) => index === goal || done.includes(index) || recovered.has(index))) continue;
      if (!current && !clearGoodbye(learner)) continue;
    } else if (!current) {
      if (!candidates.some(item => earlier.some(text => supports(text, item.said)))) continue;
      recovered.add(goal);
    }
    achieved.push(goal);
    // Report corrections belong to the immediately preceding submission.
    if (current?.better && current.better !== current.said && learner.includes(current.said)) {
      goalCorrections.push({ goal, said: current.said, better: current.better });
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
  const earlier = messages.slice(0, -1).flatMap(message => message.role === "user" ? [message.content] : []);
  const read = async (dialogue: Message[]) => {
    const raw = await ask(generate, dialogue);
    return raw ? acceptDecision(goals, learner.content, earlier, raw, done) : null;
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
