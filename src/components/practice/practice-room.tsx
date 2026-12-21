import { goalSource } from "../../lib/schemas/session";
import { GoalPreview } from "./goal-preview";
import { scoreRecall, freezeTargets, type RecallTarget } from "../../lib/recall";
import { sceneCast } from "../../lib/cast";
import { grammarTopic } from "../../lib/grammar";
import { essentials, lessonEssentials } from "../../lib/essentials";
import { Circle, CircleCheck, BookOpen, Lightbulb, Target } from "lucide-react";
import type { ReactNode } from "react";
import type { SessionSpec, Turn } from "../../lib/schemas/session";
import { PageContainer } from "../layout/page-container";

type Brief = Pick<NonNullable<SessionSpec["lesson"]>,
  "level" | "title" | "scenarioTitle" | "task" | "goal" | "partnerRole" | "learnerRole" | "grammarNote" | "cast">;

export function CastList({ lesson, open = false }: { lesson: Brief; open?: boolean }) {
  const named = Boolean(lesson.cast?.length) || !open;
  return (
    <ul className="practice-room-cast flex flex-wrap gap-y-3 gap-x-6 m-[.9rem_0_.2rem] p-0 list-none" aria-label="People in this conversation">
      {sceneCast(lesson, open).map(person => {
        const title = person.part === "you" ? "You" : named ? person.name : person.role;
        const role = person.part === "you" || named ? person.role : undefined;
        return <li key={`${person.part}:${person.name}`} data-part={person.part}>
          <b aria-hidden>{title.slice(0, 1).toUpperCase()}</b>
          <div>{title}{role && <span>{role}</span>}</div>
        </li>;
      })}
    </ul>
  );
}

export function PracticeRoom({ grammarId, plan, turns = [], focus, targets = [], unit, lesson, children, preview, open = false }: {
  grammarId?: string;
  plan?: SessionSpec["plan"];
  turns?: Turn[];
  focus?: string;
  targets?: RecallTarget[];
  unit: string;
  lesson: Brief;
  children: ReactNode;
  preview?: boolean;
  open?: boolean;
}) {
  const grammar = grammarTopic(grammarId)?.practice;
  const words = scoreRecall(targets.length || !focus ? targets : freezeTargets([focus]), turns);
  const starters = [...essentials.filter(item => item.label === focus), ...lessonEssentials(unit).filter(item => item.label !== focus)];
  return (
    <PageContainer className="practice-room">
      <div className="practice-room-heading [grid-column:1_/_-1] p-[0_7rem_1.25rem_0] [border-bottom:var(--card-border)]">
        <p><span>{lesson.level}</span> {lesson.title}</p>
        <h1>{lesson.scenarioTitle}</h1>
        <CastList lesson={lesson} open={open} />
      </div>
      <aside className="practice-room-guidance [grid-column:2] [grid-row:2] self-start max-h-full overflow-auto rounded-[1.15rem] [background:color-mix(in_srgb,_var(--accent)_6%,_var(--paper))] p-[1.4rem] leading-[1.6]" tabIndex={0} aria-label="Practice guide">
        <h2><Target size={18} aria-hidden /> {plan ? "Your goals" : "Your task"}</h2>
        {plan ? <GoalList plan={plan} turns={turns} /> : <p>{lesson.task ?? lesson.goal}</p>}
        {!!words.length && (
          <section className="practice-room-words [border-top:var(--card-border)] mt-4 pt-4">
            <h2 aria-live="polite">Words to practise · {words.filter(word => word.outcome !== "unused").length} of {words.length}</h2>
            <ul className="practice-room-goals grid gap-[.45rem] mt-[.55rem] [font-size:.93em] leading-[1.4] p-0 wrap-anywhere" aria-label="Vocabulary targets">
              {words.map(word => {
                const used = word.outcome !== "unused";
                const Icon = used ? CircleCheck : Circle;
                return <li key={word.id} data-done={used}>
                  <Icon size={16} role="img" aria-label={used ? "Used" : "Unused"} />
                  <span lang="de">{word.label}</span>
                </li>;
              })}
            </ul>
          </section>
        )}
        {grammar ? (
          <details>
            <summary><Lightbulb size={16} aria-hidden />Focus · {grammar.point}</summary>
            <p>{grammar.rule}</p>
            {grammar.examples.map(example => <p key={example} lang="de">{example}</p>)}
          </details>
        ) : lesson.grammarNote && (
          <details>
            <summary><Lightbulb size={16} aria-hidden />Grammar hint</summary>
            <p>{lesson.grammarNote}</p>
          </details>
        )}
        {!!starters.length && (
          <details>
            <summary><BookOpen size={16} aria-hidden />Essential expressions</summary>
            {starters.map(item => (
              <p key={item.label}><strong lang="de">{item.label}</strong> · {item.meaning}</p>
            ))}
          </details>
        )}
        {preview && <small>Preview · Scripted replies. Nothing is saved.</small>}
      </aside>
      {children}
    </PageContainer>
  );
}

export function GoalList({ plan, turns, report }: {
  plan: NonNullable<SessionSpec["plan"]>; turns: Turn[]; report?: boolean;
}) {
  const checks = turns.flatMap(turn => turn.speaker === "partner" ? [turn.check] : []);
  const achieved = new Set(checks.flatMap(check => check.achieved ?? []));
  const corrections = checks.flatMap(check => check.goalCorrections ?? []);
  const upcoming = plan.goals.map((_, i) => i).filter(i => !achieved.has(i));
  const visible = upcoming.slice(0, 2);
  const list = (
    <ul className="practice-room-goals grid gap-[.45rem] mt-[.55rem] [font-size:.93em] leading-[1.4] p-0 wrap-anywhere">
      {plan.goals.map((goal, i) => {
        const done = achieved.has(i);
        const correction = corrections.find(item => item.goal === i);
        const Icon = done ? CircleCheck : Circle;
        const status = correction ? "Reached with a correction" : done ? "Reached" : "Open";
        const reply = turns.find(turn => turn.speaker === "partner" && turn.check.achieved?.includes(i));
        const source = reply?.speaker === "partner"
          ? turns.find(turn => turn.index === goalSource(reply.check, reply.index, i)) : undefined;
        const evidence = !report && source?.speaker === "learner" && source.text;
        return <li key={goal} data-later={!done && !visible.includes(i)} data-done={done} data-corrected={!!correction}>
          <Icon size={16} role="img" aria-label={status} />
          <div>
            {evidence ? <details className="practice-room-evidence">
              <summary>{goal}</summary>
              <p lang="de">„{evidence}“</p>
            </details> : goal}
            {correction && <span className="block [font-size:.88em] font-normal wrap-anywhere">With a correction</span>}
          </div>
        </li>;
      })}
    </ul>
  );
  return (
    <div>
      <p className="practice-room-round text-muted text-secondary flex items-center gap-[.55rem]" aria-live={report ? undefined : "polite"}>
        {!report && <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden fill="none" stroke="currentColor" strokeWidth="3">
          <circle cx="16" cy="16" r="13" opacity=".16" />
          <circle cx="16" cy="16" r="13" pathLength="100" strokeDasharray={`${100 * achieved.size / plan.goals.length} 100`} transform="rotate(-90 16 16)" />
        </svg>}
        Attempt {plan.attempt} · {achieved.size} of {plan.goals.length} goals{report && " reached"}
      </p>
      {!report && upcoming.length > visible.length
        ? <GoalPreview count={plan.goals.length}>{list}</GoalPreview> : list}
    </div>
  );
}
