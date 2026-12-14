import { ArrowUpRight, CircleCheck, ChevronDown, Sunrise } from "lucide-react";
import { PageContainer } from "../components/layout/page-container";
import { loadCurriculum } from "../server/curriculum";
import type { CurriculumUnit } from "../lib/schemas/unit";
import { FeaturedActions, LessonPicker, LevelBrowser } from "./lesson-picker";
import { LessonArt } from "./art/lesson-art";
import Link from "next/link";
import { getActivity } from "../server/activity";
import { todaySummary } from "./today";
import styles from "./today.module.css";

export const dynamic = "force-dynamic";

export default async function Today() {
  const [units, activity] = await Promise.all([loadCurriculum(), getActivity()]);
  const summary = todaySummary(activity ?? {
    sessions: [], today: new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(new Date()),
  }, units);
  const { featured, finished, next: scenario } = summary;
  const byLevel = Map.groupBy(units.map(unit => ({
    ...unit,
    counts: activity && Object.fromEntries(unit.scenarios.map(scenario => [
      scenario.id, activity.sessions.filter(s => s.unit === unit.id && s.scenario === scenario.id).length,
    ])),
  })), unit => unit.level);

  return (
    <PageContainer className={styles.today}>
      <div className={styles.welcome}>
        <h1>{finished ? <span lang="de">Gut gemacht!</span> : <><span lang="de">Hallo!</span> Ready to practise?</>}</h1>
        {summary.conversations > 0 && (
          <Link className={styles.week} href="/progress">
            <span>Last 7 days</span>
            <strong>{summary.conversations} {summary.conversations === 1 ? "conversation" : "conversations"}</strong>
            <span>·</span>
            <strong>{summary.minutes < 1 ? "<1" : Math.round(summary.minutes)} min</strong>
            <ArrowUpRight size={16} aria-hidden />
          </Link>
        )}
      </div>
      {!activity && <small>Practice history is unavailable. Showing the default suggestion.</small>}
      {finished && (
        <p className={styles.completed}>
          <CircleCheck size={18} aria-hidden />
          You finished {finished.title} today.
          {finished.hasReport && <Link href={`/session/${finished.id}/report`}>View report</Link>}
        </p>
      )}
      {featured && (
        <section className={styles.feature} aria-labelledby="suggestion">
          <div>
            <p className={styles.eyebrow}>
              <Sunrise size={18} aria-hidden />
              {!scenario ? "Today’s practice complete" : finished ? "Try next" : "Today’s conversation"}
              <span>{featured.level}</span>
            </p>
            <h2 id="suggestion">{scenario?.title ?? featured.title}</h2>
            <p className={styles.task}>{scenario ? scenario.task ?? featured.canDo
              : "You finished every scenario in this lesson. Pick a different situation below or come back tomorrow."}</p>
            {scenario ? (
              <FeaturedActions key={scenario.id} unitId={featured.id} scenarioId={scenario.id}
                suggestion={summary.suggestion && { label: summary.suggestion.label, reason: summary.suggestion.reason }} />
            ) : (
              <div className={styles.actions}>
                <Link href="#lessons">Choose another lesson</Link>
                <Link href="/preview/practice">Preview a conversation</Link>
              </div>
            )}
          </div>
          <LessonArt unit={featured.id} />
        </section>
      )}
      <LevelBrowser levels={Array.from(byLevel, ([level, lessons]) => ({
        level,
        content: <LessonGroup lessons={lessons} />,
      }))} />
    </PageContainer>
  );
}

type Lesson = CurriculumUnit & { counts: Record<string, number> | null };

function LessonGroup({ lessons }: { lessons: Lesson[] }) {
  return Array.from(Map.groupBy(lessons, lesson => lesson.section), ([title, group], index) =>
    title ? (
      <details className={`chapter-group ${styles.group}`} key={title} open={index === 0}>
        <summary>
          <span>{group[0]?.chapter}–{group.at(-1)?.chapter}</span>
          {title}
          <ChevronDown size={17} aria-hidden />
        </summary>
        <LessonList lessons={group} />
      </details>
    ) : <LessonList key={index} lessons={group} />
  );
}

function LessonList({ lessons }: { lessons: Lesson[] }) {
  return (
    <ul className={styles.list}>
      {lessons.map(({ id, chapter, title, canDo, scenarios, counts }) => (
        <LessonPicker key={id} counts={counts} lesson={{ id, chapter, title, canDo, scenarios }} />
      ))}
    </ul>
  );
}
