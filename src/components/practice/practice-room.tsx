import { sceneCast } from "../../lib/cast";
import { grammarTopic } from "../../lib/grammar";
import { essentials, lessonEssentials } from "../../lib/essentials";
import { Circle, CircleCheck, BookOpen, Lightbulb, Target } from "lucide-react";
import type { ReactNode } from "react";
import type { SessionSpec, Turn } from "../../lib/schemas/session";
import { PageContainer } from "../layout/page-container";
import styles from "./practice-room.module.css";

type Brief = Pick<NonNullable<SessionSpec["lesson"]>,
  "level" | "title" | "scenarioTitle" | "task" | "goal" | "partnerRole" | "learnerRole" | "grammarNote" | "cast">;

export function CastList({ lesson, open = false }: { lesson: Brief; open?: boolean }) {
  const named = Boolean(lesson.cast?.length) || !open;
  return (
    <ul className={styles.cast} aria-label="People in this conversation">
      {sceneCast(lesson, open).map(person => {
        const title = person.part === "you" ? "You" : named ? person.name : person.role;
        const role = person.part === "you" || named ? person.role : undefined;
        return <li key={`${person.part}:${person.name}`}>{title}{role && <> · <span>{role}</span></>}</li>;
      })}
    </ul>
  );
}

export function PracticeRoom({ grammarId, plan, turns = [], focus, targets = [], unit, lesson, children, preview, open = false }: {
  grammarId?: string;
  plan?: SessionSpec["plan"];
  turns?: Turn[];
  focus?: string;
  targets?: string[];
  unit: string;
  lesson: Brief;
  children: ReactNode;
  preview?: boolean;
  open?: boolean;
}) {
  const grammar = grammarTopic(grammarId)?.practice;
  const words = targets.filter(label => label !== focus);
  const starters = [...essentials.filter(item => item.label === focus), ...lessonEssentials(unit).filter(item => item.label !== focus)];
  return (
    <PageContainer className={styles.room}>
      <div className={styles.heading}>
        <p><span>{lesson.level}</span> {lesson.title}</p>
        <h1>{lesson.scenarioTitle}</h1>
        <CastList lesson={lesson} open={open} />
      </div>
      <aside className={styles.guidance} aria-label="Practice guide">
        <h2><Target size={18} aria-hidden /> Your task</h2>
        {plan ? <GoalList plan={plan} turns={turns} /> : <p>{lesson.task ?? lesson.goal}</p>}
        {focus && <p>Optional focus · <strong lang="de">{focus}</strong></p>}
        {!!words.length && (
          <details>
            <summary><BookOpen size={16} aria-hidden />Vocabulary · {words.length}</summary>
            <ul className={styles.targets} aria-label="Vocabulary targets">
              {words.map(word => <li key={word} lang="de">{word}</li>)}
            </ul>
          </details>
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
  return (
    <div aria-live={report ? undefined : "polite"}>
      <p className={styles.round}>Round {plan.attempt} · {achieved.size} of {plan.goals.length} goals{report && " reached"}</p>
      <ul className={styles.goals}>
        {plan.goals.map((goal, i) => {
          const done = achieved.has(i);
          const correction = corrections.find(item => item.goal === i);
          const Icon = done ? CircleCheck : Circle;
          const status = correction ? "Reached with a correction" : done ? "Reached" : "Open";
          return <li key={goal} data-done={done} data-corrected={!!correction}>
            <Icon size={16} role="img" aria-label={status} />
            <span>{goal}
              {correction && <span className={styles.correction}>
                With a correction
              </span>}
            </span>
          </li>;
        })}
      </ul>
    </div>
  );
}
