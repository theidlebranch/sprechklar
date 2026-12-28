import { unwrapJson } from "./structured";
import { reportLearningFailure } from "../monitoring";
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
  goalSources?: { goal: number; turnIndex: number }[];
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
  return Decision.parse(JSON.parse(unwrapJson(raw)));
}

function tokens(text: string) {
  return text.normalize("NFC").toLocaleLowerCase("de").match(/[\p{L}\p{N}]+/gu)?.join(" ") ?? "";
}

function supports(message: string, quote: string) {
  const phrase = tokens(quote);
  return phrase !== "" && ` ${tokens(message)} `.includes(` ${phrase} `);
}

function acceptDecision(goals: string[], learner: string, earlier: Message[], raw: string, done: number[], written: boolean): GoalProgress | null {
  let result: z.infer<typeof Decision>;
  try {
    result = parseDecision(raw);
  } catch {
    return null;
  }
  const achieved: number[] = [];
  const goalSources: NonNullable<GoalProgress["goalSources"]> = [];
  const goalCorrections: GoalProgress["goalCorrections"] = [];
  for (const [goal, label] of goals.entries()) {
    if (done.includes(goal)) continue;
    const farewell = isFarewellGoal(label);
    // All written visits require a response to the learner's proposal or question.
    if (written && farewell && (!earlier.some(turn => turn.role === "user") ||
      !goals.slice(0, goal).every((_, i) => done.includes(i) || achieved.includes(i)))) continue;
    const candidates = result.achieved.filter(item => item.goal === goal);
    const current = candidates.find(item => supports(learner, item.said));
    if (!current) {
      if (farewell) continue;
      const turnIndex = earlier.findLastIndex(message => message.role === "user" &&
        candidates.some(item => supports(message.content, item.said)));
      if (turnIndex < 0) continue;
      goalSources.push({goal, turnIndex});
    }
    achieved.push(goal);
    // Report corrections belong to the immediately preceding submission.
    if (current?.better && current.better !== current.said && learner.includes(current.said)) {
      goalCorrections.push({ goal, said: current.said, better: current.better });
    }
  }
  const closed = goals.every((_, index) => done.includes(index) || achieved.includes(index));
  return { achieved, goalCorrections, closed, ...(goalSources.length && {goalSources}) };
}

export async function judgeGoals(spec: LessonSession, messages: Message[], generate: Generate | undefined, done: number[]) {
  const goals = spec.plan?.goals;
  if (!goals) return null;
  const blank = emptyProgress(goals, done);
  const learner = messages.at(-1);
  if (!generate || learner?.role !== "user") return blank;
  const earlier = messages.slice(1, -1);
  const read = async (dialogue: Message[]) => {
    const raw = await generate(dialogue);
    return raw ? acceptDecision(goals, learner.content, earlier, raw, done, !!spec.plan?.scene?.written) : null;
  };
  const transcript = messages.slice(1).map(({role, content}) => ({
    speaker: role === "user" ? "learner" : "partner", text: content,
  }));
  const request: Message[] = [messages[0]!, {role: "user", content: JSON.stringify({transcript})}];
  try {
    const result = await read(request)
      ?? await read([{role: "system", content: messages[0]!.content + "\nReturn a valid JSON object only."}, request[1]!]);
    if (result) return result;
    reportLearningFailure("decision", { invalidOutput: 1 });
  } catch {
    reportLearningFailure("decision", { requestFailed: 1 });
  }
  return { ...blank, goalCheckFailed: true };
}

export function decisionMessages(spec: LessonSession, history: Message[], context: Coaching): Message[] | null {
  if (!spec.plan || spec.plan.goals.every((_, i) => context.done.includes(i))) return null;
  return [{ role: "system", content: decisionPrompt(spec.plan, context) }, ...history];
}
