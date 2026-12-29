import { goalSource } from "../../lib/schemas/session";
import { scoreRecall, freezeTargets, type RecallTarget } from "../../lib/recall";
import { sceneCast, speakingPartner } from "../../lib/cast";
import { grammarTopic } from "../../lib/grammar";
import { essentials, lessonEssentials } from "../../lib/essentials";
import { BookOpen, Circle, CircleCheck, Lightbulb, Target } from "lucide-react";
import type { ReactNode } from "react";
import type { SessionSpec, Turn } from "../../lib/schemas/session";
import { PageContainer } from "../layout/page-container";

type Brief = Pick<NonNullable<SessionSpec["lesson"]>,
  "level" | "title" | "scenarioTitle" | "task" | "goal" | "partnerRole" | "learnerRole" | "grammarNote" | "cast">;

export function CastList({ lesson, open = false }: { lesson: Brief; open?: boolean }) {
  const named = Boolean(lesson.cast?.length) || !open;
  return (
    <ul className="practice-room-cast" aria-label="People in this conversation">
      {sceneCast(lesson, open).map(person => {
        const title = person.part === "you" ? "You" : named ? person.name : person.role;
        const role = person.part === "you" || named ? person.role : undefined;
        return <li key={`${person.part}:${person.name}`} data-part={person.part}>
          <b aria-hidden>{person.part === "you" ? "You" : title.replace(/^(Herr|Frau) /, "").slice(0, 1).toUpperCase()}</b>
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
  const partner = speakingPartner(lesson, open);
  const scene = plan?.scene;
  const briefing = (
    <>
      {scene && <section aria-label="Your situation">
        <h2>Situation</h2><span>{scene.setting}</span>
        <p>{scene.setup}</p>
      </section>}
      <CastList lesson={lesson} open={open} />
    </>
  );
  const grammar = grammarTopic(grammarId)?.practice;
  const words = scoreRecall(targets.length || !focus ? targets : freezeTargets([focus]), turns);
  const starters = [...essentials.filter(item => item.label === focus), ...lessonEssentials(unit).filter(item => item.label !== focus)];
  return (
    <PageContainer className="practice-room">
      <div className="practice-bar">
        <span>{lesson.title}</span><span aria-hidden>/</span>
        <h1>{lesson.scenarioTitle}</h1><b>{lesson.level}</b>
      </div>
      <div className="practice-room-heading">
        {scene && turns.length > 0 ? (
          <details className="situation">
            <summary>
              <span>Talking to <strong>{partner}</strong> · {lesson.partnerRole}</span>
              <b className="show-scene">Show situation</b>
              <b className="hide-scene">Hide situation</b>
            </summary>
            {briefing}
          </details>
        ) : <div className="situation">{briefing}</div>}
        {!!words.length && (
          <section className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-secondary">
            <h2 className="font-semibold" aria-live="polite">Words to practise · {words.filter(word => word.outcome !== "unused").length} of {words.length}</h2>
            <ul className="practice-room-goals flex flex-wrap gap-x-4 gap-y-1 [font-size:.93em] leading-[1.4] p-0 wrap-anywhere" aria-label="Vocabulary targets">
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
        {preview && <small className="block mt-2 text-secondary text-muted">Preview · Scripted replies. Nothing is saved.</small>}
      </div>
      <aside className="practice-room-guidance" tabIndex={0} aria-label="Practice guide">
        <h2><Target size={17} aria-hidden />{plan ? "Your goals" : "Your task"}</h2>
        {plan ? <GoalList plan={plan} turns={turns} /> : <p>{lesson.task ?? lesson.goal}</p>}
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
  const list = (
    <ul className="practice-room-goals grid leading-[1.4] wrap-anywhere">
      {plan.goals.map((goal, i) => {
        const done = achieved.has(i);
        const correction = corrections.find(item => item.goal === i);
        const Icon = done ? CircleCheck : Circle;
        const status = correction ? "Reached with a correction" : done ? "Reached" : "Open";
        const reply = turns.find(turn => turn.speaker === "partner" && turn.check.achieved?.includes(i));
        const source = reply?.speaker === "partner"
          ? turns.find(turn => turn.index === goalSource(reply.check, reply.index, i)) : undefined;
        const evidence = !report && source?.speaker === "learner" && source.text;
        return <li key={goal} data-done={done} data-corrected={!!correction}>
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
        <span className={report ? undefined : "sr-only"}>Attempt {plan.attempt} · </span>
        {achieved.size} of {plan.goals.length}<span className={report ? undefined : "sr-only"}> goals{report && " reached"}</span>
      </p>
      {list}
    </div>
  );
}
